from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query

from app.core.http import Current, IdempotencyKey, Version, reply
from app.core.schemas import Page, Response

from . import service
from .schemas import (
    Delivery,
    InspectRequest,
    PlanResult,
    Preview,
    Purpose,
    Resolve,
    RunRequest,
    RunView,
    TaskCreate,
    TaskDetail,
    TaskSummary,
    TaskUpdate,
)

router = APIRouter(prefix="/image", tags=["creation"])


@router.get("/tasks")
async def recent(
    s: Current,
    q: str = "",
    purpose: Purpose = "photo",
    page: Annotated[int, Query(ge=1)] = 1,
    pageSize: Annotated[int, Query(ge=1, le=100)] = 12,
) -> Response[list[TaskSummary]]:
    paging = Page(page=page, page_size=pageSize)
    rows, n = await service.recent(s, paging, q, purpose)
    return reply(s, rows, paging, n)


@router.post("/tasks", status_code=201)
async def create(s: Current, data: TaskCreate) -> Response[TaskDetail]:
    return reply(s, await service.create(s, data))


@router.get("/tasks/{task_id}")
async def get(s: Current, task_id: UUID) -> Response[TaskDetail]:
    return reply(s, await service.get(s, task_id))


@router.patch("/tasks/{task_id}")
async def patch(s: Current, task_id: UUID, version: Version, data: TaskUpdate) -> Response[TaskDetail]:
    return reply(s, await service.update(s, task_id, version, data))


@router.post("/preview")
async def preview(s: Current, data: InspectRequest) -> Response[list[Preview]]:
    return reply(s, await service.inspect(s, data.draft, data.task_id))


@router.post("/tasks/{task_id}/resolve")
async def resolve(s: Current, task_id: UUID, data: Resolve) -> Response[PlanResult]:
    return reply(s, await service.resolve(s, task_id, data))


@router.post("/tasks/{task_id}/runs", status_code=202)
async def submit(s: Current, task_id: UUID, data: RunRequest, key: IdempotencyKey) -> Response[RunView]:
    return reply(s, await service.submit(s, task_id, data, key))


@router.get("/runs/{run_id}")
async def get_run(s: Current, run_id: UUID) -> Response[RunView]:
    return reply(s, await service.get_run(s, run_id))


@router.post("/runs/{run_id}/stop")
async def stop(s: Current, run_id: UUID) -> Response[RunView]:
    return reply(s, await service.stop(s, run_id))


@router.post("/versions/{version_id}/deliver")
async def deliver(s: Current, version_id: UUID, data: Delivery) -> Response[RunView]:
    return reply(s, await service.deliver(s, version_id, data))
