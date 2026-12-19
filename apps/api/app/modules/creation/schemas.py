from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, model_validator

from app.core.schemas import Schema

type Side = Literal["A", "B"]
type Purpose = Literal["photo", "person", "wear", "pose"]
type Aspect = Literal["3:4", "4:3", "1:1", "9:16", "16:9"]
type Operation = Literal["trial", "generate", "continue", "update", "reroll", "retry"]
type InputRole = Literal["person", "wear", "pose", "composition", "style", "light", "baseline", "source"]


class Library(Schema):
    mode: Literal["library"]
    number: int = Field(ge=1, le=2**63 - 1)
    revision_id: UUID | None = None
    view_id: UUID | None = None


class Temporary(Schema):
    mode: Literal["temporary"]
    asset_id: UUID


class Random(Schema):
    mode: Literal["random"]


type Choice = Annotated[Library | Random, Field(discriminator="mode")]
type Portrait = Annotated[Library | Temporary | Random, Field(discriminator="mode")]


class Extra(Schema):
    asset_id: UUID
    purpose: Literal["style", "composition", "light"]


class Frame(Schema):
    poses: dict[Side, Choice] = Field(default_factory=dict)
    prompt_basis: str | None = Field(default=None, pattern="^[a-f0-9]{64}$")
    prompt_append: str | None = Field(default=None, max_length=6000)
    prompt_override: str | None = Field(default=None, pattern=r"\S", max_length=12000)
    source_item_id: UUID | None = None
    outfit_overrides: dict[Side, Choice] = Field(default_factory=dict, exclude_if=lambda data: not data)

    @model_validator(mode="after")
    def exclusive_text(self) -> "Frame":
        if self.prompt_basis and not self.prompt_override:
            raise ValueError("手改正文缺失")
        if self.prompt_append is not None and self.prompt_override is not None:
            raise ValueError("追加和替换正文只能选一项")
        return self


class SetPlan(Schema):
    outfits: dict[Side, Choice] = Field(default_factory=dict)
    shots: list[Frame] = Field(min_length=1, max_length=12)


class PhotoPlan(Schema):
    version: Literal[1]
    people: Literal[1, 2]
    instruction: str = Field(max_length=6000)
    portraits: dict[Side, Portrait] = Field(default_factory=dict)
    template: Library | None = None
    references: list[Extra] = Field(default_factory=list, max_length=14)
    groups: list[SetPlan] = Field(min_length=1, max_length=6)

    @model_validator(mode="after")
    def validate_layout(self) -> "PhotoPlan":
        for group in self.groups:
            if len(group.shots) != len(self.groups[0].shots):
                raise ValueError("每组照片数须一致")
            for shot in group.shots:
                if shot.outfit_overrides and not shot.source_item_id:
                    raise ValueError("缺少原图关联")
                if self.people == 1 and any(
                    "B" in m for m in (self.portraits, group.outfits, shot.poses, shot.outfit_overrides)
                ):
                    raise ValueError("单人照片不能包含第二个人物位")
        return self


class MaterialPlan(Schema):
    kind: Literal["person", "wear", "pose"]
    source_asset_ids: list[UUID] = Field(min_length=0, max_length=14)
    slots: list[int] = Field(min_length=1, max_length=32)
    overrides: dict[str, str] = Field(default_factory=dict)
    instruction: str = Field(max_length=6000)
    material_id: UUID | None = None
    revision_id: UUID | None = None

    @model_validator(mode="after")
    def verify(self) -> "MaterialPlan":
        if any(not 1 <= n <= 32 for n in self.slots) or len(self.slots) != len(set(self.slots)):
            raise ValueError("格位无效")
        if any(
            k not in {str(slot) for slot in self.slots} or not t.strip() or len(t) > 12000
            for k, t in self.overrides.items()
        ):
            raise ValueError("提示词无效")
        if not self.source_asset_ids and not self.instruction.strip() and not self.material_id:
            raise ValueError("请提供参考或描述")
        return self


class Coordinate(Schema):
    group: int = Field(ge=1, le=6)
    shot: int = Field(ge=1, le=12)

    @property
    def coord(self) -> tuple[int, int]:
        return self.group, self.shot


class Draft(Schema):
    plan: PhotoPlan | None = None
    material: MaterialPlan | None = None
    model: str = Field(default="", max_length=128)
    aspect_ratio: Aspect = "3:4"
    current: Coordinate | None = None
    style: str = Field(default="", max_length=80)

    @model_validator(mode="after")
    def exclusive(self) -> "Draft":
        if self.plan and self.material:
            raise ValueError("照片和素材须分别制作")
        if (
            self.current
            and self.plan
            and (
                self.current.group > len(self.plan.groups)
                or self.current.shot > len(self.plan.groups[0].shots)
            )
        ):
            raise ValueError("所选照片位置超出组图范围")
        return self


