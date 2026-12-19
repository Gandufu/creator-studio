from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from app.core.db import new_id
from app.core.errors import not_found
from app.core.runtime import Scope
from app.storage.cas import ImageInfo

from .models import ImageAsset, ImageBlob, ImageCounter


async def allocate(s: Scope, kind: str) -> int:
    stmt = insert(ImageCounter).values(workspace_id=s.ws, scope=kind, last_no=1)
    stmt = stmt.on_conflict_do_update(
        index_elements=["workspace_id", "scope"], set_={"last_no": ImageCounter.last_no + 1}
    )
    return (await s.db.execute(stmt.returning(ImageCounter.last_no))).scalar_one()


async def blob(s: Scope, info: ImageInfo) -> ImageBlob:
    stmt = insert(ImageBlob).values(
        workspace_id=s.ws,
        id=new_id(),
        sha256=info.sha256,
        byte_size=info.size,
        mime_type=info.mime,
        width=info.width,
        height=info.height,
        object_key=info.key,
    )
    item = await s.db.scalar(stmt.on_conflict_do_nothing().returning(ImageBlob))
    if item:
        return item
    return (
        await s.db.execute(
            select(ImageBlob).where(ImageBlob.workspace_id == s.ws, ImageBlob.sha256 == info.sha256)
        )
    ).scalar_one()


async def pair(s: Scope, ident: UUID) -> tuple[ImageAsset, ImageBlob]:
    row = (
        await s.db.execute(
            select(ImageAsset, ImageBlob)
            .join(
                ImageBlob,
                (ImageAsset.workspace_id == ImageBlob.workspace_id)
                & (ImageAsset.blob_id == ImageBlob.id),
            )
            .where(ImageAsset.workspace_id == s.ws, ImageAsset.id == ident)
        )
    ).one_or_none()
    if row is None:
        not_found()
    return row[0], row[1]


async def receipt(s: Scope, ident: UUID) -> ImageAsset:
    item = await s.db.scalar(
        select(ImageAsset)
        .where(
            ImageAsset.workspace_id == s.ws,
            ImageAsset.receipt_id == ident,
            ImageAsset.created_by == s.user,
        )
        .with_for_update()
    )
    if not item:
        not_found()
    return item


def sync_candidates(s: Scope, mapped):
    return (
        select(ImageAsset, ImageBlob)
        .join(
            ImageBlob,
            (ImageBlob.id == ImageAsset.blob_id) & (ImageBlob.workspace_id == ImageAsset.workspace_id),
        )
        .where(
            ImageAsset.workspace_id == s.ws,
            ImageAsset.archived_at.is_(None),
            ImageAsset.cloud_policy == "drive",
            ImageAsset.receipt_id.is_(None) | ImageAsset.claimed_at.is_not(None),
            ImageAsset.id.not_in(mapped),
        )
    )


def by_name(s: Scope, q: str):
    return select(ImageAsset.id).where(
        ImageAsset.workspace_id == s.ws, ImageAsset.display_name.icontains(q, autoescape=True)
    )


async def names(s: Scope, ids: list[UUID]) -> dict[UUID, str]:
    if not ids:
        return {}
    rows = await s.db.execute(
        select(ImageAsset.id, ImageAsset.display_name).where(
            ImageAsset.workspace_id == s.ws, ImageAsset.id.in_(ids)
        )
    )
    return {r.id: r.display_name for r in rows}


async def pairs(s: Scope, ids: set[UUID]):
    rows = await s.db.execute(
        select(ImageAsset, ImageBlob)
        .join(
            ImageBlob,
            (ImageBlob.workspace_id == ImageAsset.workspace_id) & (ImageBlob.id == ImageAsset.blob_id),
        )
        .where(ImageAsset.workspace_id == s.ws, ImageAsset.id.in_(ids))
    )
    return {a.id: (a, b) for a, b in rows}


async def mock_content(s: Scope, blob_id: UUID) -> bool:
    return bool(
        await s.db.scalar(
            select(ImageAsset.id)
            .where(
                ImageAsset.workspace_id == s.ws,
                ImageAsset.blob_id == blob_id,
                ImageAsset.origin == "mock",
            )
            .limit(1)
        )
    )
