import datetime
import uuid
from typing import Any

from sqlalchemy import BigInteger, Boolean, DateTime, Integer, Text, Uuid, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


class DriveConnection(Base):
    __tablename__ = "drive_connections"

    workspace_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    account_ref: Mapped[str] = mapped_column(Text, nullable=False)
    root_folder_id: Mapped[str] = mapped_column(Text, nullable=False)
    auto_sync: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("false"))
    connected_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(True), nullable=False, server_default=text("now()")
    )
    refresh_encrypted: Mapped[str | None] = mapped_column(Text)
    confirmed_by: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    confirmed_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(True))
    disconnected_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(True))


class DriveFolderMap(Base):
    __tablename__ = "drive_folder_maps"

    workspace_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    connection_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    folder_key: Mapped[str] = mapped_column(Text, primary_key=True)
    folder_id: Mapped[str] = mapped_column(Text, nullable=False)


class DriveFile(Base):
    __tablename__ = "drive_files"

    workspace_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    connection_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    folder_id: Mapped[str] = mapped_column(Text, nullable=False)
    folder_key: Mapped[str] = mapped_column(Text, server_default=text("'References'"))
    cloud_policy: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("'drive'::text"))
    expected_sha256: Mapped[str] = mapped_column(Text, nullable=False)
    expected_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    asset_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    blob_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    manifest: Mapped[dict[str, Any] | None] = mapped_column(JSONB(none_as_null=True))
    album_revision: Mapped[int | None] = mapped_column(BigInteger)
    album_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    remote_file_id: Mapped[str | None] = mapped_column(Text)
    remote_parent_id: Mapped[str | None] = mapped_column(Text)
    remote_sha256: Mapped[str | None] = mapped_column(Text)
    remote_bytes: Mapped[int | None] = mapped_column(BigInteger)
    verified_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(True))


class DriveSyncJob(Base):
    __tablename__ = "drive_sync_jobs"

    workspace_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    file_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    state: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("'queued'::text"))
    confirmed_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False, server_default=text("0"))
    attempt_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    run_after: Mapped[datetime.datetime] = mapped_column(
        DateTime(True), nullable=False, server_default=text("now()")
    )
    updated_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(True), nullable=False, server_default=text("now()")
    )
    session_encrypted: Mapped[str | None] = mapped_column(Text)
    lease_owner: Mapped[str | None] = mapped_column(Text)
    lease_until: Mapped[datetime.datetime | None] = mapped_column(DateTime(True))
    error_code: Mapped[str | None] = mapped_column(Text)
