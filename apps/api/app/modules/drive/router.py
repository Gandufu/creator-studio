from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Query
from fastapi.responses import RedirectResponse

from app.core.errors import AppError
from app.core.http import Current, reply
from app.core.schemas import Done, Page, Response
from app.modules.assets.schemas import AssetView, Receipt

from . import service
from .schemas import (
    AuthStart,
    AutoSync,
    ConnectionView,
    DriveTarget,
    Folder,
    Folders,
    GoogleConfig,
    NewFolder,
    PickerAccess,
    RemoteImage,
    TransferView,
)

router = APIRouter(prefix="/drive", tags=["drive"])


@router.get("/connection")
async def connection(s: Current) -> Response[ConnectionView]:
    return reply(s, await service.status(s))


@router.put("/config")
async def configure(s: Current, data: GoogleConfig) -> Response[Done]:
    await service.configuration(s, data)
    return reply(s, Done())


@router.post("/oauth/start")
async def oauth(s: Current) -> Response[AuthStart]:
    return reply(s, await service.begin_auth(s))


@router.get("/oauth/callback")
async def callback(
    s: Current, state: str, code: str | None = None, error: str | None = None
) -> RedirectResponse:
    if error or not code:
        return RedirectResponse("/admin/drive?oauth=cancelled", 303)
    try:
        await service.finish_auth(s, state, code)
    except AppError:
        return RedirectResponse("/admin/drive?oauth=failed", 303)
    return RedirectResponse("/admin/drive?oauth=connected", 303)


@router.get("/folders")
async def folders(s: Current, cursor: str | None = None) -> Response[Folders]:
    return reply(s, await service.folders(s, cursor))


@router.post("/folders", status_code=201)
async def create_folder(s: Current, data: NewFolder) -> Response[Folder]:
    return reply(s, await service.new_folder(s, data.name))


@router.put("/destination")
async def destination(s: Current, target: DriveTarget) -> Response[Done]:
    await service.set_target(s, target)
    return reply(s, Done())


@router.put("/auto-sync")
async def sync(s: Current, data: AutoSync) -> Response[Done]:
    await service.auto_sync(s, data)
    return reply(s, Done())


@router.post("/disconnect")
async def disconnect(s: Current, confirmed: Literal["yes"]) -> Response[Done]:
    await service.disconnect(s)
    return reply(s, Done())


@router.post("/picker")
async def picker(s: Current, folder: bool = False) -> Response[PickerAccess]:
    return reply(s, await service.picker(s, selecting_folder=folder))


@router.post("/import")
async def import_file(s: Current, data: RemoteImage) -> Response[AssetView | Receipt]:
    return reply(s, await service.import_file(s, data))


@router.get("/jobs")
async def jobs(
    s: Current,
    page: Annotated[int, Query(ge=1)] = 1,
    pageSize: Annotated[int, Query(ge=1, le=100)] = 12,
    status: str | None = None,
    q: Annotated[str, Query(max_length=200)] = "",
    assetId: UUID | None = None,
    taskId: UUID | None = None,
) -> Response[list[TransferView]]:
    paging = Page(page=page, page_size=pageSize)
    data, total = await service.list_jobs(
        s, paging, q=q, status=status, asset_id=assetId, task_id=taskId
    )
    return reply(s, data, paging, total)


@router.post("/jobs/{job_id}/retry")
async def retry(s: Current, job_id: UUID) -> Response[TransferView]:
    return reply(s, await service.change_job(s, job_id, retry=True))


@router.post("/jobs/{job_id}/cancel")
async def cancel(s: Current, job_id: UUID) -> Response[TransferView]:
    return reply(s, await service.change_job(s, job_id, retry=False))
