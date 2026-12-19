from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import Text, cast, delete, func, or_, select, text, union_all

from app.core.errors import not_found
from app.core.runtime import Scope
from app.modules.creation.models import ImageRun, ImageShot, ShotVersion, VersionBinding
from app.modules.materials.models import ImageMaterial, MaterialRevision, MaterialView

from .models import GalleryAlbum as A
from .models import GalleryItem as I
from .models import ImportedBinding as B
from .schemas import AlbumFilter


def delivery_scope(s: Scope, groups):
    return select(A.id).where(A.workspace_id == s.ws, A.source_group_id.in_(groups))


async def album(s: Scope, ident: UUID, *, lock: bool = False):
    row = await s.db.get(A, (s.ws, ident), with_for_update=lock, populate_existing=lock)
    if not row or row.archived_at:
        not_found()
    return row


async def items(s: Scope, album_ids: Sequence[UUID]):
    return (
        await s.db.scalars(
            select(I)
            .where(I.workspace_id == s.ws, I.album_id.in_(album_ids))
            .order_by(I.album_id, I.position)
        )
    ).all()


async def versions(s: Scope, ids: set[UUID]):
    if not ids:
        return {}
    v, r = ShotVersion, ImageRun
    rows = await s.db.execute(
        select(v, r)
        .join(r, (r.workspace_id == v.workspace_id) & (r.id == v.run_id))
        .where(v.workspace_id == s.ws, v.id.in_(ids))
    )
    return {row.id: (row, run) for row, run in rows}


async def selected(s: Scope, group_id: UUID):
    v, x = ShotVersion, ImageShot
    result = await s.db.scalars(
        select(v)
        .join(x, (x.workspace_id == v.workspace_id) & (v.id == x.selected_id))
        .where(x.workspace_id == s.ws, x.group_id == group_id, x.target_id == x.selected_id)
        .order_by(x.shot_no)
    )
    return result.all()


async def original_bindings(s: Scope, versions: set[UUID]):
    v = VersionBinding
    if not versions:
        return []
    return (
        await s.db.scalars(
            select(v)
            .where(v.workspace_id == s.ws, v.version_id.in_(versions))
            .order_by(v.actor_slot, v.kind)
        )
    ).all()


def references(s: Scope):
    v = VersionBinding
    generated = (
        select(
            I.album_id,
            I.id.label("item_id"),
            v.actor_slot,
            v.kind,
            v.revision_id,
            v.snapshot["viewId"].astext.label("view"),
        )
        .join(v, (I.workspace_id == v.workspace_id) & (I.version_id == v.version_id))
        .where(I.workspace_id == s.ws, v.mode == "library")
    )
    imported = (
        select(I.album_id, I.id, B.actor_slot, B.kind, B.revision_id, cast(B.view_id, Text))
        .join(B, (B.workspace_id == I.workspace_id) & (B.item_id == I.id))
        .where(I.workspace_id == s.ws)
    )
    return union_all(generated, imported).subquery()


def binding_query(s: Scope):
    refs = references(s)
    r, m, v = MaterialRevision, ImageMaterial, MaterialView
    return (
        select(refs.c.album_id, refs.c.item_id, refs.c.actor_slot, r, m, v)
        .select_from(refs)
        .join(r, (r.workspace_id == s.ws) & (r.id == refs.c.revision_id))
        .join(m, (m.workspace_id == s.ws) & (m.id == r.material_id))
        .join(
            v,
            (v.workspace_id == s.ws)
            & (v.revision_id == r.id)
            & ((cast(v.id, Text) == refs.c.view) | ((refs.c.view.is_(None)) & v.is_primary)),
        )
        .order_by(refs.c.actor_slot, r.kind)
    )


async def links(s: Scope, albums: Sequence[UUID]):
    q = binding_query(s)
    return (await s.db.execute(q.where(q.selected_columns.album_id.in_(albums)))).all()


async def people(s: Scope):
    q = binding_query(s)
    q = q.join(A, (A.workspace_id == s.ws) & (A.id == q.selected_columns.album_id)).where(
        A.archived_at.is_(None), MaterialRevision.kind == "person"
    )
    return (
        await s.db.execute(
            q.order_by(None)
            .distinct(ImageMaterial.id)
            .order_by(ImageMaterial.id, MaterialRevision.revision.desc())
        )
    ).all()


