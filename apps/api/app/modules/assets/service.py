from collections.abc import AsyncIterable
from datetime import timedelta
from pathlib import Path
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import new_id, utcnow
from app.core.errors import AppError, forbidden, invalid, not_found
from app.core.runtime import Runtime, Scope
from app.modules.auth import service as auth
from app.modules.creation import service as creation
from app.modules.mcp import service as mcp
from app.storage.cas import EXT, ImageInfo

from . import repo
from .models import ImageAsset, ImageBlob
from .schemas import AssetView, Intake, PrepareUpload, Receipt, UploadAddress

FOLDERS = {
    "person": "Materials/People",
    "wear": "Materials/Outfits",
    "pose": "Materials/Poses",
    "template": "References",
}


async def allocate(s: Scope, kind: str) -> int:
    return await repo.allocate(s, kind)


def view(asset: ImageAsset, blob: ImageBlob) -> AssetView:
    return AssetView(
        id=asset.id,
        name=asset.display_name or f"{blob.sha256[:12]}.{EXT[blob.mime_type]}",
        sha256=blob.sha256,
        byte_size=blob.byte_size,
        mime_type=blob.mime_type,
        width=blob.width,
        height=blob.height,
        temporary=asset.temporary_task_id is not None,
        purpose=asset.purpose,
        origin=asset.origin,
        cloud_policy=asset.cloud_policy,
        source_url=asset.source_url,
        attribution=asset.attribution,
        content_url=f"/api/v1/image/assets/{asset.id}/content"
        + (f"?taskId={asset.temporary_task_id}" if asset.temporary_task_id else ""),
    )


async def access(
    s: Scope, ident: UUID, *, task_id: UUID | None = None, historical: bool = False
) -> tuple[ImageAsset, ImageBlob]:
    asset, blob = await repo.pair(s, ident)
    if asset.receipt_id and not asset.claimed_at or asset.archived_at and not historical:
        not_found()
    if asset.temporary_task_id and asset.temporary_task_id != task_id:
        not_found()
    if not historical and asset.rights == "restricted":
        raise AppError("RESTRICTED_ASSET", "该图片限制使用", 403)
    return asset, blob


async def local_path(s: Scope, asset: ImageAsset, blob: ImageBlob) -> Path:
    path = await s.rt.storage.cached(blob.object_key, blob.sha256, blob.byte_size)
    if path:
        return path
    from app.modules.drive import service as drive

    return await drive.restore(s, asset.id, blob)


async def get(s: Scope, ident: UUID, **options) -> AssetView:
    return view(*await access(s, ident, **options))


async def enqueue(s: Scope, asset: ImageAsset, blob: ImageBlob) -> None:
    if asset.cloud_policy == "drive":
        from app.modules.drive import service as drive

        await drive.queue_asset(s, asset, blob)


async def register(
    s: Scope,
    file: ImageInfo,
    data: Intake,
    *,
    origin: str | None = None,
    folder: str | None = None,
    receipt: UUID | None = None,
    token_id: UUID | None = None,
    parent: UUID | None = None,
) -> AssetView:
    if data.task_id:
        await creation.node_task(s, "draft", data.task_id)
    if data.parent_id:
        await permanent(s, {data.parent_id})
        origin = "derived"
        parent = data.parent_id
    if data.return_version_id:
        folder = await creation.return_folder(s, data.return_version_id)
    blob = await repo.blob(s, file)
    kind = origin or ("import" if data.purpose == "external" else "upload")
    policy = "test" if kind == "mock" else "task_only" if data.task_only else "drive"
    filename = Path(data.filename).name if data.filename else ""
    asset = ImageAsset(
        workspace_id=s.ws,
        id=new_id(),
        created_by=s.user,
        blob_id=blob.id,
        origin=kind,
        display_name=filename,
        source_url=str(data.source_url) if data.source_url else None,
        attribution=data.attribution,
        parent_id=parent,
        temporary_task_id=data.task_id,
        cloud_policy=policy,
        purpose="result" if kind in {"mock", "generation"} else data.purpose,
        folder_key=folder or FOLDERS.get(data.kind or "", "References"),
        receipt_id=receipt,
        return_version_id=data.return_version_id,
        receipt_token_id=token_id,
        receipt_expires_at=utcnow() + timedelta(minutes=5) if receipt else None,
    )
    s.db.add(asset)
    await s.db.flush()
    if not receipt:
        await enqueue(s, asset, blob)
    auth.audit(s, "image.asset.created", "image_asset", asset.id, purpose=asset.purpose)
    return view(asset, blob)


async def store(
    s: Scope,
    chunks: AsyncIterable[bytes],
    data: Intake,
    *,
    mime: str | None = None,
    length: int | None = None,
) -> AssetView:
    s.actor.require_write()
    if data.task_id:
        await creation.node_task(s, "draft", data.task_id)
    file = await s.rt.storage.put_stream(s.ws, chunks, claimed=mime, declared_size=length)
    return await register(s, file, data)


async def prepare(s: Scope, data: PrepareUpload) -> UploadAddress:
    if data.byte_size > s.rt.config.max_upload_bytes:
        raise AppError("FILE_TOO_LARGE", "图片超过上传限制", 413)
    if data.task_id:
        await creation.node_task(s, "draft", data.task_id)
    ident = new_id()
    claims = {
        "w": str(s.ws),
        "u": str(s.user),
        "t": str(s.actor.token_id) if s.actor.token_id else None,
        "id": str(ident),
        "upload": data.model_dump(mode="json"),
    }
    proof = s.rt.secrets.sign("upload", claims)
    return UploadAddress(
        upload_id=ident,
        upload_url=f"{s.rt.config.public_base_url}/api/v1/image/uploads/{ident}?proof={proof}",
        expires_in=300,
    )


