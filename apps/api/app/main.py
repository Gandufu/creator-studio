from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from urllib.parse import urlsplit

import structlog
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import IntegrityError
from starlette.datastructures import Headers, MutableHeaders
from starlette.exceptions import HTTPException
from starlette.routing import Route
from starlette.types import ASGIApp, Message, Receive, Send
from starlette.types import Scope as ASGIScope

from app.core.config import ROOT, Settings, settings
from app.core.db import new_id
from app.core.errors import AppError
from app.core.logging import configure
from app.core.runtime import Runtime
from app.core.schemas import ErrorResponse
from app.modules.assets import router as assets_router
from app.modules.auth import router as auth_router
from app.modules.auth import service as auth
from app.modules.creation import router as creation_router
from app.modules.drive import router as drive_router
from app.modules.gallery import router as gallery_router
from app.modules.jobs import router as jobs_router
from app.modules.materials import router as materials_router
from app.modules.mcp import protocol
from app.modules.mcp import router as mcp_router
from app.modules.review import router as review_router
from app.workers.runner import workers

log = structlog.get_logger()
WEB = ROOT / "apps" / "web" / "dist"


class RequestBoundary:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: ASGIScope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        ident = new_id()
        scope.setdefault("state", {})["request_id"] = ident
        rt: Runtime = scope["app"].state.runtime
        host = Headers(scope=scope).get("host", "")
        if host.lower() != urlsplit(rt.config.public_base_url).netloc.lower():
            await JSONResponse(
                {"error": AppError("INVALID_HOST", "服务地址无效", 400).data(str(ident))}, 400
            )(scope, receive, send)
            return
        started = False

        async def respond(msg: Message) -> None:
            nonlocal started
            if msg["type"] == "http.response.start":
                started = True
                headers = MutableHeaders(scope=msg)
                headers["X-Request-ID"] = str(ident)
                headers["X-Content-Type-Options"] = "nosniff"
                headers["Referrer-Policy"] = "no-referrer"
                headers["X-Frame-Options"] = "DENY"
                headers.setdefault("Cache-Control", "no-store")
            await send(msg)

        try:
            await self.app(scope, receive, respond)
        except Exception as exc:
            # Never include raw SQL, credentials, request bodies or external URLs.
            log.error("request.failed", error=type(exc).__name__, request_id=str(ident))
            if started:
                raise RuntimeError("stream interrupted") from None
            error = AppError("INTERNAL_ERROR", "请求未完成，请重试", 500)
            await JSONResponse({"error": error.data(str(ident))}, 500)(scope, receive, respond)


def problem(req: Request, err: AppError) -> JSONResponse:
    return JSONResponse({"error": err.data(str(req.state.request_id))}, status_code=err.http_status)


def create_app(
    config: Settings | None = None, *, schema: str | None = None, run_workers: bool = True
) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        configure()
        rt = Runtime(config or settings(), schema=schema)
        app.state.runtime = rt
        try:
            await rt.db.check()
            if rt.config.local:
                rt.local_user = await auth.load_local(rt)
            app.state.mcp = protocol.manager(rt)
            async with app.state.mcp.run(), workers(rt, enabled=run_workers):
                yield
        finally:
            await rt.providers.close()
            await rt.db.close()

    app = FastAPI(
        title="Creator Studio",
        version="0.1.0",
        lifespan=lifespan,
        docs_url=None,
        redoc_url=None,
        responses={
            status: {"model": ErrorResponse}
            for status in (400, 401, 403, 404, 409, 413, 415, 422, 429, 503)
        },
    )
    app.add_middleware(RequestBoundary)

    @app.exception_handler(AppError)
    async def application_error(req: Request, exc: AppError) -> JSONResponse:
        return problem(req, exc)

    @app.exception_handler(RequestValidationError)
    async def validation_error(req: Request, exc: RequestValidationError) -> JSONResponse:
        paths = [list(error["loc"]) for error in exc.errors()[:8]]
        return problem(req, AppError("INVALID_INPUT", "请核对输入内容", 422, fields=paths))

    @app.exception_handler(IntegrityError)
    async def integrity_error(req: Request, exc: IntegrityError) -> JSONResponse:
        return problem(req, AppError("CONFLICT", "记录已更新，或引用已失效", 409))

    @app.exception_handler(HTTPException)
    async def http_error(req: Request, exc: HTTPException) -> JSONResponse:
        return problem(
            req,
            AppError(
                "NOT_FOUND" if exc.status_code == 404 else "HTTP_ERROR",
                "找不到这条记录" if exc.status_code == 404 else "请求无效",
                exc.status_code,
            ),
        )

    for entry in (
        auth_router.router,
        creation_router.router,
        mcp_router.router,
        assets_router.router,
        drive_router.router,
        jobs_router.router,
        review_router.router,
        gallery_router.router,
        materials_router.router,
    ):
        app.include_router(entry, prefix="/api/v1")
    app.router.routes.append(Route("/mcp", protocol.HttpGateway(), methods=["GET", "POST", "DELETE"]))
    app.mount("/assets", StaticFiles(directory=WEB / "assets", check_dir=False), name="assets")

    app.mount("/vision", StaticFiles(directory=WEB / "vision", check_dir=False), name="vision")

    @app.get("/{path:path}", include_in_schema=False)
    async def index(path: str) -> FileResponse:
        if path.startswith(("api/", "mcp/")) or not (WEB / "index.html").is_file():
            raise AppError("NOT_FOUND", "找不到页面", 404)
        return FileResponse(WEB / "index.html")

    return app
