from typing import Any
from uuid import UUID

from app.core.runtime import Scope
from app.modules.gallery import service as gallery
from app.modules.gallery.schemas import AlbumFilter, ImportAlbum, Reuse, Template
from app.modules.review import service as review
from app.modules.review.schemas import MetricFilter, Note, RecordFilter, ReturnEdit

from .models import McpCall


async def search(s: Scope, args: dict[str, Any]) -> dict:
    from .dispatch import dump

    collection = args["collection"]
    params = {k: v for k, v in args.items() if k != "collection"}
    if collection == "metrics":
        # A missing denominator is different from a zero pass rate or zero cost.
        metrics = await review.metrics(s, MetricFilter.model_validate(params))
        return metrics.model_dump(mode="json", by_alias=True)
    if collection == "albums":
        criteria = AlbumFilter.model_validate(params)
        if criteria.id:
            return {
                "items": [dump(await gallery.get(s, criteria.id))],
                "page": 1,
                "pageSize": 1,
                "total": 1,
            }
        rows, total = await gallery.page(s, criteria)
    else:
        criteria = RecordFilter.model_validate(params)
        rows, total = await review.search(s, collection, criteria)
    return {
        "page": criteria.page,
        "pageSize": criteria.page_size,
        "total": total,
        "items": [dump(x) for x in rows],
    }


async def feedback(s: Scope, call: McpCall, args: dict[str, Any]) -> dict:
    from .dispatch import dump

    if args["action"] == "get":
        result = await review.detail(s, UUID(args["groupId"]))
        return dump(result)
    if args["action"] == "comment":
        return dump(await review.comment(s, UUID(args["versionId"]), Note(body=args["body"])))
    data = ReturnEdit.model_validate({k: args[k] for k in ("assetId", "basedOn") if k in args})
    return dump(await review.upload(s, UUID(args["shotId"]), args["revision"], data, str(call.id)))


async def album_action(s: Scope, args: dict[str, Any]) -> dict:
    from .dispatch import dump

    action = args["action"]
    params = {k: v for k, v in args.items() if k not in ("action", "idempotencyRef", "albumId")}
    if action == "import":
        return dump(await gallery.ingest(s, ImportAlbum.model_validate(params)))
    if action == "template":
        return dump(await gallery.template(s, UUID(args["albumId"]), Template.model_validate(params)))
    if action == "outfit":
        item = await gallery.lookup_item(s, UUID(args["itemId"]))
        return dump(await gallery.reuse(s, item.album_id, Reuse(mode="outfit", item_ids=[item.id])))
    return dump(await gallery.reuse(s, UUID(args["albumId"]), Reuse.model_validate(params)))
