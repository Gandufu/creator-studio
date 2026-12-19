"""Immutable material revisions. Short numbers never escape their workspace and kind."""

from collections.abc import Sequence
from typing import cast
from uuid import UUID

from app.core.db import new_id, utcnow
from app.core.errors import AppError, conflict, invalid, not_found
from app.core.runtime import Scope
from app.core.schemas import Page
from app.modules.assets import service as assets
from app.modules.auth import service as auth

from . import prompts, repo
from .models import ImageMaterial, MaterialRevision, MaterialView
from .schemas import (
    Channel,
    Crop,
    MaterialCreate,
    MaterialEdit,
    MaterialFacets,
    MaterialFilter,
    MaterialInfo,
    MaterialKind,
    MaterialUse,
    Profile,
    Revision,
    ViewDraft,
    ViewInfo,
)

lookup = repo.material
definitions = prompts.definitions
slot_prompt = prompts.prompt
prompt_revision = prompts.REVISION


async def _describe(
    s: Scope, rows: Sequence[tuple[ImageMaterial, MaterialRevision]]
) -> list[MaterialInfo]:
    if not rows:
        return []
    all_views = await repo.views(s, [r.id for _, r in rows])
    media = await assets.permanent(
        s, {v.asset_id for views in all_views.values() for v in views}, historical=True
    )
    result = []
    for item, row in rows:
        attrs = dict(row.profile)
        aux = attrs.pop("auxiliary", [])
        texts = attrs.pop("prompts", {})
        tags = attrs.pop("tags", item.tags)
        data = []
        for view in all_views[row.id]:
            asset, blob = media[view.asset_id]
            data.append(
                ViewInfo(
                    id=view.id,
                    slot=view.slot_no,
                    asset_id=asset.id,
                    label=view.label,
                    angle=view.angle,
                    channel=cast(Channel, view.channel),
                    crop=cast(Crop, tuple(view.crop)) if view.crop else None,
                    primary=view.is_primary,
                    cover=view.is_cover,
                    auxiliary=view.slot_no in aux,
                    prompt=texts.get(str(view.slot_no), ""),
                    origin=asset.origin,
                    parent_id=asset.parent_id,
                    width=blob.width,
                    height=blob.height,
                )
            )
        result.append(
            MaterialInfo(
                material_id=item.id,
                kind=cast(MaterialKind, item.kind),
                name=row.name_snapshot,
                number=item.number,
                revision=row.revision,
                revision_id=row.id,
                current=item.current_revision_id == row.id,
                created_at=row.created_at,
                tags=tags,
                profile=Profile.model_validate(attrs),
                views=data,
            )
        )
    return result


async def get(s: Scope, ident: UUID, revision_id: UUID | None = None) -> MaterialInfo:
    item = await repo.material(s, ident)
    rev = await repo.revision(s, item, revision_id)
    return (await _describe(s, [(item, rev)]))[0]


async def search(s: Scope, criteria: MaterialFilter) -> tuple[list[MaterialInfo], int]:
    rows, total = await repo.list_page(s, criteria)
    return await _describe(s, [(m, r) for m, r in rows]), total


async def facets(s: Scope, kind: str) -> MaterialFacets:
    data, views = await repo.facet_data(s, kind)
    counts: dict[str, dict[str, int]] = {}
    for choices in data:
        for key, labels in (choices or {}).items():
            group = counts.setdefault(key, {})
            for label in set(labels):
                group[label] = group.get(label, 0) + 1
    return MaterialFacets(
        counts=counts,
        total=len(data),
        angles=list(dict.fromkeys(v[0] for v in views if v[0])),
        channels=list(dict.fromkeys(v[1] for v in views)),
    )


async def history(s: Scope, ident: UUID, p: Page) -> tuple[list[Revision], int]:
    await lookup(s, ident)
    rows, total = await repo.history(s, ident, p)
    return [
        Revision(id=r.id, name=r.name_snapshot, revision=r.revision, created_at=r.created_at)
        for r in rows
    ], total


def validate(kind: str, data: MaterialEdit) -> tuple[int, int]:
    views = data.views
    slots = {v.slot for v in views}
    if data.profile.cameras and kind != "pose":
        invalid("只有动作可以保存骨骼参数")
    if kind == "person":
        if max(slots) > 32:
            invalid("角色卡只有 32 格")
        if data.profile.base_confirmed and not slots.issuperset(prompts.BASIS):
            invalid("请先补齐 01、06、07 和 08 格")
    elif data.profile.base_confirmed or any(v.auxiliary for v in views):
        invalid("辅助角度和四格确认只适用于人像")
    if kind != "pose" and any(v.channel != "photo" for v in views):
        invalid("所选通道只适用于动作")
    fallback = views[0].slot
    if kind == "person":
        fallback = next(i for i in prompts.IMPORT_ORDER if i in slots)
    elif kind == "pose":
        fallback = next((x.slot for x in views if x.channel == "mannequin"), fallback)
    elif kind == "wear":
        fallback = next((x.slot for x in views if x.angle == "正面"), fallback)
    primary = next((x.slot for x in views if x.primary), fallback)
    if next(x for x in views if x.slot == primary).auxiliary:
        invalid("请指定主肖像")
    cover = next((x.slot for x in views if x.cover), primary)
    return primary, cover


