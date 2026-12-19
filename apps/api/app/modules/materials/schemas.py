from datetime import datetime
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import Field, StringConstraints, model_validator

from app.core.schemas import Page, Schema

type MaterialKind = Literal["person", "wear", "pose", "template"]
type Channel = Literal["photo", "mannequin", "skeleton", "depth"]
type Tag = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]
type Facet = Literal[
    "group",
    "category",
    "gender",
    "age",
    "face",
    "build",
    "feature",
    "motion",
    "prop",
    "framing",
    "style",
    "cut",
    "era",
    "fabric",
    "color",
    "piece",
    "orientation",
    "camera",
]
type TagList = Annotated[list[Tag], Field(max_length=36)]
type Crop = tuple[float, float, float, float]


class ViewDraft(Schema):
    slot: int = Field(ge=1, le=256)
    asset_id: UUID
    label: str = Field(default="", max_length=96)
    angle: str = Field(default="", max_length=48)
    channel: Channel = "photo"
    crop: Crop | None = None
    primary: bool = False
    cover: bool = False
    auxiliary: bool = False
    prompt: str = Field(default="", max_length=12000)

    @model_validator(mode="after")
    def check(self) -> Self:
        if self.crop:
            x, y, w, h = self.crop
            if min(x, y) < 0 or min(w, h) <= 0 or max(x + w, y + h) > 1 + 1e-7:
                raise ValueError("取景范围无效")
        if self.primary and self.auxiliary:
            raise ValueError("主图与辅助图不可重复")
        return self


class ViewInfo(ViewDraft):
    id: UUID
    origin: str
    parent_id: UUID | None
    width: int
    height: int


class CameraPose(Schema):
    yaw: float = Field(ge=-180, le=180)
    pitch: float = Field(ge=-70, le=70)
    angle: str = Field(min_length=1, max_length=48)
    points: dict[str, tuple[float, float, float]]

    @model_validator(mode="after")
    def skeleton(self) -> Self:
        if set(self.points) != {
            "head",
            "neck",
            "ls",
            "le",
            "lw",
            "lh",
            "lk",
            "la",
            "rs",
            "re",
            "rw",
            "rh",
            "rk",
            "ra",
        }:
            raise ValueError("请提供完整的人体关节点")
        if any(abs(x) > 1000 for p in self.points.values() for x in p):
            raise ValueError("关节点超出范围")
        return self


class Profile(Schema):
    cameras: list[CameraPose] = Field(default_factory=list, max_length=32)
    candidates: dict[str, UUID] = Field(default_factory=dict, max_length=32)
    features: dict[Facet, TagList] = Field(default_factory=dict)
    traits: str = Field(default="", max_length=2000)
    height_cm: int | None = Field(default=None, ge=1, le=500)
    base_confirmed: bool = False
    ignore_outfit: bool = True
    source_album_id: UUID | None = None


class MaterialEdit(Schema):
    name: str = Field(min_length=1, max_length=96, pattern=r"\S")
    tags: TagList = Field(default_factory=list)
    profile: Profile = Field(default_factory=Profile)
    views: list[ViewDraft] = Field(min_length=1, max_length=256)

    @model_validator(mode="after")
    def check_views(self) -> Self:
        if len({v.slot for v in self.views}) != len(self.views):
            raise ValueError("格位重复")
        if sum(v.primary for v in self.views) > 1 or sum(v.cover for v in self.views) > 1:
            raise ValueError("主图和封面分别限一张")
        return self


class MaterialCreate(MaterialEdit):
    kind: MaterialKind


class MaterialInfo(Schema):
    material_id: UUID
    kind: MaterialKind
    name: str
    number: int
    revision: int
    revision_id: UUID
    current: bool
    created_at: datetime
    tags: list[str]
    profile: Profile
    views: list[ViewInfo]


class Revision(Schema):
    id: UUID
    name: str
    revision: int
    created_at: datetime


class MaterialFilter(Page):
    kind: MaterialKind | None = None
    number: int | None = Field(None, ge=1, le=2**63 - 1)
    q: str = Field(default="", max_length=200)
    tags: list[str] = Field(default_factory=list, max_length=36)
    features: list[str] = Field(default_factory=list, max_length=32)
    angles: list[str] = Field(default_factory=list, max_length=32)
    channel: Channel | None = None
    completeness: Literal["full", "partial"] | None = None
    min_height: int | None = Field(None, ge=1, le=500)
    max_height: int | None = Field(None, ge=1, le=500)
    id: UUID | None = None
    sort: Literal["number", "recent"] = "number"


class MaterialFacets(Schema):
    counts: dict[str, dict[str, int]]
    angles: list[str]
    channels: list[str]
    total: int


class MaterialUse(Schema):
    material_id: UUID
    revision_id: UUID
    number: int
    kind: MaterialKind
    name: str
    selected: ViewInfo
    profile: Profile


class SlotDefinition(Schema):
    slot: int
    label: str
    basis: bool
    prompt: str


class FocusView(Schema):
    material: MaterialInfo
    view_id: UUID


class AssignGroup(Schema):
    name: Tag
    members: dict[UUID, int] = Field(min_length=1, max_length=100)
