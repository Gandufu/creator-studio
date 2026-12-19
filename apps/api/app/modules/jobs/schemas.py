from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field, SecretStr

from app.core.schemas import Schema


class ProviderConfig(Schema):
    api_key: SecretStr | None = None
    model: str = Field(min_length=1, max_length=100)
    ceiling_minor: int = Field(ge=1, le=1_000_000)
    currency: Literal["USD", "CNY"] = "USD"


class ModelInfo(Schema):
    id: str
    title: str
    provider: str
    max_references: int
    supports_baseline: bool
    ceiling_minor: int | None
    currency: str
    ready: bool
    mock: bool
    revision: str


class AttemptView(Schema):
    id: UUID
    version_id: UUID
    attempt_no: int
    status: str
    reserved_minor: int
    charged_minor: int | None
    error_code: str | None
    remote_id: str | None
    started_at: datetime
    finished_at: datetime | None
    usage: dict[str, int | float]


class Settlement(Schema):
    charged_minor: int = Field(ge=0, le=100_000_000)
    reference: str = Field(min_length=1, max_length=150, pattern=r"\S")
    confirmed: Literal[True]
