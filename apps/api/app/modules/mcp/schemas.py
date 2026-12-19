from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field, model_validator

from app.core.schemas import Schema

type Access = Literal["read", "ingest", "local_exec", "propose", "paid_exec"]


class IssueToken(Schema):
    label: str = Field(min_length=1, max_length=80, pattern=r"\S")
    scopes: list[Access] = Field(default_factory=lambda: ["read"], min_length=1, max_length=5)
    days: int = Field(30, ge=1, le=90)
    currency: str = Field("USD", pattern="^[A-Z]{3}$")
    daily_limit_minor: int = Field(0, ge=0, le=1_000_000_000)
    daily_call_limit: int = Field(0, ge=0, le=1_000_000)

    @model_validator(mode="after")
    def limits(self) -> "IssueToken":
        if "paid_exec" in self.scopes and not (self.daily_limit_minor and self.daily_call_limit):
            raise ValueError("需指定每日金额与次数")
        if len(set(self.scopes)) != len(self.scopes):
            raise ValueError("重复的权限范围")
        return self


class TokenView(Schema):
    id: UUID
    label: str
    prefix: str
    scopes: list[str]
    currency: str
    daily_limit_minor: int
    daily_call_limit: int
    created_at: datetime
    expires_at: datetime
    revoked_at: datetime | None


class Issued(Schema):
    token: str
    info: TokenView


class Selection(Schema):
    node_id: str = Field(
        min_length=12, max_length=144, pattern=r"^image:[0-9a-fA-F-]{36}:[A-Za-z]+-[\w-]+$"
    )
    task_id: UUID | None = None


class CallView(Schema):
    title: str | None
    group_ids: list[UUID]
    currency: str | None
    limit_minor: int | None
    charged_minor: int | None
    id: UUID
    prefix: str
    tool: str
    status: str
    task_id: UUID | None
    run_id: UUID | None
    created_at: datetime
    skill_version: str | None


class ToolInfo(Schema):
    name: str
    description: str


class Catalog(Schema):
    endpoint: str
    tools: list[ToolInfo]
    resources: list[str]


class ProposalShot(Schema):
    group: int
    shot: int
    prompt: str
    input_count: int


class ProposalView(Schema):
    proposal_id: UUID
    status: str
    task_id: UUID
    title: str
    instruction: str
    plan_hash: str
    model: str
    operation: str
    limit_minor: int
    currency: str
    review_url: str
    expires_at: datetime
    created_at: datetime
    run_id: UUID | None
    targets: list[ProposalShot]


class Decision(Schema):
    action: Literal["adopt", "approve", "reject"]
    plan_hash: str = Field(pattern="^[0-9a-f]{64}$")
    confirmed_minor: int | None = Field(default=None, ge=1)
    currency: str | None = Field(default=None, pattern=r"^[A-Z]{3}$")
