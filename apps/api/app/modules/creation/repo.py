from uuid import UUID

from sqlalchemy import func, select

from app.core.errors import not_found
from app.core.runtime import Scope
from app.core.schemas import Page

from .models import ImageGroup, ImageRun, ImageShot, ImageTask, ShotVersion, VersionBinding, VersionInput


async def task(s: Scope, ident: UUID, *, lock: bool = False) -> ImageTask:
    q = select(ImageTask).where(
        ImageTask.workspace_id == s.ws, ImageTask.id == ident, ImageTask.archived_at.is_(None)
    )
    row = await s.db.scalar(
        q.with_for_update(key_share=True).execution_options(populate_existing=True) if lock else q
    )
    if not row:
        not_found()
    return row


async def recent(s: Scope, page: Page, q: str, purpose: str):
    stmt = select(ImageTask).where(
        ImageTask.workspace_id == s.ws, ImageTask.purpose == purpose, ImageTask.archived_at.is_(None)
    )
    if q:
        stmt = stmt.where(
            ImageTask.title.icontains(q, autoescape=True)
            | ImageTask.instruction.icontains(q, autoescape=True)
        )
    total = await s.db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = (
        await s.db.scalars(
            stmt.order_by(ImageTask.updated_at.desc(), ImageTask.id.desc())
            .offset(page.offset)
            .limit(page.page_size)
        )
    ).all()
    return rows, total or 0


async def groups(s: Scope, ident: UUID, lock: bool = False):
    stmt = (
        select(ImageGroup)
        .where(ImageGroup.workspace_id == s.ws, ImageGroup.task_id == ident)
        .order_by(ImageGroup.group_no)
    )
    return (await s.db.scalars(stmt.with_for_update() if lock else stmt)).all()


async def shots(s: Scope, ident: UUID, lock: bool = False):
    stmt = (
        select(ImageShot)
        .where(ImageShot.workspace_id == s.ws, ImageShot.task_id == ident)
        .order_by(ImageShot.group_id, ImageShot.shot_no)
    )
    return (await s.db.scalars(stmt.with_for_update() if lock else stmt)).all()


async def versions(s: Scope, ids: set[UUID]):
    if not ids:
        return {}
    versions = await s.db.scalars(
        select(ShotVersion).where(ShotVersion.workspace_id == s.ws, ShotVersion.id.in_(ids))
    )
    return {v.id: v for v in versions}


async def run_versions(s: Scope, run_id: UUID):
    return (
        await s.db.scalars(
            select(ShotVersion)
            .where(ShotVersion.workspace_id == s.ws, ShotVersion.run_id == run_id)
            .order_by(ShotVersion.id)
        )
    ).all()


async def inputs(s: Scope, version_ids: list[UUID]):
    return (
        await s.db.scalars(
            select(VersionInput)
            .where(VersionInput.workspace_id == s.ws, VersionInput.version_id.in_(version_ids))
            .order_by(VersionInput.version_id, VersionInput.position)
        )
    ).all()


async def bindings(s: Scope, version_ids: list[UUID]):
    return (
        await s.db.scalars(
            select(VersionBinding)
            .where(VersionBinding.workspace_id == s.ws, VersionBinding.version_id.in_(version_ids))
            .order_by(VersionBinding.version_id, VersionBinding.actor_slot, VersionBinding.kind)
        )
    ).all()


async def latest_numbers(s: Scope, task_id: UUID) -> dict[UUID, int]:
    rows = await s.db.execute(
        select(ShotVersion.shot_id, func.max(ShotVersion.version_no))
        .where(ShotVersion.workspace_id == s.ws, ShotVersion.task_id == task_id)
        .group_by(ShotVersion.shot_id)
    )
    return {k: v for k, v in rows}


async def by_key(s: Scope, key: str) -> ImageRun | None:
    return await s.db.scalar(
        select(ImageRun).where(ImageRun.workspace_id == s.ws, ImageRun.idempotency_key == key)
    )


async def run(s: Scope, ident: UUID, lock: bool = False) -> ImageRun:
    result = await s.db.get(ImageRun, (s.ws, ident), with_for_update=lock)
    if not result:
        not_found()
    return result


async def active_run(s: Scope, task_id: UUID) -> UUID | None:
    return await s.db.scalar(
        select(ShotVersion.run_id)
        .where(
            ShotVersion.workspace_id == s.ws,
            ShotVersion.task_id == task_id,
            ShotVersion.state.in_(["planned", "running", "queued", "unknown"]),
        )
        .limit(1)
    )


def delivery_scope(s: Scope, *, task_id: UUID | None = None, title: str = ""):
    """Restrict Drive transfers to all output revisions and approved groups of matching tasks."""
    tasks = select(ImageTask.id).where(ImageTask.workspace_id == s.ws, ImageTask.archived_at.is_(None))
    if task_id:
        tasks = tasks.where(ImageTask.id == task_id)
    if title:
        tasks = tasks.where(ImageTask.title.icontains(title, autoescape=True))
    assets = select(ShotVersion.output_asset_id).where(
        ShotVersion.workspace_id == s.ws,
        ShotVersion.task_id.in_(tasks),
        ShotVersion.output_asset_id.is_not(None),
    )
    groups = select(ImageGroup.id).where(ImageGroup.workspace_id == s.ws, ImageGroup.task_id.in_(tasks))
    return assets, groups


async def outputs(s: Scope, asset_id: UUID):
    return (
        await s.db.execute(
            select(ShotVersion.task_id, ShotVersion.id).where(
                ShotVersion.workspace_id == s.ws, ShotVersion.output_asset_id == asset_id
            )
        )
    ).all()


async def anchors(s: Scope, task_id: UUID, keys: set[UUID], *, mock: bool):
    if not keys:
        return {}
    rows = await s.db.execute(
        select(VersionBinding.continuity_key, ShotVersion)
        .join(
            ShotVersion,
            (ShotVersion.id == VersionBinding.version_id)
            & (ShotVersion.workspace_id == VersionBinding.workspace_id),
        )
        .where(
            VersionBinding.workspace_id == s.ws,
            VersionBinding.task_id == task_id,
            VersionBinding.continuity_key.in_(keys),
            VersionBinding.mode == "random",
            ShotVersion.state == "succeeded",
            # Test contact sheets and real renders must never establish each other's identity.
            ShotVersion.origin.in_(["mock"] if mock else ["generation", "upload"]),
            ShotVersion.parameters["historical"].astext.is_distinct_from("true"),
            ShotVersion.parameters["stopRequested"].astext.is_distinct_from("true"),
        )
        .distinct(VersionBinding.continuity_key)
        .order_by(VersionBinding.continuity_key, ShotVersion.finished_at, ShotVersion.id)
    )
    return {key: version for key, version in rows}
