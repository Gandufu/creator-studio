from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field, SecretStr

from app.core.schemas import Schema


class GoogleConfig(Schema):
    client_id: str = Field(min_length=1, max_length=512)
    client_secret: SecretStr | None = None
    picker_key: SecretStr | None = None
    picker_app_id: str | None = Field(default=None, pattern="^[0-9]{1,24}$")


class ConnectionView(Schema):
    configured: bool
    callback_url: str
    client_id: str
    picker_app_id: str | None
    account: str | None
    pending_account: str | None
    folder_id: str | None
    folder_name: str | None
    auto_sync: bool
    connected: bool
    sandbox: bool
    unsynced: int
    blocked: int
    missing: int


class DriveTarget(Schema):
    folder_id: str = Field(pattern="^[a-zA-Z0-9_-]{1,256}$")
    confirmed: Literal[True]


class AutoSync(Schema):
    enabled: bool
    confirmed: Literal[True]
    backfill: bool = False


class Folder(Schema):
    id: str
    name: str
    writable: bool


class Folders(Schema):
    items: list[Folder]
    next_page: str | None


class NewFolder(Schema):
    name: str = Field(min_length=1, max_length=120, pattern=r"^[^/\\\x00-\x1f]+$")


class AuthStart(Schema):
    url: str


class PickerAccess(Schema):
    access_token: str
    api_key: str
    app_id: str


class RemoteImage(Schema):
    file_id: str = Field(pattern="^[a-zA-Z0-9_-]{1,256}$")
    purpose: Literal["material", "reference", "external", "temporary", "return"] = "reference"
    task_id: UUID | None = None
    task_only: bool = False
    kind: Literal["person", "pose", "wear", "template"] | None = None
    for_mcp: bool = False


class TransferView(Schema):
    id: UUID
    asset_id: UUID | None
    album_id: UUID | None
    state: str
    name: str
    folder: str
    size: int
    confirmed: int
    updated_at: datetime
    error_code: str | None
    remote_id: str | None
    verified_at: datetime | None
