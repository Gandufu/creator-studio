"""Read models scoped to one workspace. Resolve only the requested page of groups."""

from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import case, func, or_, select, text

from app.core.errors import not_found
from app.core.runtime import Scope
from app.modules.auth.models import User
from app.modules.creation.models import (
    ImageGroup,
    ImageRun,
    ImageShot,
    ImageTask,
    ShotVersion,
    VersionBinding,
    VersionInput,
)
from app.modules.gallery.models import GalleryAlbum
from app.modules.jobs.models import ModelAttempt, StudioJob
from app.modules.mcp.models import McpCall, McpProposal, McpToken

from .models import ReviewComment
from .schemas import MetricFilter, RecordFilter


async def group(s: Scope, ident: UUID, *, lock: bool = False):
    task_id = await s.db.scalar(
        select(ImageGroup.task_id).where(ImageGroup.workspace_id == s.ws, ImageGroup.id == ident)
    )
    if not task_id:
        not_found()
    t = await s.db.get(ImageTask, (s.ws, task_id), with_for_update=lock, populate_existing=lock)
    if not t or t.archived_at or t.purpose != "photo":
        not_found()
    g = await s.db.get(ImageGroup, (s.ws, ident), with_for_update=lock, populate_existing=lock)
    if not g:
        not_found()
    return g, t


async def via_shot(s: Scope, ident: UUID, *, lock: bool = False):
    gid = await s.db.scalar(
        select(ImageShot.group_id).where(ImageShot.workspace_id == s.ws, ImageShot.id == ident)
    )
    if not gid:
        not_found()
    g, t = await group(s, gid, lock=lock)
    shot = await s.db.get(ImageShot, (s.ws, ident), with_for_update=lock, populate_existing=lock)
    if not shot:
        not_found()
    return g, t, shot


async def version(s: Scope, ident: UUID):
    item = await s.db.get(ShotVersion, (s.ws, ident))
    if not item:
        not_found()
    return item


def record_query(s: Scope, filters: RecordFilter):
    g, t, v = ImageGroup, ImageTask, ShotVersion
    a = GalleryAlbum
    q = (
        select(g, t, a.id)
        .join(t, (t.id == g.task_id) & (t.workspace_id == g.workspace_id))
        .outerjoin(a, (a.workspace_id == g.workspace_id) & (a.source_group_id == g.id))
        .where(g.workspace_id == s.ws, t.archived_at.is_(None), t.purpose == "photo")
    )
    if filters.id:
        q = q.where(or_(g.id == filters.id, g.task_id == filters.id))
    if filters.source:
        q = q.where(t.source == filters.source)
    if filters.review_state:
        q = q.where(g.review_state == filters.review_state)
    if filters.state:
        shot = ImageShot
        phase = case(
            (func.bool_or(v.state == "unknown"), "unknown"),
            (func.bool_or(v.state == "running"), "running"),
            (func.bool_or((v.provider == "harness") & (v.state == "queued")), "awaiting_upload"),
            (func.bool_or(v.state.in_(["queued", "planned"])), "queued"),
            (
                func.count(shot.id)
                == func.count(shot.id).filter(
                    (shot.selected_id == shot.target_id) & (v.state == "succeeded")
                ),
                "succeeded",
            ),
            (func.count(shot.selected_id) > 0, "partial"),
            (func.bool_or(v.state == "failed"), "failed"),
            (func.bool_or(v.state == "cancelled"), "cancelled"),
            else_="draft",
        )
        status = (
            select(shot.group_id)
            .outerjoin(v, (v.id == shot.target_id) & (v.workspace_id == shot.workspace_id))
            .where(shot.workspace_id == s.ws)
            .group_by(shot.group_id)
            .having(phase == filters.state)
        )
        q = q.where(g.id.in_(status))
    term = filters.q.strip()
    b = VersionBinding
    mat = (
        select(v.group_id)
        .join(b, (v.workspace_id == b.workspace_id) & (b.version_id == v.id))
        .where(v.workspace_id == s.ws)
    )
    if filters.number or filters.kind:
        selected = mat
        if filters.number:
            selected = selected.where(b.snapshot["number"].astext == str(filters.number))
        if filters.kind:
            selected = selected.where(b.kind == filters.kind)
        q = q.where(g.id.in_(selected))
    if term:
        import re

        search = [col.icontains(term, autoescape=True) for col in (t.title, g.title, t.instruction)]
        search.extend(
            [
                g.id.in_(
                    select(v.group_id).where(
                        v.workspace_id == s.ws, v.final_prompt.icontains(term, autoescape=True)
                    )
                ),
                g.id.in_(
                    select(v.group_id)
                    .join(
                        ReviewComment,
                        (ReviewComment.workspace_id == v.workspace_id)
                        & (ReviewComment.version_id == v.id),
                    )
                    .where(v.workspace_id == s.ws, ReviewComment.body.icontains(term, autoescape=True))
                ),
                g.id.in_(mat.where(b.snapshot["name"].astext.icontains(term, autoescape=True))),
            ]
        )
        match = re.fullmatch(r"(人像|人物|衣服|服装|穿搭|动作|姿势|模板)?[：:#\s]*([0-9]{1,19})", term)
        if match:
            kind = {
                "人像": "person",
                "人物": "person",
                "衣服": "wear",
                "服装": "wear",
                "穿搭": "wear",
                "动作": "pose",
                "姿势": "pose",
                "模板": "template",
            }.get(match[1])
            ids = mat.where(b.snapshot["number"].astext == str(int(match[2])))
            search.append(g.id.in_(ids.where(b.kind == kind) if kind else ids))
        q = q.where(or_(*search))
    return q