async def _write(s: Scope, item: ImageMaterial, data: MaterialEdit, number: int) -> MaterialInfo:
    primary, cover = validate(item.kind, data)
    if data.profile.candidates and (
        item.kind != "person"
        or any(k not in {str(i) for i in range(1, 33)} for k in data.profile.candidates)
    ):
        invalid("候选格位无效")
    media = await assets.permanent(
        s, {v.asset_id for v in data.views} | set(data.profile.candidates.values())
    )
    for v in data.views:
        _, blob = media[v.asset_id]
        if v.crop and (v.crop[2] * blob.width < 1 or v.crop[3] * blob.height < 1):
            invalid("取景范围过小", slot=v.slot)
    if data.profile.source_album_id:
        from app.modules.gallery import service as gallery

        if item.kind != "template":
            invalid("仅模板可关联风格组")
        await gallery.check_template(s, data.profile.source_album_id, [v.asset_id for v in data.views])
    item.name = data.name.strip()
    item.tags = list(dict.fromkeys(data.tags))
    profile = data.profile.model_dump(mode="json", by_alias=True, exclude_none=True)
    profile.update(
        tags=item.tags,
        auxiliary=[v.slot for v in data.views if v.auxiliary],
        prompts={str(v.slot): v.prompt for v in data.views if v.prompt},
    )
    rev = MaterialRevision(
        id=new_id(),
        workspace_id=s.ws,
        material_id=item.id,
        kind=item.kind,
        revision=number,
        name_snapshot=item.name,
        profile=profile,
        created_by=s.user,
    )
    item.current_revision_id = rev.id
    s.db.add(item)
    await s.db.flush()
    s.db.add(rev)
    await s.db.flush()
    for view in data.views:
        title = prompts.default_label(item.kind, view.slot)
        angle = view.angle or (
            {
                "脸部正面": "正脸",
                "脸部侧面": "侧脸",
                "脸部 45°": "斜侧",
                "俯视": "俯视",
                "仰视": "仰视",
            }.get(title, "")
            if item.kind == "person"
            else title
        )
        s.db.add(
            MaterialView(
                id=new_id(),
                workspace_id=s.ws,
                revision_id=rev.id,
                kind=item.kind,
                slot_no=view.slot,
                asset_id=view.asset_id,
                label=title if item.kind == "person" else view.label.strip() or title,
                angle=angle,
                channel=view.channel,
                crop=list(view.crop) if view.crop else None,
                is_primary=view.slot == primary,
                is_cover=view.slot == cover,
            )
        )
    auth.audit(s, "material.saved", "material", item.id, revision=number, kind=item.kind)
    await s.db.flush()
    return (await _describe(s, [(item, rev)]))[0]


async def create(s: Scope, data: MaterialCreate) -> MaterialInfo:
    s.actor.require_write()
    n = await assets.allocate(s, data.kind)
    item = ImageMaterial(id=new_id(), workspace_id=s.ws, kind=data.kind, number=n, created_by=s.user)
    return await _write(s, item, data, 1)


async def revise(s: Scope, ident: UUID, prior: int | UUID, data: MaterialEdit) -> MaterialInfo:
    s.actor.require_write()
    item = await repo.material(s, ident, lock=True)
    revision = await repo.revision(s, item)
    if prior not in (revision.revision, revision.id):
        conflict(revision=revision.revision)
    return await _write(s, item, data, revision.revision + 1)


async def archive(s: Scope, ident: UUID, prior: int | UUID) -> None:
    s.actor.require_write()
    item = await repo.material(s, ident, lock=True)
    revision = await repo.revision(s, item)
    if prior not in (revision.revision, revision.id):
        conflict(revision=revision.revision)
    item.archived_at = utcnow()
    auth.audit(s, "material.archived", "material", item.id)


async def resolve(
    s: Scope, kind: str, number: int, revision_id: UUID | None, view_id: UUID | None
) -> MaterialUse:
    item = await repo.by_number(s, kind, number)
    if not item:
        raise AppError("MATERIAL_UNAVAILABLE", "找不到可用的素材编号", 422, kind=kind, number=number)
    r = await repo.revision(s, item, revision_id)
    info = (await _describe(s, [(item, r)]))[0]
    view = next((v for v in info.views if (v.id == view_id if view_id else v.primary)), None)
    if not view:
        not_found()
    await assets.permanent(s, {view.asset_id})
    return MaterialUse(
        material_id=item.id,
        revision_id=r.id,
        number=number,
        kind=info.kind,
        name=info.name,
        selected=view,
        profile=info.profile,
    )


async def from_ids(s: Scope, kind, name: str, ids: list[UUID]) -> MaterialInfo:
    if kind == "person" and len(ids) > 32:
        invalid("角色卡只有 32 格")
    order = prompts.IMPORT_ORDER if kind == "person" and len(ids) != 32 else range(1, len(ids) + 1)
    views = [
        ViewDraft(slot=n, asset_id=ident, channel="mannequin" if kind == "pose" else "photo")
        for n, ident in zip(order, ids, strict=False)
    ]
    return await create(s, MaterialCreate(kind=kind, name=name, views=views))


async def view_page(s: Scope, p: MaterialFilter):
    from .schemas import FocusView

    rows, pairs, total = await repo.view_page(s, p)
    data = {v.revision_id: v for v in await _describe(s, [(m, r) for m, r in rows])}
    return [FocusView(material=data[rev], view_id=ident) for ident, rev in pairs], total


async def group_people(s: Scope, members: dict[UUID, int], name: str) -> None:
    s.actor.require_write()
    for ident, version in sorted(members.items()):
        item = await get(s, ident)
        if item.kind != "person":
            invalid("只能将人像加入人物分组")
        groups = item.profile.features.setdefault("group", [])
        if name in groups:
            continue
        if len(groups) >= 36:
            invalid("角色所属分组过多")
        groups.append(name)
        await revise(
            s,
            ident,
            version,
            MaterialEdit(name=item.name, tags=item.tags, views=list(item.views), profile=item.profile),
        )
