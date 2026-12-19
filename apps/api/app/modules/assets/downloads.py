"""Single-use delivery. Recheck membership, token and source access at redemption time."""

import hashlib
from collections.abc import Iterable
from dataclasses import dataclass, replace
from pathlib import Path
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import new_id
from app.core.errors import forbidden, invalid
from app.core.runtime import Runtime, Scope
from app.modules.auth import service as auth
from app.modules.creation import service as creation
from app.modules.mcp import service as mcp
from app.storage.cas import EXT

from . import service
from .schemas import DownloadAddress, DownloadRequest


@dataclass(frozen=True, slots=True)
class File:
    source: bytes | Path | Iterable[bytes]
    name: str
    mime: str
    sha: str
    size: int | None
    resource_id: UUID


async def resolve(s: Scope, data: DownloadRequest, *, include_files: bool = False) -> File:
    if data.album_id:
        from app.modules.gallery.export import archive

        rows, sha, number = await archive(
            s, data.album_id, include_files=include_files, item_ids=data.item_ids
        )
        return File(
            rows,
            f"album-{number:03}-{data.album_id.hex[-8:]}.zip",
            "application/zip",
            sha,
            None,
            data.album_id,
        )
    if data.version_id and data.position:
        body, mime = await creation.input_picture(s, data.version_id, data.position)
        return File(
            body,
            f"input-{data.position}.{EXT[mime]}",
            mime,
            hashlib.sha256(body).hexdigest(),
            len(body),
            data.version_id,
        )
    if data.asset_id:
        asset, blob = await service.access(s, data.asset_id)
        path = await service.local_path(s, asset, blob)
        return File(
            path,
            f"image-{blob.sha256[:12]}.{EXT[blob.mime_type]}",
            blob.mime_type,
            blob.sha256,
            blob.byte_size,
            asset.id,
        )
    invalid("下载目标无效")


async def issue(s: Scope, data: DownloadRequest) -> DownloadAddress:
    file = await resolve(s, data)
    ident = new_id()
    proof = s.rt.secrets.sign(
        "download",
        {
            "w": str(s.ws),
            "u": str(s.user),
            "t": str(s.actor.token_id) if s.actor.token_id else None,
            "id": str(ident),
            "request": data.model_dump(mode="json", exclude_none=True),
            "sha": file.sha,
        },
    )
    return DownloadAddress(
        download_id=ident,
        download_url=f"{s.rt.config.public_base_url}/api/v1/image/downloads/{ident}?proof={proof}",
        filename=file.name,
        mime_type=file.mime,
        sha256=None if data.album_id else file.sha,
        manifest_sha256=file.sha if data.album_id else None,
        byte_size=file.size,
        expires_in=300,
    )


async def redeem(rt: Runtime, db: AsyncSession, ident: UUID, proof: str) -> File:
    info = rt.secrets.verify("download", proof)
    if str(ident) != info["id"]:
        forbidden()
    actor = await auth.validated_actor(db, UUID(info["w"]), UUID(info["u"]))
    s = Scope(rt, db, actor)
    if info["t"]:
        token = await mcp.authorized_token(s, UUID(info["t"]), "local_exec")
        if token.owner_id != s.user:
            forbidden()
        s.actor = replace(actor, token_id=token.id, scopes=frozenset(token.scopes))
    data = DownloadRequest.model_validate(info["request"])
    await auth.consume_once(
        s, ident, "download.redeemed", data.asset_id or data.version_id or data.album_id or ident
    )
    file = await resolve(s, data, include_files=True)
    if file.sha != info["sha"]:
        invalid("下载内容已变更")
    return file
