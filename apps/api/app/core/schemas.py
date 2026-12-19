from typing import Any

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class Schema(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel, populate_by_name=True, extra="forbid", allow_inf_nan=False
    )


class Meta(Schema):
    request_id: str
    page: int | None = None
    page_size: int | None = None
    total: int | None = None


class Response[T](Schema):
    data: T
    meta: Meta


class ErrorInfo(Schema):
    code: str
    message: str
    details: dict[str, Any]
    request_id: str


class ErrorResponse(Schema):
    error: ErrorInfo


class Done(Schema):
    ok: bool = True


class Page(Schema):
    page: int = Field(1, ge=1, le=1_000_000)
    page_size: int = Field(12, ge=1, le=100)

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size
