import datetime
import uuid

from sqlalchemy import BigInteger, Boolean, Computed, DateTime, Integer, Text, Uuid, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


class ImageBlob(Base):
    __tablename__ = "image_blobs"

    workspace_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    sha256: Mapped[str] = mapped_column(Text, nullable=False)
    byte_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    mime_type: Mapped[str] = mapped_column(Text, nullable=False)
    width: Mapped[int] = mapped_column(Integer, nullable=False)
    height: Mapped[int] = mapped_column(Integer, nullable=False)
    object_key: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(True), nullable=False, server_default=text("now()")
    )


class ImageAsset(Base):
    __tablename__ = "image_assets"

    workspace_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    blob_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    display_name: Mapped[str] = mapped_column(Text, server_default=text("''"))
    purpose: Mapped[str] = mapped_column(Text, server_default=text("'reference'"))
    folder_key: Mapped[str] = mapped_column(Text, server_default=text("'References'"))
    return_version_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    receipt_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    receipt_token_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    receipt_expires_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(True))
    claimed_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(True))
    origin: Mapped[str] = mapped_column(Text, nullable=False)
    rights: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("'unverified'::text"))
    cloud_policy: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("'drive'::text"))
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(True), nullable=False, server_default=text("now()")
    )
    source_url: Mapped[str | None] = mapped_column(Text)
    attribution: Mapped[str | None] = mapped_column(Text)
    parent_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    temporary_task_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    is_temporary: Mapped[bool | None] = mapped_column(
        Boolean, Computed("(temporary_task_id IS NOT NULL)", persisted=True)
    )
    archived_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(True))


class ImageCounter(Base):
    __tablename__ = "image_counters"

    workspace_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    scope: Mapped[str] = mapped_column(Text, primary_key=True)
    last_no: Mapped[int] = mapped_column(BigInteger, nullable=False)
