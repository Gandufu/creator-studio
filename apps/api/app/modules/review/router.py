from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query

from app.core.http import Current, IdempotencyKey, Version, reply
from app.core.schemas import Response

from . import service
from .schemas import (
    Comment,
    Decision,
    GroupDetail,
    GroupSummary,
    MetricFilter,
    Metrics,
    Note,
    PickVersion,
    RecordFilter,
    ReturnEdit,
    ReviewResult,
    VersionRecord,
)

router = APIRouter(prefix="/image", tags=["review"])


@router.get("/groups")
async def groups(s: Current, filters: Annotated[RecordFilter, Query()]) -> Response[list[GroupSummary]]:
    rows, total = await service.page(s, filters)
    return reply(s, rows, filters, total)


@router.get("/groups/{group_id}")
async def group(s: Current, group_id: UUID) -> Response[GroupDetail]:
    return reply(s, await service.detail(s, group_id))


@router.get("/shots/{shot_id}/versions")
async def history(s: Current, shot_id: UUID) -> Response[list[VersionRecord]]:
    return reply(s, await service.history(s, shot_id))


@router.post("/shots/{shot_id}/select")
async def select(
    s: Current, shot_id: UUID, data: PickVersion, version: Version
) -> Response[GroupDetail]:
    return reply(s, await service.select_version(s, shot_id, version, data))


@router.post("/shots/{shot_id}/upload", status_code=201)
async def upload(
    s: Current, shot_id: UUID, data: ReturnEdit, version: Version, key: IdempotencyKey
) -> Response[VersionRecord]:
    return reply(s, await service.upload(s, shot_id, version, data, key))


@router.post("/versions/{version_id}/comments", status_code=201)
async def comment(s: Current, version_id: UUID, data: Note) -> Response[Comment]:
    return reply(s, await service.comment(s, version_id, data))


@router.post("/groups/{group_id}/review")
async def submit(s: Current, group_id: UUID, data: Decision, version: Version) -> Response[ReviewResult]:
    return reply(s, await service.decide(s, group_id, version, data))


@router.get("/review/metrics")
async def metrics(s: Current, filters: Annotated[MetricFilter, Query()]) -> Response[Metrics]:
    return reply(s, await service.metrics(s, filters))
