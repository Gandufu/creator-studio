from typing import Any
from uuid import UUID

from sqlalchemy import text

from app.core.db import new_id
from app.core.runtime import Scope
from app.modules.assets import service as assets

from . import catalog, repo
from .models import ImageEvent, StudioJob
from .schemas import AttemptView

available = catalog.available
configure = catalog.configure
configured = catalog.configured


async def notify(s: Scope, task_id: UUID, event_type: str, **payload: Any) -> None:
    await repo.hold_event_parent(s, task_id)
    seq = await assets.allocate(s, "event")
    s.db.add(
        ImageEvent(workspace_id=s.ws, seq=seq, task_id=task_id, event_type=event_type, payload=payload)
    )


async def enqueue(s: Scope, run_id: UUID, version_id: UUID) -> None:
    s.db.add(StudioJob(id=new_id(), workspace_id=s.ws, run_id=run_id, version_id=version_id))
    await s.db.execute(text("SELECT pg_notify('studio_job_ready',:ws)"), {"ws": str(s.ws)})


async def attempts(s: Scope, run_id: UUID) -> list[AttemptView]:
    rows = await repo.attempts(s, run_id)
    return [
        AttemptView(
            id=t.id,
            version_id=v,
            attempt_no=t.attempt_no,
            status=t.status,
            reserved_minor=t.reserved_minor,
            charged_minor=t.charged_minor,
            remote_id=t.remote_id,
            started_at=t.started_at,
            finished_at=t.finished_at,
            usage=t.usage,
            error_code=t.error_code,
        )
        for t, v in rows
    ]


async def errors(s: Scope, run_id: UUID) -> dict[UUID, str | None]:
    return {job.version_id: job.error_code for job in await repo.jobs(s, run_id)}


async def cancel_waiting(s: Scope, run_id: UUID) -> None:
    for j in await repo.jobs(s, run_id, lock=True):
        if j.status in {"queued", "retrying"}:
            j.status = "cancelled"


async def run_one(rt, ws: UUID) -> bool:
    from .executor import run_one as dispatch

    return await dispatch(rt, ws)


async def settle(s: Scope, attempt_id: UUID, data) -> None:
    from .executor import settle as reconcile

    await reconcile(s, attempt_id, data)
