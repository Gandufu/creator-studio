from uuid import UUID

from sqlalchemy import ColumnElement, func, or_, select, update
from sqlalchemy.dialects.postgresql import insert

from app.core.db import new_id, utcnow
from app.core.errors import conflict, not_found
from app.core.runtime import Scope
from app.core.schemas import Page

from .models import DriveConnection, DriveFile, DriveFolderMap, DriveSyncJob


async def active(s: Scope, lock: bool = False) -> DriveConnection | None:
    stmt = select(DriveConnection).where(
        DriveConnection.workspace_id == s.ws, DriveConnection.disconnected_at.is_(None)
    )
    return await s.db.scalar(stmt.with_for_update() if lock else stmt)


async def folder_id(s: Scope, conn: UUID, key: str) -> str | None:
    item = await s.db.get(DriveFolderMap, (s.ws, conn, key))
    return item.folder_id if item else None


async def remember_folder(s: Scope, conn: UUID, key: str, ident: str) -> str:
    stmt = insert(DriveFolderMap).values(
        workspace_id=s.ws, connection_id=conn, folder_key=key, folder_id=ident
    )
    result = await s.db.scalar(stmt.on_conflict_do_nothing().returning(DriveFolderMap.folder_id))
    if result:
        return result
    winner = await folder_id(s, conn, key)
    if not winner:
        conflict("云盘目录已绑定")
    return winner


async def stop_connection(s: Scope, conn: DriveConnection) -> None:
    files = select(DriveFile.id).where(
        DriveFile.workspace_id == s.ws, DriveFile.connection_id == conn.id
    )
    await s.db.execute(
        update(DriveSyncJob)
        .where(
            DriveSyncJob.workspace_id == s.ws,
            DriveSyncJob.file_id.in_(files),
            DriveSyncJob.state != "verified",
        )
        .values(
            state="cancelled",
            updated_at=utcnow(),
            session_encrypted=None,
            lease_owner=None,
            lease_until=None,
            confirmed_bytes=0,
            error_code="DRIVE_DISCONNECTED",
        )
    )
    conn.auto_sync = False
    conn.disconnected_at = utcnow()
    conn.refresh_encrypted = None
    await s.db.flush()


async def schedule(
    s: Scope,
    conn: DriveConnection,
    key: str,
    sha: str,
    size: int,
    *,
    asset: UUID | None = None,
    blob: UUID | None = None,
    album: UUID | None = None,
) -> None:
    # The root is the authorized ancestor only. The consumer must resolve folder_key
    # and persist its actual Drive id before opening a resumable session.
    stmt = insert(DriveFile).values(
        workspace_id=s.ws,
        connection_id=conn.id,
        id=new_id(),
        folder_key=key,
        folder_id=conn.root_folder_id,
        asset_id=asset,
        blob_id=blob,
        album_id=album,
        expected_sha256=sha,
        expected_bytes=size,
    )
    mapping = await s.db.scalar(stmt.on_conflict_do_nothing().returning(DriveFile.id))
    if mapping:
        s.db.add(DriveSyncJob(id=new_id(), workspace_id=s.ws, file_id=mapping))


def _joined(ws: UUID, conn: UUID):
    return (
        select(DriveSyncJob, DriveFile)
        .join(
            DriveFile,
            (DriveFile.workspace_id == DriveSyncJob.workspace_id)
            & (DriveFile.id == DriveSyncJob.file_id),
        )
        .where(DriveSyncJob.workspace_id == ws, DriveFile.connection_id == conn)
    )


async def counts(s: Scope, connection: UUID) -> tuple[int, int]:
    q = _joined(s.ws, connection).where(DriveSyncJob.state.not_in(["verified", "cancelled"])).subquery()
    row = (
        await s.db.execute(
            select(func.count(), func.count().filter(q.c.state == "blocked")).select_from(q)
        )
    ).one()
    return row[0], row[1]


def transfer_scope(outputs, albums, *, filenames=None) -> ColumnElement[bool]:
    conditions = [DriveFile.asset_id.in_(outputs), DriveFile.album_id.in_(albums)]
    if filenames is not None:
        conditions.append(DriveFile.asset_id.in_(filenames))
    return or_(*conditions)


async def jobs(
    s: Scope,
    conn: UUID,
    page: Page,
    *,
    status: str | None,
    asset_id: UUID | None,
    filters: list[ColumnElement[bool]],
):
    stmt = _joined(s.ws, conn)
    if status:
        stmt = stmt.where(DriveSyncJob.state == status)
    stmt = stmt.where(*filters)
    if asset_id:
        stmt = stmt.where(DriveFile.asset_id == asset_id)
    count = await s.db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = await s.db.execute(
        stmt.order_by(DriveSyncJob.updated_at.desc(), DriveSyncJob.id.desc())
        .limit(page.page_size)
        .offset(page.offset)
    )
    return rows.all(), count or 0


async def pair(
    s: Scope, conn: UUID, *, job_id: UUID | None = None, asset_id: UUID | None = None, lock: bool = False
) -> tuple[DriveSyncJob, DriveFile]:
    stmt = _joined(s.ws, conn).where(
        DriveSyncJob.id == job_id if job_id else DriveFile.asset_id == asset_id
    )
    row = (await s.db.execute(stmt.with_for_update() if lock else stmt)).one_or_none()
    if not row:
        not_found()
    return row[0], row[1]


async def active_assets(s: Scope, connection: UUID) -> list[UUID]:
    ids = await s.db.scalars(
        select(DriveFile.asset_id).where(
            DriveFile.workspace_id == s.ws,
            DriveFile.connection_id == connection,
            DriveFile.asset_id.is_not(None),
        )
    )
    return [value for value in ids if value]