class TaskCreate(Schema):
    title: str = Field(min_length=1, max_length=120, pattern=r"\S")
    purpose: Purpose = "photo"
    draft: Draft = Field(default_factory=Draft)
    parent_id: UUID | None = None


class TaskUpdate(Schema):
    title: str = Field(min_length=1, max_length=120, pattern=r"\S")
    draft: Draft


class Resolve(Schema):
    revision: int = Field(ge=1)
    draft: Draft | None = None
    operation: Operation | None = None
    targets: list[Coordinate] | None = Field(default=None, min_length=1, max_length=72)

    @model_validator(mode="after")
    def scope(self) -> "Resolve":
        if self.targets and not self.operation:
            raise ValueError("请指定执行操作")
        if self.operation == "trial" and len(self.targets or []) != 1:
            raise ValueError("试拍仅限一张")
        if self.targets and len({t.coord for t in self.targets}) != len(self.targets):
            raise ValueError("位置重复")
        return self


class SourceInput(Schema):
    position: int
    actor_slot: int
    purpose: InputRole
    asset_id: UUID
    view_id: UUID | None = None
    baseline_id: UUID | None = None
    label: str
    crop: list[float] | None = None


class Binding(Schema):
    actor_slot: int
    kind: Literal["person", "wear", "pose", "template"]
    mode: Literal["random", "temporary", "library"]
    continuity_key: UUID
    revision_id: UUID | None = None
    number: int | None = None
    material_id: UUID | None = None
    view_id: UUID | None = None
    asset_id: UUID | None = None
    name: str = ""
    angle: str = ""
    channel: str = "photo"
    traits: str = ""
    ignore_outfit: bool = True
    crop: list[float] | None = None


class Output(Schema):
    id: UUID
    version_no: int
    asset_id: UUID | None
    origin: str
    state: str
    error_code: str | None = None


class Basis(Coordinate):
    version_id: UUID | None = None
    asset_id: UUID | None = None
    uses: list[str]


class RepeatPlan(Schema):
    auto_prompt: str
    final_prompt: str
    inputs: list[SourceInput]
    baselines: list[Basis]
    effective_hash: str


class Preview(Coordinate):
    repeat: RepeatPlan | None = None
    baselines: list[Basis] = Field(default_factory=list)
    effective_hash: str | None = None
    prompt_append: str = ""
    prompt_basis: str | None = None
    check_edits: bool = False
    auto_prompt: str
    final_prompt: str
    inputs: list[SourceInput]
    bindings: list[Binding]
    input_hash: str
    changed: bool
    group_id: UUID | None = None
    shot_id: UUID | None = None
    review_state: str | None = None
    review_revision: int | None = None
    target: Output | None = None
    selected: Output | None = None
    source_item_id: UUID | None = None
    prompt_revision: str = "portrait-1"
    slot: int | None = None


class PlanResult(Schema):
    task_id: UUID
    revision: int
    model: str
    plan_hash: str
    targets: list[Preview]
    generate: int
    kept: int
    currency: str
    ceiling_minor: int
    unit_minor: int
    mock: bool


class TaskSummary(Schema):
    task_id: UUID
    purpose: str
    source: str
    title: str
    revision: int
    state: str
    updated_at: datetime
    previews: list[UUID] = Field(default_factory=list)
    photo_count: int


class TaskDetail(TaskSummary):
    draft: Draft
    shots: list[Preview]
    active_run_id: UUID | None = None


class RunRequest(Schema):
    revision: int = Field(ge=1)
    operation: Operation
    targets: list[Coordinate] | None = Field(default=None, min_length=1, max_length=72)
    plan_hash: str = Field(pattern="^[0-9a-f]{64}$")
    confirmed_minor: int | None = Field(default=None, ge=0)
    currency: str | None = Field(default=None, pattern="^[A-Z]{3}$")

    @model_validator(mode="after")
    def check_trial(self) -> "RunRequest":
        if self.operation == "trial" and len(self.targets or []) != 1:
            raise ValueError("试拍仅限一张")
        if self.targets and len({t.coord for t in self.targets}) != len(self.targets):
            raise ValueError("位置重复")
        return self


class RunView(Schema):
    aspect_ratio: Aspect
    model: str
    run_id: UUID
    task_id: UUID
    status: str
    version_ids: list[UUID]
    completed: int
    total: int
    currency: str
    ceiling_minor: int
    charged_minor: int | None
    failed: int
    stopped: int
    shots: list[Output]


class InspectRequest(Schema):
    task_id: UUID | None = None
    draft: Draft


class Delivery(Schema):
    asset_id: UUID
    engine: str = Field(pattern=r"^[A-Za-z0-9][A-Za-z0-9._/ -]{0,79}$")
    prompt_hash: str = Field(pattern="^[0-9a-f]{64}$")