async def receive(
    rt: Runtime, db: AsyncSession, ident: UUID, proof: str, chunks: AsyncIterable[bytes]
) -> Receipt:
    claims = rt.secrets.verify("upload", proof)
    if str(ident) != claims["id"]:
        forbidden()
    data = PrepareUpload.model_validate(claims["upload"])
    actor = await auth.validated_actor(db, UUID(claims["w"]), UUID(claims["u"]))
    actor.require_write()
    s = Scope(rt, db, actor)
    token_id = UUID(claims["t"]) if claims["t"] else None
    if token_id:
        token = await mcp.authorized_token(s, token_id, "ingest")
        if token.owner_id != s.user:
            forbidden()
    await auth.consume_once(s, ident, "upload.received", ident)
    info = await rt.storage.put_stream(
        s.ws, chunks, claimed=data.mime_type, declared_size=data.byte_size, expected_sha=data.sha256
    )
    receipt = new_id()
    await register(s, info, data, receipt=receipt, token_id=token_id)
    return Receipt(receipt_id=receipt, expires_in=300)


async def claim(s: Scope, receipt_id: UUID, source: str, data: Intake) -> AssetView:
    item = await repo.receipt(s, receipt_id)
    if item.receipt_token_id != s.actor.token_id and not (
        source == "picker" and item.receipt_token_id is None
    ):
        forbidden()
    if item.claimed_at:
        raise AppError("ALREADY_REDEEMED", "上传回执已使用", 409)
    if not item.receipt_expires_at or item.receipt_expires_at <= utcnow():
        raise AppError("EXPIRED_UPLOAD", "上传回执已过期", 409)
    if item.return_version_id != data.return_version_id:
        invalid("回传版本不符")
    if (item.temporary_task_id, item.purpose, item.cloud_policy == "task_only") != (
        data.task_id,
        data.purpose,
        data.task_only,
    ):
        invalid("上传用途或任务不符")
    item.claimed_at = utcnow()
    await s.db.flush()
    asset, blob = await repo.pair(s, item.id)
    await enqueue(s, asset, blob)
    return view(asset, blob)


async def candidates_count(s: Scope, mapped) -> int:
    from sqlalchemy import func, select

    return (
        await s.db.scalar(select(func.count()).select_from(repo.sync_candidates(s, mapped).subquery()))
        or 0
    )


async def candidates(s: Scope, mapped, limit: int = 100):
    rows = await s.db.execute(
        repo.sync_candidates(s, mapped).order_by(ImageAsset.created_at, ImageAsset.id).limit(limit)
    )
    return rows.all()


def name_matches(s: Scope, q: str):
    return repo.by_name(s, q)


async def names(s: Scope, ids: list[UUID]) -> dict[UUID, str]:
    return await repo.names(s, ids)


async def storage_item(s: Scope, ident: UUID) -> tuple[ImageAsset, ImageBlob]:
    asset, blob = await repo.pair(s, ident)
    if asset.cloud_policy != "drive" or asset.archived_at or asset.receipt_id and not asset.claimed_at:
        not_found()
    return asset, blob


async def cloud_policy(s: Scope, ident: UUID) -> str:
    item, _ = await repo.pair(s, ident)
    if item.archived_at or item.receipt_id and not item.claimed_at:
        not_found()
    return item.cloud_policy


async def permanent(s: Scope, ids: set[UUID], *, historical: bool = False):
    pairs = await repo.pairs(s, ids)
    if len(pairs) != len(ids):
        not_found()
    for a, _ in pairs.values():
        if a.temporary_task_id or a.receipt_id and not a.claimed_at:
            not_found()
        if not historical and (a.archived_at or a.rights == "restricted"):
            raise AppError("RESTRICTED_ASSET", "该图片不可用于新的创作", 422)
        if a.origin == "mock":
            invalid("测试样片不能作为正式素材")
    return pairs


async def promote_person(s: Scope, ident: UUID, task_id: UUID) -> AssetView:
    s.actor.require_write()
    source, blob = await access(s, ident, task_id=task_id)
    if s.actor.token_id and (source.created_by != s.user or source.receipt_token_id != s.actor.token_id):
        forbidden()
    if not source.temporary_task_id or source.cloud_policy == "task_only":
        invalid("原图仅限本次任务使用")
    item = ImageAsset(
        id=new_id(),
        workspace_id=s.ws,
        created_by=s.user,
        blob_id=blob.id,
        origin="derived",
        display_name=source.display_name,
        rights=source.rights,
        parent_id=ident,
        purpose="material",
        folder_key=FOLDERS["person"],
        cloud_policy="drive",
    )
    s.db.add(item)
    await s.db.flush()
    await enqueue(s, item, blob)
    auth.audit(s, "portrait.promoted", "image_asset", item.id)
    return view(item, blob)


async def returned(s: Scope, asset_id: UUID, version_id: UUID | None = None) -> ImageAsset:
    s.actor.require_write()
    item, _ = await access(s, asset_id)
    if (
        item.created_by != s.user
        or item.receipt_token_id != s.actor.token_id
        or item.purpose != "return"
        or item.origin != "upload"
    ):
        forbidden()
    if item.return_version_id != version_id:
        invalid("回传目标不符")
    if await repo.mock_content(s, item.blob_id):
        invalid("测试样片不能用于回传")
    return item


async def contains_proof(s: Scope, blobs: set[UUID]) -> bool:
    from sqlalchemy import select

    return bool(
        await s.db.scalar(
            select(ImageAsset.id)
            .where(
                ImageAsset.workspace_id == s.ws,
                ImageAsset.blob_id.in_(blobs),
                ImageAsset.origin == "mock",
            )
            .limit(1)
        )
    )
