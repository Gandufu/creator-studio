"""Official SDK transports. No browser cookies or local login fallback."""

import os
from contextvars import ContextVar
from typing import Any
from urllib.parse import urlsplit

import structlog
from mcp import types
from mcp.server import Server
from mcp.server.lowlevel.helper_types import ReadResourceContents
from mcp.server.stdio import stdio_server
from mcp.server.streamable_http_manager import StreamableHTTPSessionManager
from mcp.server.transport_security import TransportSecuritySettings
from pydantic import AnyUrl
from starlette.datastructures import Headers
from starlette.responses import JSONResponse
from starlette.types import Receive, Scope, Send

from app.core.crypto import canonical
from app.core.db import new_id
from app.core.errors import AppError
from app.core.runtime import Runtime

from . import contracts, dispatch, service

_token: ContextVar[str] = ContextVar("mcp_token", default="")
log = structlog.get_logger()


def server(rt: Runtime) -> Server:
    sdk = Server(
        "creator-studio", version="0.1.0", instructions="按编号选材，先解析计划，再按授权试拍。"
    )

    @sdk.list_tools()
    async def tools() -> list[types.Tool]:
        return contracts.TOOLS

    @sdk.list_resources()
    async def resources() -> list[types.Resource]:
        return [
            types.Resource(uri=AnyUrl(uri), name=uri.rsplit("/", 1)[1], mimeType="application/json")
            for uri in contracts.RESOURCES
            if "{" not in uri
        ]

    @sdk.list_resource_templates()
    async def templates() -> list[types.ResourceTemplate]:
        return [
            types.ResourceTemplate(uriTemplate=uri, name="task", mimeType="application/json")
            for uri in contracts.RESOURCES
            if "{" in uri
        ]

    @sdk.read_resource()
    async def read(uri: AnyUrl) -> list[ReadResourceContents]:
        try:
            data = await dispatch.resource(rt, _token.get(), str(uri))
        except AppError as exc:
            raise ValueError(exc.code) from None
        except Exception as exc:
            log.error("mcp.resource.failed", error=type(exc).__name__)
            raise ValueError("RESOURCE_UNAVAILABLE") from None
        return [ReadResourceContents(content=canonical(data), mime_type="application/json")]

    @sdk.call_tool(validate_input=False)
    async def invoke(name: str, arguments: dict[str, Any]) -> types.CallToolResult:
        err = False
        ident = str(new_id())
        try:
            meta = sdk.request_context.meta
            skill = getattr(meta, "skillVersion", None) if meta else None
            result = await dispatch.invocation(
                rt, _token.get(), name, arguments, skill[:80] if isinstance(skill, str) else None
            )
        except AppError as exc:
            err = True
            result = {"error": exc.data(ident)}
        except Exception as exc:
            err = True
            log.error("mcp.tool.failed", error=type(exc).__name__, request_id=ident)
            result = {"error": {"code": "INTERNAL_ERROR", "message": "请求未完成", "requestId": ident}}
        return types.CallToolResult(
            structuredContent=result,
            isError=err,
            content=[types.TextContent(type="text", text=canonical(result))],
        )

    return sdk


def manager(rt: Runtime) -> StreamableHTTPSessionManager:
    origin = rt.config.public_base_url
    security = TransportSecuritySettings(
        enable_dns_rebinding_protection=True,
        allowed_hosts=[urlsplit(origin).netloc],
        allowed_origins=[origin],
    )
    return StreamableHTTPSessionManager(
        app=server(rt), json_response=True, stateless=True, security_settings=security
    )


class HttpGateway:
    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        state = scope["app"].state
        rt: Runtime = state.runtime
        auth = Headers(scope=scope).get("authorization", "")
        scheme, _, raw = auth.partition(" ")
        try:
            async with rt.db.transaction() as db:
                await service.authenticate(db, raw if scheme.lower() == "bearer" else "")
        except AppError:
            await JSONResponse({"error": "unauthorized"}, 401, headers={"WWW-Authenticate": "Bearer"})(
                scope, receive, send
            )
            return
        reset = _token.set(raw)
        try:
            await state.mcp.handle_request(scope, receive, send)
        finally:
            _token.reset(reset)


async def stdio(rt: Runtime) -> None:
    raw = os.environ.get("CREATOR_STUDIO_TOKEN", "")
    async with rt.db.transaction() as db:
        await service.authenticate(db, raw)
    sdk = server(rt)
    reset = _token.set(raw)
    try:
        async with stdio_server() as (reader, writer):
            await sdk.run(reader, writer, sdk.create_initialization_options())
    finally:
        _token.reset(reset)
