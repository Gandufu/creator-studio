"""The gallery holds imported originals or immutable approved versions, never drafts."""

from collections.abc import Sequence
from uuid import UUID

from app.core.crypto import fingerprint
from app.core.db import new_id
from app.core.errors import conflict, invalid, not_found
from app.core.runtime import Scope
from app.modules.assets import service as assets
from app.modules.auth import service as auth
from app.modules.creation.models import ImageGroup, ImageTask
from app.modules.materials import service as materials
from app.modules.materials.schemas import MaterialCreate, Profile, ViewDraft

from . import catalog, repo
from .models import GalleryAlbum, GalleryItem, ImportedBinding
from .schemas import AlbumEdit, ImportAlbum, Tags, Template

delivery_scope = repo.delivery_scope
get = catalog.get
page = catalog.page
facets = catalog.facets


async def lookup_item(s: Scope, ident: UUID) -> GalleryItem:
    item = await s.db.get(GalleryItem, (s.ws, ident))
    if not item:
        not_found()
    await repo.album(s, item.album_id)
    return item


async def check_template(s: Scope, album_id: UUID, images: list[UUID]) -> None:
    await repo.album(s, album_id)
    if not set(images).issubset({i.asset_id for i in await repo.items(s, [album_id])}):
        not_found()


async def number(s: Scope, album: GalleryAlbum, people: set[str]) -> None:
    key = "album:" + fingerprint([sorted(people), album.style.strip().casefold()])
    if key != album.album_scope:
        album.album_scope = key
        album.album_no = await assets.allocate(s, key)


async def approve(s: Scope, g: ImageGroup, t: ImageTask, style: str | None, subject: str | None) -> UUID:
    s.actor.require_web()
    s.actor.require_write()
    if g.review_state != "approved":
        conflict()
    versions = await repo.selected(s, g.id)
    if len(versions) != t.shots_per_group:
        invalid("照片未齐")
    pairs = await assets.permanent(s, {v.output_asset_id for v in versions if v.output_asset_id})
    for v in versions:
        if (
            v.state != "succeeded"
            or not v.output_asset_id
            or v.origin not in {"generation", "upload"}
            or pairs[v.output_asset_id][0].origin != v.origin
        ):
            invalid("含不可用的成片")
    links = await repo.original_bindings(s, {v.id for v in versions})
    people = {str(b.snapshot["materialId"]) for b in links if b.kind == "person" and b.mode == "library"}
    if not people:
        people.add(f"task:{t.id}")
    plan = await repo.versions(s, {versions[0].id})
    seed = plan[versions[0].id][1].plan["draft"]
    group_style = style if style is not None else seed.get("style", "")
    if not group_style:
        group_style = next((b.snapshot["name"] for b in links if b.kind == "template"), "")
    album = GalleryAlbum(
        id=new_id(),
        workspace_id=s.ws,
        source="generated",
        source_group_id=g.id,
        title=g.title,
        style=group_style.strip(),
        subject=subject,
        cover_item_id=new_id(),
        created_by=s.user,
    )
    await number(s, album, people)
    s.db.add(album)
    await s.db.flush()
    s.db.add_all(
        [
            GalleryItem(
                id=album.cover_item_id if n == 1 else new_id(),
                workspace_id=s.ws,
                album_id=album.id,
                source="generated",
                source_group_id=g.id,
                version_id=v.id,
                asset_id=v.output_asset_id,
                position=n,
            )
            for n, v in enumerate(versions, 1)
        ]
    )
    await s.db.flush()
    return album.id


async def labels(s: Scope, rows: Sequence[GalleryItem], entries: list[Tags]):
    cache = {}
    people = set()
    tags = []
    for item, entry in zip(rows, entries, strict=True):
        for kind, choices in (
            ("person", entry.portraits),
            ("wear", entry.outfits),
            ("pose", entry.poses),
        ):
            for side, choice in choices.items():
                key = (kind, choice.number, choice.revision_id, choice.view_id)
                if key not in cache:
                    cache[key] = await materials.resolve(s, *key)
                found = cache[key]
                if kind == "person":
                    people.add(str(found.material_id))
                tags.append(
                    ImportedBinding(
                        workspace_id=s.ws,
                        item_id=item.id,
                        actor_slot=1 if side == "A" else 2,
                        kind=kind,
                        revision_id=found.revision_id,
                        view_id=found.selected.id,
                    )
                )
    return people, tags


