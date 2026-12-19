import hmac
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Header, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth import service as auth

from .errors import AppError, forbidden
from .runtime import Runtime, Scope
from .schemas import Meta, Page, Response


def runtime(request: Request) -> Runtime:
    return request.app.state.runtime


async def transaction(request: Request) -> AsyncIterator[AsyncSession]:
    async with runtime(request).db.transaction() as db:
        yield db


Db = Annotated[AsyncSession, Depends(transaction, scope="function")]


def browser_origin(request: Request) -> None:
    if request.headers.get("origin") != runtime(request).config.public_base_url:
        raise AppError("INVALID_ORIGIN", "请求来源无效", 403)


def check_csrf(request: Request, s: Scope) -> None:
    browser_origin(request)
    supplied = request.headers.get("x-csrf-token", "")
    cookie = request.cookies.get(auth.COOKIE, "")
    if not supplied.isascii() or not hmac.compare_digest(supplied, auth.csrf(s.rt, s.actor, cookie)):
        forbidden()


async def authenticated(request: Request, db: Db) -> Scope:
    rt = runtime(request)
    cookie = request.cookies.get(auth.COOKIE, "")
    actor = await auth.web_actor(rt, db, cookie)
    if request.method not in {"GET", "HEAD", "OPTIONS"}:
        check_csrf(request, Scope(rt, db, actor, request.state.request_id))
    return Scope(rt, db, actor, request.state.request_id)


LoggedIn = Annotated[Scope, Depends(authenticated, scope="function")]


async def web(request: Request, s: LoggedIn) -> Scope:
    if request.method not in {"GET", "HEAD", "OPTIONS"}:
        s.actor.require_write()
    return s


Current = Annotated[Scope, Depends(web, scope="function")]
Version = Annotated[int, Header(alias="If-Match", ge=1)]
IdempotencyKey = Annotated[
    str, Header(alias="Idempotency-Key", min_length=1, max_length=160, pattern=r"^\S+$")
]


def reply[T](s: Scope, value: T, page: Page | None = None, total: int | None = None) -> Response[T]:
    return Response(
        data=value,
        meta=Meta(
            request_id=str(s.request_id),
            page=page.page if page else None,
            page_size=page.page_size if page else None,
            total=total,
        ),
    )