async def page(s: Scope, filters: RecordFilter):
    q = record_query(s, filters)
    total = await s.db.scalar(select(func.count()).select_from(q.subquery()))
    rows = await s.db.execute(
        q.order_by(ImageGroup.updated_at.desc(), ImageGroup.id.desc())
        .offset(filters.offset)
        .limit(filters.page_size)
    )
    return rows.all(), total or 0


async def shots(s: Scope, groups: Sequence[UUID], *, lock: bool = False):
    q = (
        select(ImageShot)
        .where(ImageShot.workspace_id == s.ws, ImageShot.group_id.in_(groups))
        .order_by(ImageShot.group_id, ImageShot.shot_no)
    )
    return (await s.db.scalars(q.with_for_update() if lock else q)).all()


async def versions(
    s: Scope, *, ids: set[UUID] | None = None, group_id: UUID | None = None, shot_id: UUID | None = None
):
    q = select(ShotVersion).where(ShotVersion.workspace_id == s.ws)
    if ids is not None:
        q = q.where(ShotVersion.id.in_(ids))
    if group_id:
        q = q.where(ShotVersion.group_id == group_id)
    if shot_id:
        q = q.where(ShotVersion.shot_id == shot_id)
    return (await s.db.scalars(q.order_by(ShotVersion.shot_id, ShotVersion.version_no.desc()))).all()


async def album_id(s: Scope, gid: UUID):
    return await s.db.scalar(
        select(GalleryAlbum.id).where(
            GalleryAlbum.workspace_id == s.ws, GalleryAlbum.source_group_id == gid
        )
    )


async def bindings(s: Scope, ids: set[UUID]):
    b = VersionBinding
    return (
        await s.db.scalars(
            select(b).where(b.workspace_id == s.ws, b.version_id.in_(ids)).order_by(b.actor_slot, b.kind)
        )
    ).all()


async def inputs(s: Scope, ids: set[UUID]):
    b = VersionInput
    return (
        await s.db.scalars(
            select(b).where(b.workspace_id == s.ws, b.version_id.in_(ids)).order_by(b.position)
        )
    ).all()


async def runs(s: Scope, ids: set[UUID]):
    return {
        row.id: row
        for row in await s.db.scalars(
            select(ImageRun).where(ImageRun.workspace_id == s.ws, ImageRun.id.in_(ids))
        )
    }


