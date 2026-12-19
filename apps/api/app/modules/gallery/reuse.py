"""Derive a fresh draft from album items. No copied approval or cross-task portrait."""

from collections.abc import Sequence
from uuid import UUID

from app.core.errors import invalid
from app.core.runtime import Scope
from app.modules.assets import service as assets
from app.modules.creation import service as creation
from app.modules.creation.schemas import (
    Choice,
    Draft,
    Extra,
    Frame,
    Library,
    PhotoPlan,
    Portrait,
    Random,
    SetPlan,
    Side,
    TaskCreate,
    TaskUpdate,
)

from . import catalog, repo
from .schemas import Item, Link, Reuse


def chosen(link: Link) -> Library:
    return Library(
        mode="library", number=link.number, revision_id=link.revision_id, view_id=link.view_id
    )


def assigned(item: Item, kind: str) -> dict[Side, Library]:
    return {("A" if x.actor_slot == 1 else "B"): chosen(x) for x in item.bindings if x.kind == kind}


async def derive(s: Scope, items: Sequence[Item], full: bool, style: str) -> Draft:
    if len(items) > 12:
        invalid("请先选择不超过 12 张照片")
    if any(
        not link.current for item in items for link in item.bindings if link.kind != "template" or full
    ):
        invalid("素材已更新或归档，请核对所选照片")
    versions = await repo.versions(s, {i.version_id for i in items if i.version_id})
    originals = [Draft.model_validate(run.plan["draft"]) for _, run in versions.values()]
    two = any(x.actor_slot == 2 for item in items for x in item.bindings) or any(
        d.plan and d.plan.people == 2 for d in originals
    )
    portraits: dict[Side, Portrait] = {}
    for item in items:
        for side, value in assigned(item, "person").items():
            if side in portraits and portraits[side] != value:
                invalid("组内人像不同，请分开选择照片")
            portraits[side] = value
    clothes = [assigned(x, "wear") for x in items]
    common: dict[Side, Choice] = dict(clothes[0])
    frames = []
    for item, wear in zip(items, clothes, strict=True):
        changes: dict[Side, Choice] = {}
        for side in set(common) | set(wear):
            if common.get(side) != wear.get(side):
                changes[side] = wear.get(side) or Random(mode="random")
        f = Frame(source_item_id=item.id, poses=dict(assigned(item, "pose")), outfit_overrides=changes)
        if full and item.version_id:
            v, run = versions[item.version_id]
            prior = Draft.model_validate(run.plan["draft"]).plan
            if prior:
                g, i = v.parameters["coordinate"]
                old = prior.groups[g - 1].shots[i - 1]
                f.prompt_append = old.prompt_append
                if old.prompt_override and all(p.mode != "temporary" for p in prior.portraits.values()):
                    f.prompt_override = old.prompt_override
                    f.prompt_basis = old.prompt_basis
        elif full and item.caption:
            f.prompt_append = "\n" + item.caption
        frames.append(f)
    base = originals[0] if originals else None
    original = base.plan if full and base else None
    plan = PhotoPlan(
        version=1,
        people=2 if two else 1,
        instruction=original.instruction if original else "",
        portraits=portraits,
        template=original.template if original else None,
        references=original.references if original else [],
        groups=[SetPlan(shots=frames, outfits=common)],
    )
    return Draft(
        plan=plan, style=style if full else "", aspect_ratio=base.aspect_ratio if base else "3:4"
    )


async def reuse(s: Scope, ident: UUID, data: Reuse):
    s.actor.require_write()
    album = await catalog.get(s, ident)
    if data.item_ids:
        wanted = set(data.item_ids)
        items = [i for i in album.items if i.id in wanted]
        if len(items) != len(wanted):
            invalid("所选照片不在相册中")
    elif data.mode in ("style", "composition"):
        items = [x for x in album.items if x.id == album.cover_item_id]
    else:
        items = album.items
    if not items:
        invalid("请先选择照片")
    await assets.permanent(s, {x.asset_id for x in items})
    if data.mode in ("style", "composition"):
        target = await creation.get(s, data.task_id) if data.task_id else None
        draft = target.draft if target else Draft()
        if draft.material:
            invalid("请选择照片草稿")
        if not draft.plan:
            draft.plan = PhotoPlan(
                version=1, people=1, instruction="", groups=[SetPlan(shots=[Frame()])]
            )
        for x in items:
            extra = Extra(asset_id=x.asset_id, purpose=data.mode)
            if extra not in draft.plan.references:
                draft.plan.references.append(extra)
        if len(draft.plan.references) > 14:
            invalid("画面参考超过 14 张")
        if data.mode == "style":
            draft.style = album.style
        if target and data.revision:
            return await creation.update(
                s, target.task_id, data.revision, TaskUpdate(title=target.title, draft=draft)
            )
    else:
        draft = await derive(s, items, data.mode == "album", album.style)
    return await creation.create(s, TaskCreate(title=(album.title + " · 续作")[:120], draft=draft))


async def verify(s: Scope, plan: PhotoPlan) -> None:
    frames = [f for group in plan.groups for f in group.shots if f.source_item_id]
    if not frames:
        return
    rows = await repo.sources(s, {f.source_item_id for f in frames if f.source_item_id})
    links = {}
    if any(f.outfit_overrides for f in frames):
        for raw in await repo.links(s, list({i.album_id for i in rows})):
            link = catalog.link(raw)
            if link.kind == "wear":
                links[(raw[1], "A" if link.actor_slot == 1 else "B")] = chosen(link)
    ids = {i.id for i in rows}
    for f in frames:
        if f.source_item_id not in ids:
            invalid("无法使用原相册条目")
        for side, choice in f.outfit_overrides.items():
            expected = links.get((f.source_item_id, side))
            if (choice.mode == "random" and expected) or (
                choice.mode == "library" and choice != expected
            ):
                invalid("穿搭差异与原相册不符")
