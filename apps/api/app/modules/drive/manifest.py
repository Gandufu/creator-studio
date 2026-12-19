"""Queue a reference-only album manifest after the last verified original."""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crypto import canonical, digest
from app.core.db import new_id, utcnow
from app.core.runtime import Actor, Runtime, Scope

from . import repo
from .models import DriveFile, DriveSyncJob


async def schedule(rt: Runtime, db: AsyncSession, ws: UUID) -> bool:
    candidate = await repo.manifest_candidate(db, ws)
    if not candidate:
        return False
    album, conn = candidate
    s = Scope(rt, db, Actor(ws, conn.owner_id, "owner", system=True))
    rows = await repo.manifest_items(s, conn.id, album.id)
    if not rows:
        return False
    entries = [
        {
            "position": i.position,
            "itemId": str(i.id),
            "assetId": str(i.asset_id),
            "versionId": str(i.version_id) if i.version_id else None,
            "fileId": m.remote_file_id,
            "sha256": m.expected_sha256,
            "bytes": m.expected_bytes,
        }
        for i, m in rows
    ]
    document = {
        "albumId": str(album.id),
        "title": album.title,
        "style": album.style,
        "number": album.album_no,
        "revision": album.revision,
        "cover": str(album.cover_item_id),
        "source": album.source,
        "items": entries,
    }
    body = canonical(document)
    prior = await repo.album_job(s, conn.id, album.id)
    if prior:
        job, mapping = await repo.pair(s, conn.id, job_id=prior[0].id, lock=True)
        if job.state != "verified":
            return False
        job.state = "queued"
        job.session_encrypted = job.error_code = None
        job.confirmed_bytes = job.attempt_count = 0
        job.updated_at = job.run_after = utcnow()
        mapping.verified_at = mapping.remote_parent_id = mapping.remote_bytes = mapping.remote_sha256 = (
            None
        )
    else:
        mapping = DriveFile(
            id=new_id(),
            workspace_id=ws,
            connection_id=conn.id,
            folder_id=conn.root_folder_id,
            folder_key=f"Gallery/{album.album_no:03}-{album.id}",
            album_id=album.id,
        )
        db.add(mapping)
    mapping.expected_sha256 = digest(body).hex()
    mapping.expected_bytes = len(body.encode())
    mapping.manifest = document
    mapping.album_revision = album.revision
    await db.flush()
    if not prior:
        db.add(DriveSyncJob(id=new_id(), workspace_id=ws, file_id=mapping.id))
        await db.flush()
    return True
