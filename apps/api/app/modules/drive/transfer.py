"""Durable transfer leases. A storage retry never enqueues a generation."""

import hashlib
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import timedelta
from uuid import UUID

import anyio
import httpx
import structlog
from sqlalchemy import text

from app.core.crypto import canonical, fingerprint
from app.core.db import new_id, utcnow
from app.core.errors import AppError
from app.core.runtime import Actor, Runtime, Scope
from app.modules.assets import service as assets
from app.modules.auth import service as auth
from app.modules.creation import service as creation
from app.providers.drive import DRIVE_CHUNK, FOLDER, Drive, DriveError, FileMeta
from app.storage.cas import EXT, checksum

from . import repo, service
from .models import DriveConnection, DriveFile, DriveSyncJob

log = structlog.get_logger()
LEASE = timedelta(minutes=4)


class LostLease(Exception):
    pass


@dataclass(frozen=True, slots=True)
class Claim:
    ws: UUID
    owner: UUID
    connection: UUID
    job: UUID
    lease: str
    attempt: int

    @property
    def cipher_context(self) -> str:
        return f"drive-session:{self.ws}:{self.job}"


@asynccontextmanager
async def locked(
    rt: Runtime, claim: Claim
) -> AsyncIterator[tuple[Scope, DriveSyncJob, DriveFile, DriveConnection]]:
    async with rt.db.transaction() as db:
        s = Scope(rt, db, Actor(claim.ws, claim.owner, "owner", system=True))
        conn = await repo.active(s)
        if not conn or not conn.auto_sync or conn.id != claim.connection:
            raise LostLease
        job, mapping = await repo.pair(s, conn.id, job_id=claim.job, lock=True)
        if (
            job.lease_owner != claim.lease
            or job.state != "uploading"
            or job.attempt_count != claim.attempt
        ):
            raise LostLease
        job.updated_at = utcnow()
        job.lease_until = utcnow() + LEASE
        yield s, job, mapping, conn


async def destination(rt: Runtime, claim: Claim, drive: Drive, key: str, root: str) -> str:
    parent = root
    path = []
    for part in key.split("/"):
        path.append(part)
        name = "/".join(path)
        marker = fingerprint([str(claim.connection), name])
        async with rt.db.transaction() as db:
            s = Scope(rt, db, Actor(claim.ws, claim.owner, "owner", system=True))
            existing = await repo.folder_id(s, claim.connection, name)
            if not existing:
                # Only first creation of this subdirectory is serialized. No media transfer here.
                await db.execute(
                    text("SELECT pg_advisory_xact_lock(hashtextextended(:key,0))"), {"key": marker}
                )
                existing = await repo.folder_id(s, claim.connection, name)
                if not existing:
                    conn = await repo.active(s)
                    if not conn or not conn.auto_sync or conn.id != claim.connection:
                        raise LostLease
                    created = await drive.folder(part, parent, marker)
                    if not created.writable or created.parent != parent:
                        raise DriveError("DRIVE_FORBIDDEN", "目标目录不可写")
                    existing = await repo.remember_folder(s, claim.connection, name, created.id)
        folder = await drive.metadata(existing)
        if folder.mime != FOLDER or folder.parent != parent or not folder.writable:
            raise DriveError("DRIVE_PARENT", "云盘目录已变更")
        parent = existing
    return parent


async def verify(drive: Drive, meta: FileMeta, m: DriveFile) -> None:
    if meta.id != m.remote_file_id or meta.parent != m.folder_id or meta.size != m.expected_bytes:
        raise DriveError("DRIVE_MISMATCH", "云盘文件位置或大小不符")
    sha = meta.sha256
    if not sha:
        digest = hashlib.sha256()
        size = 0
        async for chunk in drive.download(meta.id):
            digest.update(chunk)
            size += len(chunk)
            if size > m.expected_bytes:
                raise DriveError("DRIVE_MISMATCH", "云端文件已变化")
        sha = digest.hexdigest()
    if sha != m.expected_sha256:
        raise DriveError("DRIVE_CHECKSUM", "云端文件校验失败")


async def acknowledge(rt: Runtime, c: Claim, m: DriveFile) -> None:
    async with locked(rt, c) as (s, job, row, _):
        if row.expected_sha256 != m.expected_sha256 or row.remote_file_id != m.remote_file_id:
            raise LostLease
        row.remote_bytes = row.expected_bytes
        row.remote_sha256 = row.expected_sha256
        row.remote_parent_id = row.folder_id
        row.verified_at = utcnow()
        await s.db.flush([row])
        job.state = "verified"
        job.confirmed_bytes = row.expected_bytes
        job.session_encrypted = None
        job.lease_owner = job.lease_until = None
        await creation.notify_delivery(s, row.asset_id, job.state)
        auth.audit(
            s,
            "drive.verified",
            "drive_file",
            row.id,
            assetId=str(row.asset_id) if row.asset_id else None,
        )


@asynccontextmanager
async def input_stream(rt: Runtime, c: Claim, m: DriveFile, key: str | None):
    if key:
        path = await rt.storage.cached(key, m.expected_sha256, m.expected_bytes)
        if not path or not await anyio.Path(path).is_file():
            raise DriveError("DRIVE_SOURCE", "找不到可信的原件")
        if await anyio.to_thread.run_sync(checksum, path) != m.expected_sha256:
            raise DriveError("DRIVE_SOURCE", "原件校验失败")
        async with await anyio.open_file(path, "rb") as source:

            async def read(offset: int, count: int) -> bytes:
                await source.seek(offset)
                return await source.read(count)

            yield read
    else:
        content = canonical(m.manifest).encode()
        if (
            not m.album_id
            or hashlib.sha256(content).hexdigest() != m.expected_sha256
            or len(content) != m.expected_bytes
        ):
            raise DriveError("DRIVE_SOURCE", "清单校验失败")

        async def read_manifest(offset: int, count: int) -> bytes:
            return content[offset : offset + count]

        yield read_manifest


