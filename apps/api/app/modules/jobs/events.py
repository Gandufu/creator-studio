import asyncio
import json
from collections.abc import AsyncIterator

from starlette.requests import Request

from app.core.errors import AppError
from app.core.runtime import Scope
from app.modules.auth import service as auth

from . import repo


async def stream(request: Request, initial: Scope, cursor: int) -> AsyncIterator[str]:
    # A single connection can outlive a session. Authenticate each batch, release
    # its SQL transaction before yielding data to a potentially slow browser.
    rt = initial.rt
    cookie = request.cookies.get(auth.COOKIE, "")
    yield f"id: {cursor}\nretry: 2000\n: connected\n\n"
    idle = 0
    while not await request.is_disconnected():
        try:
            async with rt.db.transaction() as db:
                actor = await auth.web_actor(rt, db, cookie)
                if (actor.workspace_id, actor.user_id) != (initial.ws, initial.user):
                    return
                s = Scope(rt, db, actor)
                rows = await repo.events(s, cursor)
                current = await repo.latest_event(s) if not rows else rows[-1].seq
        except AppError:
            yield "event: session.expired\ndata: {}\n\n"
            return
        if (rows and rows[0].seq != cursor + 1) or current < cursor:
            cursor = current
            yield f"id: {cursor}\nevent: reset\ndata: {{}}\n\n"
            continue
        for row in rows:
            cursor = row.seq
            data = json.dumps({"taskId": str(row.task_id), **row.payload}, separators=(",", ":"))
            yield f"id: {cursor}\nevent: {row.event_type}\ndata: {data}\n\n"
        if len(rows) == 128:
            continue
        idle = 0 if rows else idle + 1
        if idle >= 12:
            idle = 0
            yield ": heartbeat\n\n"
        await asyncio.sleep(1)
