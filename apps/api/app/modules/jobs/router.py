from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Header, Request
from fastapi.responses import StreamingResponse

from app.core.http import Current, reply
from app.core.schemas import Done, Response
from app.modules.creation import service as creation

from . import events, repo, service
from .schemas import AttemptView, ModelInfo, ProviderConfig, Settlement

router = APIRouter(tags=["execution"])


@router.get("/image/models")
async def list_models(s: Current) -> Response[list[ModelInfo]]:
    return reply(s, await service.available(s))


@router.put("/image/providers/{provider_id}")
async def provider(s: Current, provider_id: str, data: ProviderConfig) -> Response[Done]:
    await service.configure(s, provider_id, data)
    return reply(s, Done())


@router.get("/image/runs/{run_id}/attempts")
async def attempts(s: Current, run_id: UUID) -> Response[list[AttemptView]]:
    await creation.run_info(s, run_id)
    return reply(s, await service.attempts(s, run_id))


@router.post("/image/attempts/{attempt_id}/settle")
async def reconcile(s: Current, attempt_id: UUID, data: Settlement) -> Response[Done]:
    await service.settle(s, attempt_id, data)
    return reply(s, Done())


@router.get("/events/stream", response_class=StreamingResponse)
async def subscribe(
    request: Request, s: Current, last_event_id: Annotated[int | None, Header(ge=0, le=2**63 - 1)] = None
) -> StreamingResponse:
    start = last_event_id if last_event_id is not None else await repo.latest_event(s)
    return StreamingResponse(
        events.stream(request, s, start),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"},
    )
