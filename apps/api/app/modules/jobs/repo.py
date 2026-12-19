from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.runtime import Scope

from .models import ImageEvent, ModelAttempt, StudioJob


async def attempts(s: Scope, run_id: UUID):
    return (
        await s.db.execute(
            select(ModelAttempt, StudioJob.version_id)
            .join(
                StudioJob,
                (StudioJob.workspace_id == ModelAttempt.workspace_id)
                & (StudioJob.id == ModelAttempt.job_id),
            )
            .where(ModelAttempt.workspace_id == s.ws, StudioJob.run_id == run_id)
            .order_by(ModelAttempt.started_at)
        )
    ).all()


async def jobs(s: Scope, run_id: UUID, lock: bool = False):
    stmt = (
        select(StudioJob)
        .where(StudioJob.workspace_id == s.ws, StudioJob.run_id == run_id)
        .order_by(StudioJob.id)
    )
    return (await s.db.scalars(stmt.with_for_update() if lock else stmt)).all()


async def pick(db: AsyncSession, ws: UUID) -> StudioJob | None:
    return await db.scalar(
        select(StudioJob)
        .where(
            StudioJob.workspace_id == ws,
            StudioJob.queue_lane == "image",
            ((StudioJob.status.in_(["queued", "retrying"])) & (StudioJob.run_after <= func.now()))
            | ((StudioJob.status == "running") & (StudioJob.lease_until <= func.now())),
        )
        .order_by(StudioJob.priority, StudioJob.run_after, StudioJob.created_at, StudioJob.id)
        .with_for_update(skip_locked=True)
        .limit(1)
    )


async def events(s: Scope, cursor: int):
    return (
        await s.db.scalars(
            select(ImageEvent)
            .where(ImageEvent.workspace_id == s.ws, ImageEvent.seq > cursor)
            .order_by(ImageEvent.seq)
            .limit(128)
        )
    ).all()


async def latest_event(s: Scope) -> int:
    return (
        await s.db.scalar(select(func.max(ImageEvent.seq)).where(ImageEvent.workspace_id == s.ws)) or 0
    )


async def latest(s: Scope, job_id: UUID) -> ModelAttempt | None:
    return await s.db.scalar(
        select(ModelAttempt)
        .where(ModelAttempt.workspace_id == s.ws, ModelAttempt.job_id == job_id)
        .order_by(ModelAttempt.attempt_no.desc())
        .limit(1)
    )


async def hold_event_parent(s: Scope, task_id: UUID) -> None:
    from app.core.errors import not_found
    from app.modules.creation.models import ImageTask

    # Acquire the event FK lock before the workspace counter, including on Drive callbacks.
    task = await s.db.scalar(
        select(ImageTask.id)
        .where(ImageTask.workspace_id == s.ws, ImageTask.id == task_id)
        .with_for_update(read=True, key_share=True)
    )
    if not task:
        not_found()
