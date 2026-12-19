from collections import defaultdict
from collections.abc import Iterable
from uuid import UUID

from sqlalchemy import Integer, cast, func, or_, select

from app.core.errors import invalid, not_found
from app.core.runtime import Scope

from .models import ImageMaterial as M
from .models import MaterialRevision as R
from .models import MaterialView as V
from .schemas import MaterialFilter


async def material(s: Scope, ident: UUID, *, lock: bool = False) -> M:
    stmt = select(M).where(M.workspace_id == s.ws, M.id == ident, M.archived_at.is_(None))
    row = await s.db.scalar(
        stmt.with_for_update().execution_options(populate_existing=True) if lock else stmt
    )
    if not row:
        not_found()
    return row


async def revision(s: Scope, item: M, ident: UUID | None = None) -> R:
    row = await s.db.get(R, (s.ws, ident or item.current_revision_id))
    if not row or row.material_id != item.id or row.kind != item.kind:
        not_found()
    return row


async def history(s: Scope, ident: UUID, page):
    stmt = select(R).where(R.workspace_id == s.ws, R.material_id == ident)
    total = await s.db.scalar(select(func.count()).select_from(stmt.subquery()))
    result = await s.db.scalars(
        stmt.order_by(R.revision.desc()).limit(page.page_size).offset(page.offset)
    )
    return result.all(), total or 0


async def views(s: Scope, revisions: Iterable[UUID]) -> dict[UUID, list[V]]:
    result: dict[UUID, list[V]] = defaultdict(list)
    for row in await s.db.scalars(
        select(V).where(V.workspace_id == s.ws, V.revision_id.in_(revisions)).order_by(V.slot_no)
    ):
        result[row.revision_id].append(row)
    return result


def current(s: Scope):
    return (
        select(M, R)
        .join(
            R,
            (R.workspace_id == M.workspace_id)
            & (R.material_id == M.id)
            & (M.current_revision_id == R.id),
        )
        .where(M.workspace_id == s.ws, M.archived_at.is_(None))
    )


def filtered(s: Scope, p: MaterialFilter):
    stmt = current(s)
    if p.kind:
        stmt = stmt.where(M.kind == p.kind)
    if p.id:
        stmt = stmt.where(M.id == p.id)
    if p.number:
        stmt = stmt.where(M.number == p.number)
    if q := p.q.strip():
        search = [
            M.name.icontains(q, autoescape=True),
            func.array_to_string(M.tags, " ").icontains(q, autoescape=True),
            R.profile["traits"].astext.icontains(q, autoescape=True),
            R.profile["features"].astext.icontains(q, autoescape=True),
        ]
        if q.isdecimal() and len(q) <= 18:
            search.append(M.number == int(q))
        stmt = stmt.where(or_(*search))
    if p.tags:
        stmt = stmt.where(M.tags.contains(p.tags))
    facets: dict[str, list[str]] = defaultdict(list)
    for value in p.features:
        key, sep, label = value.partition("=")
        if not sep or not key or not label:
            invalid("特征筛选格式不正确")
        facets[key].append(label)
    for key, labels in facets.items():
        stmt = stmt.where(or_(*(R.profile["features"][key].contains([label]) for label in labels)))
    if p.min_height:
        stmt = stmt.where(cast(R.profile["heightCm"].astext, Integer) >= p.min_height)
    if p.max_height:
        stmt = stmt.where(cast(R.profile["heightCm"].astext, Integer) <= p.max_height)
    choose = select(V.id).where(V.workspace_id == s.ws, V.revision_id == R.id)
    if p.channel:
        choose = choose.where(V.channel == p.channel)
    for angle in set(p.angles):
        options = choose.where(V.angle == angle)
        if p.kind == "person":
            options = options.where(
                V.is_primary | R.profile["auxiliary"].contains(func.jsonb_build_array(V.slot_no))
            )
        stmt = stmt.where(options.exists())
    if p.channel and not p.angles:
        stmt = stmt.where(choose.exists())
    if p.completeness:
        count = (
            select(func.count(V.id))
            .where(V.workspace_id == s.ws, V.revision_id == R.id)
            .scalar_subquery()
        )
        stmt = stmt.where(count == 32 if p.completeness == "full" else count < 32)
    return stmt


async def list_page(s: Scope, p: MaterialFilter):
    stmt = filtered(s, p)
    total = await s.db.scalar(select(func.count()).select_from(stmt.subquery()))
    order = (R.created_at.desc(), M.id.desc()) if p.sort == "recent" else (M.kind, M.number, M.id)
    rows = await s.db.execute(stmt.order_by(*order).limit(p.page_size).offset(p.offset))
    return rows.all(), total or 0


async def facet_data(s: Scope, kind: str):
    data = (
        (
            await s.db.execute(
                select(R.profile["features"])
                .select_from(M)
                .join(R, (R.workspace_id == M.workspace_id) & (R.id == M.current_revision_id))
                .where(M.workspace_id == s.ws, M.kind == kind, M.archived_at.is_(None))
            )
        )
        .scalars()
        .all()
    )
    views = (
        await s.db.execute(
            select(V.angle, V.channel)
            .join(M, (M.workspace_id == V.workspace_id) & (M.current_revision_id == V.revision_id))
            .where(V.workspace_id == s.ws, M.kind == kind, M.archived_at.is_(None))
            .distinct()
            .order_by(V.angle, V.channel)
        )
    ).all()
    return data, views


async def by_number(s: Scope, kind: str, number: int):
    return await s.db.scalar(
        select(M)
        .where(M.workspace_id == s.ws, M.kind == kind, M.number == number, M.archived_at.is_(None))
        .with_for_update(read=True)
    )


async def view_page(s: Scope, p: MaterialFilter):
    stmt = filtered(s, p).subquery()
    # Page on view IDs. A material can have multiple channels at one camera angle.
    q = select(V.id, V.revision_id).where(
        V.workspace_id == s.ws, V.revision_id.in_(select(stmt.c.current_revision_id))
    )
    if p.angles:
        q = q.where(V.angle.in_(p.angles))
    if p.channel:
        q = q.where(V.channel == p.channel)
    n = await s.db.scalar(select(func.count()).select_from(q.subquery()))
    pairs = (
        await s.db.execute(q.order_by(V.revision_id, V.slot_no).offset(p.offset).limit(p.page_size))
    ).all()
    rows = (await s.db.execute(current(s).where(R.id.in_([r[1] for r in pairs])))).all()
    return rows, pairs, n or 0
