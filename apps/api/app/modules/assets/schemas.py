from typing import Literal
from uuid import UUID

from pydantic import AnyHttpUrl, Field, model_validator

from app.core.schemas import Schema

type Purpose = Literal["material", "temporary", "reference", "return", "external"]
type MediaType = Literal["image/png", "image/jpeg", "image/webp"]


class Intake(Schema):
    purpose: Purpose = "reference"
    task_id: UUID | None = None
    task_only: bool = False
    parent_id: UUID | None = None
    return_version_id: UUID | None = None
    filename: str = Field(default="", max_length=255)
    source_url: AnyHttpUrl | None = None
    attribution: str | None = Field(default=None, max_length=300)
    kind: Literal["person", "wear", "pose", "template"] | None = None

    @model_validator(mode="after")
    def match_purpose(self) -> "Intake":
        if (self.purpose == "temporary") != (self.task_id is not None) or (
            self.task_only and self.purpose != "temporary"
        ):
            raise ValueError("临时人像必须绑定任务")
        if self.return_version_id and self.purpose != "return":
            raise ValueError("只有回传图可指定版本")
        if self.parent_id and self.purpose != "material":
            raise ValueError("只有素材提取可指定原图")
        if self.source_url and (self.source_url.username or self.source_url.password):
            raise ValueError("来源链接不可包含凭据")
        return self


class PrepareUpload(Intake):
    byte_size: int = Field(ge=1, le=4294967296)
    sha256: str = Field(pattern="^[0-9a-f]{64}$")
    mime_type: MediaType


class UploadAddress(Schema):
    upload_id: UUID
    upload_url: str
    expires_in: int


class Receipt(Schema):
    receipt_id: UUID
    expires_in: int


class AssetView(Schema):
    id: UUID
    name: str
    sha256: str
    byte_size: int
    mime_type: str
    width: int
    height: int
    temporary: bool
    purpose: str
    origin: str
    cloud_policy: str
    source_url: str | None
    attribution: str | None
    content_url: str


class DownloadRequest(Schema):
    action: Literal["input", "asset", "album"]
    version_id: UUID | None = None
    position: int | None = Field(default=None, ge=1, le=16)
    asset_id: UUID | None = None
    album_id: UUID | None = None
    item_ids: list[UUID] | None = Field(default=None, min_length=1, max_length=100)

    @model_validator(mode="after")
    def exact_target(self) -> "DownloadRequest":
        if self.item_ids and (not self.album_id or len(self.item_ids) != len(set(self.item_ids))):
            raise ValueError("请选择相册内的照片")
        if (bool(self.version_id), bool(self.position), bool(self.asset_id), bool(self.album_id)) != (
            self.action == "input",
            self.action == "input",
            self.action == "asset",
            self.action == "album",
        ):
            raise ValueError("下载对象不符")
        return self


class DownloadAddress(Schema):
    download_id: UUID
    download_url: str
    filename: str
    mime_type: str
    manifest_sha256: str | None = None
    sha256: str | None
    byte_size: int | None
    expires_in: int
