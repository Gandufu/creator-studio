from fastapi import APIRouter, Request
from fastapi.responses import Response as HttpResponse

from app.core.http import Current, Db, LoggedIn, browser_origin, reply, runtime
from app.core.runtime import Scope
from app.core.schemas import Done, Response

from . import service
from .schemas import Identity, Login

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login")
async def sign_in(data: Login, request: Request, response: HttpResponse, db: Db) -> Response[Identity]:
    browser_origin(request)
    rt = runtime(request)
    actor, cookie = await service.login(rt, db, data)
    s = Scope(rt, db, actor, request.state.request_id)
    response.set_cookie(
        service.COOKIE, cookie, httponly=True, secure=True, samesite="lax", max_age=12 * 3600, path="/"
    )
    service.audit(s, "session.created", "user", s.user)
    return reply(s, await service.identity(s, cookie))


@router.get("/me")
async def me(request: Request, s: Current) -> Response[Identity]:
    return reply(s, await service.identity(s, request.cookies.get(service.COOKIE, "")))


@router.post("/logout")
async def sign_out(request: Request, response: HttpResponse, s: LoggedIn) -> Response[Done]:
    await service.logout(s, request.cookies.get(service.COOKIE, ""))
    response.delete_cookie(service.COOKIE, path="/", secure=True, httponly=True, samesite="lax")
    return reply(s, Done())
