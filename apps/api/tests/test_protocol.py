import json

import httpx
from fastapi import FastAPI
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client
from pydantic import AnyUrl

from app.modules.mcp.contracts import TOOLS

from .conftest import http, token


async def test_http_tools_and_revocation(client: httpx.AsyncClient, app: FastAPI):
    issued = await token(client, scopes=["read"])
    async with http(app) as ai:
        ai.headers["Authorization"] = "Bearer " + issued["token"]
        async with streamable_http_client(str(ai.base_url.join("/mcp")), http_client=ai) as (
            reader,
            writer,
            _,
        ):
            async with ClientSession(reader, writer) as session:
                await session.initialize()
                names = {t.name for t in (await session.list_tools()).tools}
                assert len(names) == 12 and names == {t.name for t in TOOLS}
                assert len((await session.list_resources()).resources) == 3
                assert len((await session.list_resource_templates()).resourceTemplates) == 1
                selected = await session.read_resource(AnyUrl("studio://canvas/selection"))
                assert selected.contents[0].model_dump()["text"] == "{}"
                view = await session.call_tool("image_capabilities", {})
                assert (
                    not view.isError
                    and view.structuredContent
                    and view.structuredContent["scopes"] == ["read"]
                )
                denied = await session.call_tool(
                    "image_plan", dict(action="draft", title="a", idempotencyRef="1")
                )
                assert denied.isError and "FORBIDDEN" in denied.model_dump_json()
        res = await client.post(f"/api/v1/mcp/tokens/{issued['info']['id']}/revoke")
        assert res.is_success
        assert (await ai.post("/mcp")).status_code == 401
    calls = (await client.get("/api/v1/mcp/calls")).json()["data"]
    assert issued["token"] not in json.dumps(calls)
    assert {x["status"] for x in calls} == {"succeeded", "denied"}


async def test_stdio_uses_token(client: httpx.AsyncClient, app: FastAPI, schema: str):
    import sys

    from mcp.client.stdio import StdioServerParameters, stdio_client

    issued = await token(client)
    cfg = app.state.runtime.config
    env = {
        "TEST_SCHEMA": schema,
        "CREATOR_STUDIO_TOKEN": issued["token"],
        "APP_ENCRYPTION_KEY": cfg.app_encryption_key.get_secret_value(),
        "APP_SIGNING_SECRET": cfg.app_signing_secret.get_secret_value(),
        "DATABASE_URL": cfg.database_url.get_secret_value(),
        "CAS_ROOT": str(cfg.cas_root),
        "ENABLE_MOCK_PROVIDERS": "true",
    }
    params = StdioServerParameters(command=sys.executable, args=["-m", "tests.stdio_process"], env=env)
    async with stdio_client(params) as (reader, writer), ClientSession(reader, writer) as ai:
        await ai.initialize()
        assert len((await ai.list_tools()).tools) == 12
        assert not (await ai.call_tool("image_capabilities", {})).isError
        await client.post(f"/api/v1/mcp/tokens/{issued['info']['id']}/revoke")
        assert (await ai.call_tool("image_capabilities", {})).isError
