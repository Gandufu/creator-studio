from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AnyHttpUrl, Field, model_validator

from app.core.schemas import Page, Schema
from app.modules.creation.schemas import Library, Side

type AlbumSource = Literal["import", "generated"]
type Name = Annotated[str, Field(min_length=1, max_length=120, pattern=r"\S")]


class AlbumFilter(Page):
    view: Literal["albums", "images", "styles"] = "albums"
    q: str = Field(default="", max_length=200)
    id: UUID | None = None
    source: AlbumSource | None = None
    channel: Literal["x", "local", "other"] | None = None
    person: UUID | None = None
    subject: str | None = Field(default=None, max_length=80)
    style: str | None = Field(default=None, max_length=80)
    number: int | None = Field(default=None, ge=1, le=2**63 - 1)


class Tags(Schema):
    portraits: dict[Side, Library] = Field(default_factory=dict)
    outfits: dict[Side, Library] = Field(default_factory=dict)
    poses: dict[Side, Library] = Field(default_factory=dict)
    caption: str | None = Field(default=None, max_length=1000)


class ImportAlbum(Schema):
    title: Name
    style: str = Field(default="", max_length=80)
    subject: str | None = Field(default=None, max_length=80)
    tags: list[Annotated[str, Field(min_length=1, max_length=48)]] = Field(
        default_factory=list, max_length=32
    )
    asset_ids: list[UUID] = Field(min_length=1, max_length=256)
    entries: list[Tags] = Field(default_factory=list, max_length=256)
    source_url: AnyHttpUrl | None = None
    original_text: str | None = Field(default=None, max_length=12000)

    @model_validator(mode="after")
    def validate_source(self) -> "ImportAlbum":
        if self.source_url and (
            self.source_url.username or self.source_url.password or len(str(self.source_url)) > 2048
        ):
            raise ValueError("来源链接不可用")
        if (self.entries and len(self.entries) != len(self.asset_ids)) or len(
            set(self.asset_ids)
        ) != len(self.asset_ids):
            raise ValueError("照片重复或标注数量不符")
        return self


class AlbumEdit(Schema):
    title: Name | None = None
    style: str | None = Field(default=None, max_length=80)
    subject: str | None = Field(default=None, max_length=80)
    cover_item_id: UUID | None = None
    order: list[UUID] | None = Field(default=None, min_length=1, max_length=256)
    portraits: dict[Side, Library] | None = None


class Link(Schema):
    actor_slot: int
    kind: str
    name: str
    number: int
    revision_id: UUID
    material_id: UUID
    view_id: UUID | None
    asset_id: UUID | None
    crop: list[float] | None
    current: bool


class Item(Schema):
    id: UUID
    position: int
    asset_id: UUID
    album_id: UUID
    caption: str | None
    version_id: UUID | None
    shot_id: UUID | None
    bindings: list[Link]
    width: int
    height: int
    rights: str
    sha256: str
    drive_state: str | None
    prompt: str | None = None
    source_url: str | None = None
    attribution: str | None = None


class AlbumCard(Schema):
    id: UUID
    source: AlbumSource
    source_url: str | None
    number: int
    title: str
    style: str
    subject: str | None
    tags: list[str]
    revision: int
    cover_item_id: UUID
    source_group_id: UUID | None
    created_at: datetime
    people: list[Link]
    outfits: list[Link]
    items: list[Item]
    total: int
    style_count: int | None = None


class AlbumDetail(AlbumCard):
    original_text: str | None
    manifest_state: str | None


class Facets(Schema):
    people: list[Link]
    subjects: dict[str, int]
    styles: dict[str, int]
    albums: int
    images: int


class Reuse(Schema):
    mode: Literal["outfit", "album", "composition", "style"]
    item_ids: list[UUID] | None = Field(default=None, min_length=1, max_length=12)
    task_id: UUID | None = None
    revision: int | None = Field(default=None, ge=1)

    @model_validator(mode="after")
    def limit(self) -> "Reuse":
        if self.item_ids and len(set(self.item_ids)) != len(self.item_ids):
            raise ValueError("重复选择照片")
        if self.mode == "outfit" and len(self.item_ids or []) != 1:
            raise ValueError("请选择一张照片")
        if (self.task_id is None) != (self.revision is None) or (
            self.task_id and self.mode not in ("style", "composition")
        ):
            raise ValueError("仅限在当前草稿引用风格或构图")
        return self


class Template(Schema):
    name: str = Field(min_length=1, max_length=96, pattern=r"\S")