async def ingest(s: Scope, data: ImportAlbum):
    s.actor.require_write()
    media = await assets.permanent(s, set(data.asset_ids))
    if any(a.origin != "import" or a.purpose != "external" for a, _ in media.values()):
        invalid("请使用外部导入的照片")
    if await assets.contains_proof(s, {m.blob_id for m, _ in media.values()}):
        invalid("测试样片不可入库")
    album = GalleryAlbum(
        id=new_id(),
        workspace_id=s.ws,
        source="import",
        title=data.title.strip(),
        style=data.style.strip(),
        tags=list(dict.fromkeys(data.tags)),
        subject=data.subject,
        cover_item_id=new_id(),
        source_url=str(data.source_url) if data.source_url else None,
        original_text=data.original_text,
        created_by=s.user,
    )
    entries = data.entries or [Tags() for _ in data.asset_ids]
    items = [
        GalleryItem(
            id=album.cover_item_id if idx == 1 else new_id(),
            workspace_id=s.ws,
            album_id=album.id,
            source="import",
            asset_id=asset_id,
            position=idx,
            caption=entry.caption,
        )
        for idx, (entry, asset_id) in enumerate(zip(entries, data.asset_ids, strict=True), 1)
    ]
    actors, links = await labels(s, items, entries)
    await number(s, album, actors)
    s.db.add(album)
    await s.db.flush()
    s.db.add_all(items)
    await s.db.flush()
    s.db.add_all(links)
    await s.db.flush()
    auth.audit(s, "gallery.imported", "album", album.id, count=len(items))
    return await get(s, album.id)


async def edit(s: Scope, ident: UUID, revision: int, data: AlbumEdit):
    s.actor.require_write()
    album = await repo.album(s, ident, lock=True)
    if album.revision != revision:
        conflict(revision=album.revision)
    rows = await repo.items(s, [ident])
    indexed = {row.id: row for row in rows}
    if data.cover_item_id:
        if data.cover_item_id not in indexed:
            invalid("封面须为组内照片")
        album.cover_item_id = data.cover_item_id
    if data.order:
        if set(data.order) != set(indexed) or len(data.order) != len(rows):
            invalid("照片列表不完整")
        await repo.reorder(s)
        for pos, item in enumerate(data.order, 1):
            indexed[item].position = pos
    if data.title is not None:
        album.title = data.title.strip()
    if data.subject is not None:
        album.subject = data.subject.strip()
    if data.style is not None:
        album.style = data.style.strip()
    if data.portraits is not None:
        if album.source != "import":
            invalid("创作成品的人物取自通过时的版本")
        _, links = await labels(s, rows, [Tags(portraits=data.portraits) for _ in rows])
        await repo.drop_portraits(s, list(indexed))
        s.db.add_all(links)
        await s.db.flush()
    if data.portraits is not None or data.style is not None:
        actors = {str(row[4].id) for row in await repo.links(s, [ident]) if row[3].kind == "person"}
        if not actors and album.source == "generated":
            one = next((r.version_id for r in rows if r.version_id), None)
            if one:
                actors.add(f"task:{(await repo.versions(s, {one}))[one][0].task_id}")
        await number(s, album, actors)
    album.revision += 1
    await s.db.flush()
    auth.audit(s, "gallery.updated", "album", album.id, revision=album.revision)
    return await get(s, ident)


async def template(s: Scope, ident: UUID, data: Template):
    album = await get(s, ident)
    views = [
        ViewDraft(asset_id=x.asset_id, slot=n, primary=x.id == album.cover_item_id)
        for n, x in enumerate(album.items, 1)
    ]
    return await materials.create(
        s,
        MaterialCreate(
            kind="template",
            name=data.name,
            profile=Profile(source_album_id=ident),
            views=views,
            tags=album.tags,
        ),
    )


async def reuse(s: Scope, ident: UUID, data):
    from .reuse import reuse as derive

    return await derive(s, ident, data)


async def verify(s: Scope, plan):
    from .reuse import verify as check

    await check(s, plan)