async def verified(s: Scope, connection: UUID, asset_id: UUID) -> DriveFile | None:
    return await s.db.scalar(
        select(DriveFile).where(
            DriveFile.workspace_id == s.ws,
            DriveFile.connection_id == connection,
            DriveFile.asset_id == asset_id,
            DriveFile.verified_at.is_not(None),
        )
    )


def mapped_assets(s: Scope, connection: UUID | None):
    stmt = select(DriveFile.asset_id).where(
        DriveFile.workspace_id == s.ws, DriveFile.asset_id.is_not(None)
    )
    return stmt.where(DriveFile.connection_id == connection) if connection else stmt


async def pause(s: Scope, conn: DriveConnection) -> None:
    files = select(DriveFile.id).where(
        DriveFile.workspace_id == s.ws, DriveFile.connection_id == conn.id
    )
    await s.db.execute(
        update(DriveSyncJob)
        .where(
            DriveSyncJob.workspace_id == s.ws,
            DriveSyncJob.file_id.in_(files),
            DriveSyncJob.state.in_(["queued", "retrying", "uploading"]),
        )
        .values(
            state="blocked",
            updated_at=utcnow(),
            lease_owner=None,
            lease_until=None,
            error_code="DRIVE_PAUSED",
        )
    )


async def resume_paused(s: Scope, conn: DriveConnection) -> None:
    files = select(DriveFile.id).where(
        DriveFile.workspace_id == s.ws, DriveFile.connection_id == conn.id
    )
    await s.db.execute(
        update(DriveSyncJob)
        .where(
            DriveSyncJob.workspace_id == s.ws,
            DriveSyncJob.file_id.in_(files),
            DriveSyncJob.state == "blocked",
            DriveSyncJob.error_code == "DRIVE_PAUSED",
        )
        .values(state="queued", updated_at=utcnow(), run_after=utcnow(), error_code=None)
    )


async def take(db, workspace: UUID, lease: str, expires):
    stmt = (
        select(DriveSyncJob, DriveFile, DriveConnection)
        .join(
            DriveFile,
            (DriveFile.workspace_id == DriveSyncJob.workspace_id)
            & (DriveFile.id == DriveSyncJob.file_id),
        )
        .join(
            DriveConnection,
            (DriveConnection.workspace_id == DriveFile.workspace_id)
            & (DriveConnection.id == DriveFile.connection_id),
        )
        .where(
            DriveSyncJob.workspace_id == workspace,
            DriveConnection.auto_sync.is_(True),
            DriveConnection.disconnected_at.is_(None),
            (
                (DriveSyncJob.state.in_(["queued", "retrying"]))
                & (DriveSyncJob.run_after <= func.statement_timestamp())
            )
            | ((DriveSyncJob.state == "uploading") & (DriveSyncJob.lease_until <= func.now())),
        )
        .order_by(DriveSyncJob.run_after, DriveSyncJob.id)
        .limit(1)
        .with_for_update(of=DriveSyncJob, skip_locked=True)
    )
    row = (await db.execute(stmt)).one_or_none()
    if row:
        job, mapping, conn = row
        job.state = "uploading"
        job.lease_owner = lease
        job.lease_until = expires
        job.attempt_count += 1
        job.updated_at = utcnow()
        job.error_code = None
        await db.flush()
        return job, mapping, conn
    return None


async def transfers(s: Scope, conn: UUID, ids: set[UUID]):
    return (await s.db.execute(_joined(s.ws, conn).where(DriveFile.asset_id.in_(ids)))).all()


async def album_job(s: Scope, conn: UUID, album: UUID):
    return (await s.db.execute(_joined(s.ws, conn).where(DriveFile.album_id == album))).one_or_none()


async def manifest_candidate(db, workspace: UUID):
    """Lock one changed album only after every original has a verified copy on this connection."""
    from sqlalchemy.orm import aliased

    from app.modules.gallery.models import GalleryAlbum as Album
    from app.modules.gallery.models import GalleryItem as Item

    source = aliased(DriveFile)
    c, m, j = DriveConnection, DriveFile, DriveSyncJob
    missing = (
        select(Item.id)
        .outerjoin(
            source,
            (source.workspace_id == workspace)
            & (source.connection_id == c.id)
            & (source.asset_id == Item.asset_id),
        )
        .where(Item.workspace_id == workspace, Item.album_id == Album.id, source.verified_at.is_(None))
        .correlate(Album, c)
        .exists()
    )
    stmt = (
        select(Album, c)
        .join(
            c,
            (c.workspace_id == Album.workspace_id) & c.auto_sync.is_(True) & c.disconnected_at.is_(None),
        )
        .outerjoin(
            m, (m.workspace_id == workspace) & (m.connection_id == c.id) & (m.album_id == Album.id)
        )
        .outerjoin(j, (j.workspace_id == workspace) & (j.file_id == m.id))
        .where(
            Album.workspace_id == workspace,
            Album.archived_at.is_(None),
            ~missing,
            m.id.is_(None)
            | ((m.album_revision.is_distinct_from(Album.revision)) & (j.state == "verified")),
        )
        .order_by(Album.created_at, Album.id)
        .limit(1)
        .with_for_update(of=Album, skip_locked=True)
    )
    return (await db.execute(stmt)).one_or_none()


async def manifest_items(s: Scope, conn: UUID, album: UUID):
    from app.modules.gallery.models import GalleryItem as Item

    m = DriveFile
    rows = await s.db.execute(
        select(Item, m)
        .join(m, (m.workspace_id == s.ws) & (m.asset_id == Item.asset_id) & (m.connection_id == conn))
        .where(Item.workspace_id == s.ws, Item.album_id == album, m.verified_at.is_not(None))
        .order_by(Item.position)
    )
    return rows.all()
