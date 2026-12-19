from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import new_id, utcnow
from app.core.runtime import Scope
from app.core.schemas import Page

from .models import ActiveCanvasSelection, McpCall, McpToken


async def by_hash(db: AsyncSession, hashed: bytes, *, lock: bool = False) -> McpToken | None:
    # The global, unique digest establishes the tenant before any resource lookup.
    stmt = select(McpToken).where(
        McpToken.token_hash == hashed,
        McpToken.revoked_at.is_(None),
        McpToken.expires_at > func.now(),
    )
    return await db.scalar(stmt.with_for_update() if lock else stmt)


async def token_for_update(s: Scope, token_id: UUID) -> McpToken | None:
    return await s.db.scalar(
        select(McpToken)
        .where(McpToken.workspace_id == s.ws, McpToken.id == token_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


async def tokens(s: Scope, page: Page):
    stmt = select(McpToken).where(McpToken.workspace_id == s.ws)
    count = await s.db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = await s.db.scalars(
        stmt.order_by(McpToken.created_at.desc(), McpToken.id.desc())
        .limit(page.page_size)
        .offset(page.offset)
    )
    return rows.all(), count or 0


async def calls(s: Scope, page: Page):
    stmt = (
        select(McpCall, McpToken.prefix)
        .join(
            McpToken, (McpToken.workspace_id == McpCall.workspace_id) & (McpToken.id == McpCall.token_id)
        )
        .where(McpCall.workspace_id == s.ws)
    )
    count = await s.db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = await s.db.execute(
        stmt.order_by(McpCall.created_at.desc(), McpCall.id.desc())
        .limit(page.page_size)
        .offset(page.offset)
    )
    return rows.all(), count or 0


async def record_call(
    s: Scope, tool: str, ref: str | None, request_hash: str, skill_version: str | None
) -> tuple[McpCall, bool]:
    stmt = insert(McpCall).values(
        workspace_id=s.ws,
        id=new_id(),
        token_id=s.actor.token_id,
        tool=tool,
        request_hash=request_hash,
        idempotency_ref=ref,
        skill_version=skill_version,
        status="received",
    )
    fresh = await s.db.scalar(stmt.on_conflict_do_nothing().returning(McpCall))
    if fresh:
        return fresh, True
    existing = await s.db.execute(
        select(McpCall).where(
            McpCall.workspace_id == s.ws,
            McpCall.token_id == s.actor.token_id,
            McpCall.idempotency_ref == ref,
        )
    )
    return existing.scalar_one(), False


async def replace_selection(s: Scope, item: ActiveCanvasSelection | None) -> None:
    if item is None:
        await s.db.execute(
            delete(ActiveCanvasSelection).where(
                ActiveCanvasSelection.workspace_id == s.ws, ActiveCanvasSelection.user_id == s.user
            )
        )
        return
    data = dict(
        node_id=item.node_id,
        task_id=item.task_id,
        updated_at=utcnow(),
        selection=item.selection,
        expires_at=item.expires_at,
    )
    stmt = insert(ActiveCanvasSelection).values(workspace_id=s.ws, user_id=s.user, **data)
    await s.db.execute(stmt.on_conflict_do_update(index_elements=["workspace_id", "user_id"], set_=data))


async def proposals(s: Scope, page: Page, *, status: str | None = None, ident: UUID | None = None):
    from .models import McpProposal as P

    stmt = select(P).where(P.workspace_id == s.ws)
    if ident:
        stmt = stmt.where(P.id == ident)
    if status == "expired":
        stmt = stmt.where(
            (P.status == "expired") | ((P.status == "pending") & (P.expires_at <= func.now()))
        )
    elif status:
        stmt = stmt.where(P.status == status)
        if status == "pending":
            stmt = stmt.where(P.expires_at > func.now())
    count = await s.db.scalar(select(func.count()).select_from(stmt.subquery()))
    items = await s.db.scalars(
        stmt.order_by(P.created_at.desc(), P.id.desc()).offset(page.offset).limit(page.page_size)
    )
    return items.all(), count or 0


async def run_labels(s: Scope, ids: set[UUID]):
    from sqlalchemy import case

    from app.modules.creation.models import ImageRun, ImageTask, ShotVersion
    from app.modules.jobs.models import ModelAttempt, StudioJob

    if not ids:
        return {}
    rows = await s.db.execute(
        select(
            ImageRun.id,
            ImageRun.currency,
            ImageRun.limit_minor,
            ImageTask.title,
            func.array_agg(ShotVersion.group_id.distinct()),
            case(
                (ImageRun.limit_minor == 0, 0),
                (
                    (func.count(ModelAttempt.id) > 0)
                    & (func.count(ModelAttempt.charged_minor) == func.count(ModelAttempt.id))
                    & ~func.bool_or(ShotVersion.state.in_(["queued", "planned", "running", "unknown"])),
                    func.sum(ModelAttempt.charged_minor),
                ),
                else_=None,
            ).label("charge"),
        )
        .join(
            ImageTask,
            (ImageTask.workspace_id == ImageRun.workspace_id) & (ImageTask.id == ImageRun.task_id),
        )
        .join(
            ShotVersion,
            (ShotVersion.workspace_id == ImageRun.workspace_id) & (ShotVersion.run_id == ImageRun.id),
        )
        .outerjoin(
            StudioJob, (StudioJob.workspace_id == s.ws) & (StudioJob.version_id == ShotVersion.id)
        )
        .outerjoin(
            ModelAttempt, (ModelAttempt.workspace_id == s.ws) & (ModelAttempt.job_id == StudioJob.id)
        )
        .where(ImageRun.workspace_id == s.ws, ImageRun.id.in_(ids))
        .group_by(ImageRun.workspace_id, ImageRun.id, ImageTask.title)
    )
    return {row[0]: row for row in rows}
