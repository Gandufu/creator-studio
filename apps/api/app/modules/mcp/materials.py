from typing import Any
from uuid import UUID

from app.core.errors import conflict
from app.core.runtime import Scope
from app.modules.assets import service as assets
from app.modules.materials import service
from app.modules.materials.schemas import MaterialEdit, MaterialFilter, ViewDraft


async def search(s: Scope, args: dict[str, Any]) -> dict:
    criteria = MaterialFilter.model_validate({k: v for k, v in args.items() if k != "collection"})
    items, total = await service.search(s, criteria)
    return {
        "items": [item.model_dump(mode="json", by_alias=True, exclude_none=True) for item in items],
        "total": total,
        "page": criteria.page,
        "pageSize": criteria.page_size,
    }


async def save(s: Scope, args: dict[str, Any]) -> dict:
    action = args["action"]
    if action == "create":
        saved = await service.from_ids(
            s, args["kind"], args["name"], [UUID(x) for x in args["assetIds"]]
        )
    elif action == "promote":
        portrait = await assets.promote_person(s, UUID(args["assetId"]), UUID(args["taskId"]))
        saved = await service.from_ids(s, "person", args["name"], [portrait.id])
    else:
        ident = UUID(args["materialId"])
        prior = UUID(args["revisionId"])
        if action == "archive":
            await service.archive(s, ident, prior)
            return {"materialId": str(ident), "archived": True}
        item = await service.get(s, ident)
        if item.revision_id != prior:
            conflict()
        current = {v.slot: v for v in item.views}
        views = []
        # A new primary or cover replaces the old flag even if the other view is unchanged.
        primary = any(v.get("primary") for v in args["views"])
        cover = any(v.get("cover") for v in args["views"])
        for raw in args["views"]:
            old = current.get(raw["slot"])
            inherited = {}
            if old:
                inherited = {
                    "angle": old.angle,
                    "primary": old.primary and not primary,
                    "cover": old.cover and not cover,
                    "channel": old.channel,
                    "auxiliary": old.auxiliary and not raw.get("primary", False),
                }
                if old.asset_id == UUID(raw["assetId"]):
                    inherited.update(crop=old.crop, prompt=old.prompt)
            views.append(ViewDraft.model_validate({**inherited, **raw}))
        if item.kind == "person" and item.profile.base_confirmed:

            def identity(photos: list[ViewDraft]) -> set[tuple]:
                return {
                    (v.slot, v.asset_id, v.crop, v.primary, v.auxiliary)
                    for v in photos
                    if v.slot in (1, 6, 7, 8) or v.primary or v.auxiliary
                }

            item.profile.base_confirmed = identity([*item.views]) == identity(views)
        data = MaterialEdit(
            name=args.get("name", item.name),
            tags=args.get("tags", item.tags),
            profile=item.profile,
            views=views,
        )
        saved = await service.revise(s, ident, prior, data)
    return saved.model_dump(mode="json", by_alias=True, exclude_none=True)