async def upload(rt: Runtime, c: Claim) -> None:
    async with locked(rt, c) as (s, job, m, conn):
        who = await auth.validated_actor(s.db, c.ws, c.owner)
        if who.role != "owner":
            raise DriveError("DRIVE_REAUTHORIZE", "授权人权限已变更")
        keys = await auth.credentials(s, service.GOOGLE)
        refresh = service.refresh_token(s, conn)
        if m.asset_id:
            asset, blob = await assets.storage_item(s, m.asset_id)
            mime = blob.mime_type
            name = asset.display_name or f"{m.asset_id}.{EXT[mime]}"
            key = blob.object_key
        else:
            mime = "application/json"
            name = "manifest.json"
            key = None
        session = (
            rt.secrets.open(job.session_encrypted, c.cipher_context) if job.session_encrypted else None
        )
    drive = await rt.providers.drive(keys, refresh)
    root = await drive.metadata(conn.root_folder_id)
    if not root.writable or root.mime != FOLDER:
        raise DriveError("DRIVE_FORBIDDEN", "云盘目录不可用")
    parent = await destination(rt, c, drive, m.folder_key, root.id)
    remote = m.remote_file_id
    replace = False
    if remote:
        if m.folder_id != parent:
            raise DriveError("DRIVE_PARENT", "目标文件夹已变更")
        try:
            prior = await drive.metadata(remote)
        except DriveError as exc:
            if exc.code != "DRIVE_MISSING":
                raise
        else:
            if m.album_id and prior.parent == parent and prior.sha256 != m.expected_sha256:
                replace = True
            else:
                await verify(drive, prior, m)
                await acknowledge(rt, c, m)
                return
    else:
        remote = await drive.reserve_id()
        async with locked(rt, c) as (_, _, m, _):
            m.remote_file_id = remote
            m.folder_id = parent
    if session:
        offset = await drive.transfer(session, m.expected_bytes, 0, None)
        if not 0 <= offset <= m.expected_bytes:
            raise DriveError("DRIVE_OFFSET", "云盘断点异常")
    else:
        session = await drive.begin(remote, name, mime, m.expected_bytes, parent, replace=replace)
        offset = 0
        async with locked(rt, c) as (_, job, _, _):
            job.session_encrypted = rt.secrets.seal(session, c.cipher_context)
            job.confirmed_bytes = 0
    async with input_stream(rt, c, m, key) as read:
        while offset < m.expected_bytes:
            async with locked(rt, c) as (_, job, _, _):
                job.confirmed_bytes = offset
            block = await read(offset, min(DRIVE_CHUNK, m.expected_bytes - offset))
            if not block:
                raise DriveError("DRIVE_SOURCE", "原件已变化")
            end = await drive.transfer(session, m.expected_bytes, offset, block)
            if end <= offset or end > offset + len(block):
                raise DriveError("DRIVE_OFFSET", "云盘断点异常", retry=True)
            offset = end
            async with locked(rt, c) as (_, job, _, _):
                job.confirmed_bytes = end
    receipt = await drive.metadata(remote)
    await verify(drive, receipt, m)
    await acknowledge(rt, c, m)


async def failure(rt: Runtime, c: Claim, error: AppError) -> None:
    retry = isinstance(error, DriveError) and error.retry and c.attempt < 6
    async with locked(rt, c) as (s, job, mapping, conn):
        if error.code == "DRIVE_REAUTHORIZE":
            rt.providers.forget(service.refresh_token(s, conn))
        if error.code == "DRIVE_EXPIRED":
            job.session_encrypted = None
            job.confirmed_bytes = 0
        job.error_code = error.code
        job.run_after = utcnow() + timedelta(seconds=min(2 ** min(c.attempt, 8), 300))
        job.state = "retrying" if retry else "blocked"
        job.lease_owner = job.lease_until = None
        await creation.notify_delivery(s, mapping.asset_id, job.state)


async def run_one(rt: Runtime, ws: UUID) -> bool:
    async with rt.db.transaction() as db:
        lease = str(new_id())
        row = await repo.take(db, ws, lease, utcnow() + LEASE)
        if row is None:
            from . import manifest

            if not await manifest.schedule(rt, db, ws):
                return False
            row = await repo.take(db, ws, lease, utcnow() + LEASE)
            if not row:
                return False
        job, _, conn = row
        claim = Claim(ws, conn.owner_id, conn.id, job.id, lease, job.attempt_count)
    try:
        try:
            await upload(rt, claim)
        except AppError as exc:
            await failure(rt, claim, exc)
        except (httpx.HTTPError, OSError):
            await failure(rt, claim, DriveError("DRIVE_NETWORK", "连接中断", retry=True))
        except Exception as exc:
            log.error("drive.transfer.failed", error=type(exc).__name__, job_id=str(job.id))
            await failure(rt, claim, DriveError("DRIVE_ERROR", "云盘同步未完成"))
    except LostLease:
        pass
    return True