def eligible(s: Scope, f: AlbumFilter):
    q = select(A.id).where(A.workspace_id == s.ws, A.archived_at.is_(None))
    if f.id:
        q = q.where(A.id == f.id)
    if f.source:
        q = q.where(A.source == f.source)
    if f.subject:
        q = q.where(A.subject == f.subject)
    if f.style is not None:
        q = q.where(A.style == f.style)
    if f.number:
        q = q.where(A.album_no == f.number)
    if f.channel:
        x = A.source_url.op("~*")(r"^https://(www\.)?(x\.com|twitter\.com)/")
        source = {"x": x, "local": A.source_url.is_(None), "other": A.source_url.is_not(None) & ~x}
        q = q.where(A.source == "import", source[f.channel])
    if f.person:
        refs = references(s)
        q = q.where(
            A.id.in_(
                select(refs.c.album_id)
                .join(
                    MaterialRevision,
                    (MaterialRevision.workspace_id == s.ws)
                    & (MaterialRevision.id == refs.c.revision_id),
                )
                .where(refs.c.kind == "person", MaterialRevision.material_id == f.person)
            )
        )
    word = f.q.strip()
    if word:
        refs = references(s)
        search = [
            col.icontains(word, autoescape=True)
            for col in (A.title, A.subject, A.style, A.original_text, func.array_to_string(A.tags, " "))
        ]
        search.append(
            A.id.in_(
                select(I.album_id).where(
                    I.workspace_id == s.ws, I.caption.icontains(word, autoescape=True)
                )
            )
        )
        search.append(
            A.id.in_(
                select(refs.c.album_id)
                .join(
                    MaterialRevision,
                    (MaterialRevision.workspace_id == s.ws)
                    & (MaterialRevision.id == refs.c.revision_id),
                )
                .where(MaterialRevision.name_snapshot.icontains(word, autoescape=True))
            )
        )
        if word.removeprefix("#").isdecimal() and len(word) <= 18:
            search.append(A.album_no == int(word.removeprefix("#")))
        q = q.where(or_(*search))
    return q


def totals(s: Scope):
    return (
        select(I.album_id, func.count(I.id).label("n"))
        .where(I.workspace_id == s.ws)
        .group_by(I.album_id)
        .subquery()
    )


async def feed(s: Scope, f: AlbumFilter):
    counts = totals(s)
    base = (
        select(A.id, A.created_at, A.style)
        .join(counts, counts.c.album_id == A.id)
        .where(A.workspace_id == s.ws, A.id.in_(eligible(s, f)))
    )
    if f.view == "albums":
        base = base.where((A.source == "generated") | (counts.c.n > 1))
    if f.view == "images":
        base = base.add_columns(I.id.label("item_id"), I.position).join(
            I, (I.album_id == A.id) & (I.workspace_id == s.ws)
        )
    if f.view == "styles":
        base = (
            base.add_columns(func.count().over(partition_by=A.style).label("styles"))
            .distinct(A.style)
            .order_by(A.style, A.created_at.desc(), A.id.desc())
        )
    entries = base.subquery()
    count = await s.db.scalar(select(func.count()).select_from(entries)) or 0
    q = select(entries).order_by(entries.c.created_at.desc(), entries.c.id.desc())
    if f.view == "images":
        q = q.order_by(entries.c.position)
    rows = (await s.db.execute(q.offset(f.offset).limit(f.page_size))).all()
    albums = {
        r.id: r
        for r in await s.db.scalars(
            select(A).where(A.workspace_id == s.ws, A.id.in_({row.id for row in rows}))
        )
    }
    return [
        (albums[row.id], getattr(row, "item_id", None), getattr(row, "styles", None)) for row in rows
    ], count


async def facets(s: Scope):
    counts = totals(s)
    return (
        await s.db.execute(
            select(A.style, A.subject, counts.c.n, A.source)
            .join(counts, A.id == counts.c.album_id)
            .where(A.workspace_id == s.ws, A.archived_at.is_(None))
        )
    ).all()


async def drop_portraits(s: Scope, ids: list[UUID]):
    await s.db.execute(delete(B).where(B.workspace_id == s.ws, B.item_id.in_(ids), B.kind == "person"))


async def reorder(s: Scope):
    await s.db.execute(text("SET CONSTRAINTS gallery_items_workspace_id_album_id_position_key DEFERRED"))


async def sources(s: Scope, ids: set[UUID]):
    return (
        await s.db.scalars(
            select(I)
            .join(A, (I.album_id == A.id) & (I.workspace_id == A.workspace_id))
            .where(I.workspace_id == s.ws, I.id.in_(ids), A.archived_at.is_(None))
        )
    ).all()
