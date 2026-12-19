"""Paginated album, contact sheet and style views over the same originals."""

from collections import Counter, defaultdict
from collections.abc import Sequence
from typing import cast
from uuid import UUID

from app.core.runtime import Scope
from app.modules.assets import service as assets
from app.modules.drive import service as drive

from . import repo
from .models import GalleryAlbum
from .schemas import AlbumCard, AlbumDetail, AlbumFilter, AlbumSource, Facets, Item, Link


def link(row) -> Link:
    _, _, slot, r, m, v = row
    return Link(
        actor_slot=slot,
        kind=r.kind,
        name=r.name_snapshot,
        number=m.number,
        revision_id=r.id,
        material_id=m.id,
        view_id=v.id,
        asset_id=v.asset_id,
        crop=v.crop,
        current=not m.archived_at and r.id == m.current_revision_id,
    )


async def collect(s: Scope, ids: Sequence[UUID], *, full: bool = False) -> dict[UUID, list[Item]]:
    rows = await repo.items(s, ids)
    asset_ids = {r.asset_id for r in rows}
    images = await assets.permanent(s, asset_ids, historical=True)
    transfers = await drive.transfers(s, asset_ids)
    links: dict[UUID, list[Link]] = defaultdict(list)
    for row in await repo.links(s, ids):
        links[row[1]].append(link(row))
    versions = await repo.versions(s, {r.version_id for r in rows if r.version_id}) if full else {}
    grouped: dict[UUID, list[Item]] = defaultdict(list)
    for item in rows:
        asset, blob = images[item.asset_id]
        v = versions[item.version_id][0] if item.version_id and full else None
        remote = transfers.get(asset.id)
        grouped[item.album_id].append(
            Item(
                id=item.id,
                position=item.position,
                asset_id=asset.id,
                album_id=item.album_id,
                caption=item.caption,
                version_id=item.version_id,
                shot_id=v.shot_id if v else None,
                bindings=links[item.id],
                width=blob.width,
                height=blob.height,
                rights=asset.rights,
                sha256=blob.sha256,
                drive_state=remote.state if remote else None,
                prompt=v.final_prompt if v else None,
                source_url=asset.source_url if full else None,
                attribution=asset.attribution if full else None,
            )
        )
    return grouped


def card(
    album: GalleryAlbum,
    items: list[Item],
    *,
    single: UUID | None = None,
    styles: int | None = None,
    full: bool = False,
) -> AlbumCard:
    shown = (
        items
        if full
        else [i for i in items if i.id == single]
        if single
        else sorted(items, key=lambda x: x.id != album.cover_item_id)[:8]
    )

    def tags(kind: str) -> list[Link]:
        return list(
            {
                b.material_id: b
                for i in (shown if single else items)
                for b in i.bindings
                if b.kind == kind
            }.values()
        )

    return AlbumCard(
        id=album.id,
        source=cast(AlbumSource, album.source),
        number=album.album_no,
        title=album.title,
        style=album.style,
        subject=album.subject,
        tags=album.tags,
        source_url=album.source_url,
        revision=album.revision,
        cover_item_id=album.cover_item_id,
        source_group_id=album.source_group_id,
        created_at=album.created_at,
        people=tags("person"),
        outfits=tags("wear"),
        items=shown,
        total=len(items),
        style_count=styles,
    )


async def page(s: Scope, filters: AlbumFilter):
    feed, total = await repo.feed(s, filters)
    if not feed:
        return [], total
    items = await collect(s, list({a.id for a, _, _ in feed}))
    return [card(a, items[a.id], single=i, styles=n) for a, i, n in feed], total


async def get(s: Scope, ident: UUID) -> AlbumDetail:
    a = await repo.album(s, ident)
    items = (await collect(s, [ident], full=True))[ident]
    return AlbumDetail(
        **card(a, items, full=True).model_dump(),
        original_text=a.original_text,
        manifest_state=await drive.manifest_state(s, ident, a.revision),
    )


async def facets(s: Scope) -> Facets:
    rows = await repo.facets(s)
    people = [link(row) for row in await repo.people(s)]
    return Facets(
        people=sorted(people, key=lambda x: x.number),
        subjects=dict(Counter(row.subject for row in rows if row.subject)),
        styles=dict(Counter(row.style for row in rows)),
        albums=sum(1 for r in rows if r.n > 1 or r.source == "generated"),
        images=sum(r.n for r in rows),
    )
