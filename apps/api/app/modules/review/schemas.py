from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from app.core.schemas import Page, Schema
from app.modules.creation.schemas import Binding, Output, SourceInput
from app.modules.drive.schemas import TransferView
from app.modules.jobs.schemas import AttemptView

type ReviewState = Literal["pending", "cancelled", "approved"]
type Origin = Literal["manual", "ai"]
type Stage = Literal[
    "draft",
    "running",
    "succeeded",
    "partial",
    "failed",
    "cancelled",
    "unknown",
    "queued",
    "awaiting_upload",
]


class RecordFilter(Page):
    q: str = Field(default="", max_length=200)
    source: Origin | None = None
    review_state: ReviewState | None = None
    state: Stage | None = None
    id: UUID | None = None
    number: int | None = Field(default=None, ge=1, le=2**63 - 1)
    kind: Literal["person", "wear", "pose", "template"] | None = None


class Note(Schema):
    body: str = Field(min_length=1, max_length=500, pattern=r"\S")


class Comment(Note):
    id: UUID
    version_id: UUID
    group_id: UUID
    shot_id: UUID
    author: str
    source: Origin
    created_at: datetime


class ShotRef(Schema):
    id: UUID
    shot_no: int
    target: Output | None
    selected: Output | None
    comment_count: int = 0
    drive_state: str | None = None


class CallTrace(Schema):
    id: UUID
    token_prefix: str
    skill: str | None
    proposal_id: UUID | None


class VersionRecord(Output):
    group_id: UUID
    task_id: UUID
    shot_id: UUID
    run_id: UUID
    parent_id: UUID | None
    source_item_id: UUID | None
    operation: str
    title: str
    source: Origin
    instruction: str
    aspect_ratio: str
    provider: str | None
    model: str | None
    seed: int | None
    engine: str | None
    call: CallTrace | None
    prompt_revision: str
    auto_prompt: str
    final_prompt: str
    bindings: list[Binding]
    inputs: list[SourceInput]
    transfer: TransferView | None
    attempts: list[AttemptView]
    currency: str
    ceiling_minor: int
    comments: list[Comment]
    created_at: datetime
    finished_at: datetime | None
    late: bool


class MaterialLabel(Schema):
    kind: str
    number: int | None
    name: str
    actor_slot: int
    mode: str


class GroupSummary(Schema):
    group_id: UUID
    group_no: int
    title: str
    task_id: UUID
    task_title: str
    people: int
    source: Origin
    instruction: str
    style: str
    revision: int
    review_state: ReviewState
    state: Stage
    created_at: datetime
    updated_at: datetime
    reviewed_at: datetime | None
    album_id: UUID | None
    selected_count: int
    total: int
    ready: bool
    blocked_reason: str | None
    comment_count: int
    shots: list[ShotRef]
    materials: list[MaterialLabel]


class GroupDetail(GroupSummary):
    versions: list[VersionRecord]
    reviewed_by: str | None
    author: str


class Decision(Schema):
    action: Literal["cancel", "restore", "approve"]
    style: str | None = Field(default=None, max_length=80)
    subject: str | None = Field(default=None, max_length=80)


class ReviewResult(Schema):
    group_id: UUID
    review_state: ReviewState
    revision: int
    album_id: UUID | None


class PickVersion(Schema):
    version_id: UUID


class ReturnEdit(Schema):
    asset_id: UUID
    based_on: UUID | None = None


class Amounts(Schema):
    currency: str
    settled_minor: int
    pending: int
    accepted_minor: int | None
    per_accepted_minor: float | None


class MetricFilter(Schema):
    days: int | None = Field(None, ge=1, le=3650)
    model: str | None = Field(None, min_length=1, max_length=128)
    prompt_revision: str | None = Field(None, min_length=1, max_length=80)
    task_type: Literal["single", "series"] | None = None
    source: Origin | None = None


class Metrics(Schema):
    models: list[str]
    prompt_revisions: list[str]
    cancelled_groups: int
    unknown: int
    positions: int
    decided_groups: int
    pending_groups: int
    first_failed: int
    creative_retries: int
    approved: int
    first_accepted: int
    first_pass_rate: float | None
    average_retries: float | None
    technical_retries: int
    costs: list[Amounts]