async def attempts(s: Scope, ids: set[UUID]):
    j, a = StudioJob, ModelAttempt
    return (
        await s.db.execute(
            select(j.version_id, a)
            .join(j, (j.workspace_id == a.workspace_id) & (a.job_id == j.id))
            .where(a.workspace_id == s.ws, j.version_id.in_(ids))
            .order_by(a.attempt_no)
        )
    ).all()


async def traces(s: Scope, run_ids: set[UUID]):
    c, t, p = McpCall, McpToken, McpProposal
    return (
        await s.db.execute(
            select(func.coalesce(c.run_id, p.run_id), c.id, t.prefix, c.skill_version, p.id)
            .join(t, (t.workspace_id == c.workspace_id) & (t.id == c.token_id))
            .outerjoin(p, (p.workspace_id == c.workspace_id) & (p.call_id == c.id))
            .where(
                c.workspace_id == s.ws,
                c.tool == "image_generate",
                c.status == "succeeded",
                or_(p.run_id.in_(run_ids), c.run_id.in_(run_ids)),
            )
        )
    ).all()


def comment_query(s: Scope):
    c, v, t = ReviewComment, ShotVersion, McpToken
    return (
        select(c, User.email, t.label, v.shot_id, v.group_id)
        .join(v, (v.workspace_id == c.workspace_id) & (v.id == c.version_id))
        .join(User, User.id == c.user_id)
        .outerjoin(t, (t.workspace_id == c.workspace_id) & (t.id == c.token_id))
        .where(c.workspace_id == s.ws)
        .order_by(c.created_at.desc(), c.id.desc())
    )


async def notes(s: Scope, ids: set[UUID]):
    return (await s.db.execute(comment_query(s).where(ReviewComment.version_id.in_(ids)))).all()


async def comment_counts(s: Scope, groups: Sequence[UUID]):
    v, c = ShotVersion, ReviewComment
    rows = await s.db.execute(
        select(v.shot_id, func.count())
        .join(c, (v.workspace_id == c.workspace_id) & (v.id == c.version_id))
        .where(v.workspace_id == s.ws, v.group_id.in_(groups))
        .group_by(v.shot_id)
    )
    return dict(rows.tuples().all())


async def author(s: Scope, ident: UUID) -> str:
    from app.modules.auth.models import WorkspaceMember

    return (
        await s.db.scalar(
            select(User.email)
            .join(WorkspaceMember, WorkspaceMember.user_id == User.id)
            .where(WorkspaceMember.workspace_id == s.ws, User.id == ident)
        )
        or ""
    )


async def by_key(s: Scope, key: str):
    return await s.db.scalar(
        select(ImageRun).where(ImageRun.workspace_id == s.ws, ImageRun.idempotency_key == key)
    )


async def by_upload(s: Scope, asset_id: UUID):
    return await s.db.scalar(
        select(ShotVersion.id).where(
            ShotVersion.workspace_id == s.ws, ShotVersion.output_asset_id == asset_id
        )
    )


async def by_run(s: Scope, key: UUID):
    return await s.db.scalar(
        select(ShotVersion).where(ShotVersion.workspace_id == s.ws, ShotVersion.run_id == key)
    )


async def find(s: Scope, collection: str, filters: RecordFilter):
    v = ShotVersion
    if collection == "comments":
        q = comment_query(s)
        if filters.q.strip():
            q = q.where(ReviewComment.body.icontains(filters.q.strip(), autoescape=True))
    else:
        q = select(v).where(v.workspace_id == s.ws).order_by(v.created_at.desc(), v.id.desc())
        if filters.q.strip():
            q = q.where(v.final_prompt.icontains(filters.q.strip(), autoescape=True))
    if filters.id:
        q = q.where(
            or_(
                v.id == filters.id,
                v.shot_id == filters.id,
                v.group_id == filters.id,
                v.task_id == filters.id,
            )
        )
    if filters.number or filters.kind:
        b = VersionBinding
        ids = select(b.version_id).where(b.workspace_id == s.ws)
        if filters.number:
            ids = ids.where(b.snapshot["number"].astext == str(filters.number))
        if filters.kind:
            ids = ids.where(b.kind == filters.kind)
        q = q.where(v.id.in_(ids))
    total = await s.db.scalar(select(func.count()).select_from(q.order_by(None).subquery())) or 0
    rows = await s.db.execute(q.offset(filters.offset).limit(filters.page_size))
    return (rows.all() if collection == "comments" else rows.scalars().all()), total


async def metric_options(s: Scope):
    v = ShotVersion
    t = ImageTask
    result = await s.db.execute(
        select(v.model, v.prompt_revision)
        .join(t, (t.workspace_id == v.workspace_id) & (t.id == v.task_id))
        .where(
            v.workspace_id == s.ws,
            t.purpose == "photo",
            t.archived_at.is_(None),
            (v.origin == "generation") | ((v.provider == "harness") & (v.state == "succeeded")),
        )
        .distinct()
    )
    rows = result.all()
    return sorted({r.model for r in rows if r.model}), sorted({r.prompt_revision for r in rows})


async def metric_rows(s: Scope, filters: MetricFilter):
    # Coalesce only call counts. Missing settlement amounts are always explicit.
    return (
        await s.db.execute(
            text("""
        WITH first_inputs AS (
          SELECT DISTINCT ON (v.group_id) v.group_id, v.model, v.prompt_revision
          FROM shot_versions v
          WHERE v.workspace_id=:ws AND (v.origin='generation' OR (v.provider='harness' AND v.state='succeeded'))
          ORDER BY v.group_id, v.created_at, v.id
        ), cohort AS (
          SELECT g.id
          FROM image_groups g
          JOIN image_tasks t ON (t.workspace_id,t.id)=(g.workspace_id,g.task_id)
          JOIN first_inputs f ON f.group_id=g.id
          WHERE g.workspace_id=:ws AND t.purpose='photo' AND t.archived_at IS NULL
            AND (CAST(:days AS int) IS NULL OR g.created_at >= NOW() - CAST(:days AS int) * interval '1 day')
            AND (CAST(:model AS text) IS NULL OR f.model=:model)
            AND (CAST(:prompt_revision AS text) IS NULL OR f.prompt_revision=:prompt_revision)
            AND (CAST(:source AS text) IS NULL OR t.source=:source)
            AND (CAST(:task_type AS text) IS NULL OR
                 (t.group_count * t.shots_per_group > 1) = (:task_type='series'))
        ), real AS (
          SELECT v.id,v.shot_id,v.group_id,v.version_no,v.state,v.provider,r.currency,
                 count(a.id) FILTER(WHERE a.status NOT IN ('reserved','cancelled')) AS calls,
                 sum(a.charged_minor) AS settled,
                 count(a.id) FILTER(WHERE a.charged_minor IS NULL) AS pending
          FROM shot_versions v
          JOIN image_runs r ON (r.workspace_id,r.id)=(v.workspace_id,v.run_id)
          LEFT JOIN studio_jobs j ON (j.workspace_id,j.version_id)=(v.workspace_id,v.id)
          LEFT JOIN model_attempts a ON (a.workspace_id,a.job_id)=(j.workspace_id,j.id)
          WHERE v.workspace_id=:ws AND v.group_id IN (SELECT id FROM cohort)
            AND (v.origin='generation' OR (v.provider='harness' AND v.state='succeeded'))
          GROUP BY v.workspace_id,v.id,r.currency
        )
        SELECT s.group_id,s.id AS shot_id,s.selected_id,g.review_state,
               v.id,v.version_no,v.state,v.provider,v.currency,v.calls,v.settled,v.pending
          FROM image_shots s
          JOIN image_groups g ON (g.workspace_id,g.id)=(s.workspace_id,s.group_id)
          LEFT JOIN real v ON v.shot_id=s.id
         WHERE s.workspace_id=:ws AND s.group_id IN (SELECT id FROM cohort)
         ORDER BY s.group_id,s.id,v.version_no
    """),
            {"ws": s.ws, **filters.model_dump()},
        )
    ).all()
