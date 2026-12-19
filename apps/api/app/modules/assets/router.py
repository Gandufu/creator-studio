from collections.abc import AsyncIterator
from pathlib import Path
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Query, Request, UploadFile
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.responses import Response as RawResponse

from app.core.http import Current, Db, reply, runtime
from app.core.schemas import Response
from app.storage.cas import CHUNK, EXT

from . import downloads, service
from .schemas import (
    AssetView,
    DownloadAddress,
    DownloadRequest,
    Intake,
    PrepareUpload,
    Receipt,
    UploadAddress,
)

router = APIRouter(prefix="/image", tags=["assets"])


async def parts(file: UploadFile) -> AsyncIterator[bytes]:
    while data := await file.read(CHUNK):
        yield data


@router.post("/assets", status_code=201)
async def upload(
    s: Current, file: Annotated[UploadFile, File()], intake: Annotated[Intake, Query()]
) -> Response[AssetView]:
    intake.filename = (file.filename or "")[:255]
    asset = await service.store(s, parts(file), intake, mime=file.content_type, length=file.size)
    return reply(s, asset)


@router.get(
    "/assets/{asset_id}/content",
    response_class=RawResponse,
    responses={
        200: {"content": {"image/*": {"schema": {"type": "string", "format": "binary"}}}},
        206: {"description": "Requested byte range"},
        304: {"description": "Unchanged"},
    },
)
async def content(
    s: Current,
    asset_id: UUID,
    request: Request,
    edge: int | None = None,
    taskId: UUID | None = None,
    download: bool = False,
) -> RawResponse:
    asset, blob = await service.access(s, asset_id, task_id=taskId, historical=not download)
    etag = f'"{blob.sha256}{f"-{edge}" if edge else ""}"'
    headers = {"ETag": etag, "Cache-Control": "private, no-cache"}
    if request.headers.get("if-none-match") == etag and not download:
        return RawResponse(status_code=304, headers=headers)
    path = await service.local_path(s, asset, blob)
    if edge is not None and not download:
        path = await s.rt.storage.thumbnail(blob.object_key, edge)
        return FileResponse(path, media_type="image/webp", headers=headers)
    return FileResponse(
        path,
        media_type=blob.mime_type,
        headers=headers,
        filename=f"image-{blob.sha256[:12]}.{EXT[blob.mime_type]}" if download else None,
    )


@router.post("/uploads")
async def prepare(s: Current, data: PrepareUpload) -> Response[UploadAddress]:
    return reply(s, await service.prepare(s, data))


@router.put("/uploads/{upload_id}")
async def receive(request: Request, db: Db, upload_id: UUID, proof: str) -> Response[Receipt]:
    receipt = await service.receive(runtime(request), db, upload_id, proof, request.stream())
    from app.core.schemas import Meta

    return Response(data=receipt, meta=Meta(request_id=str(request.state.request_id)))


@router.post("/exports")
async def export_file(s: Current, data: DownloadRequest) -> Response[DownloadAddress]:
    return reply(s, await downloads.issue(s, data))


@router.get(
    "/downloads/{download_id}",
    response_class=RawResponse,
    responses={
        200: {
            "content": {"application/octet-stream": {"schema": {"type": "string", "format": "binary"}}}
        }
    },
)
async def download(request: Request, db: Db, download_id: UUID, proof: str) -> RawResponse:
    result = await downloads.redeem(runtime(request), db, download_id, proof)
    headers = {
        "Cache-Control": "private, no-store",
        "X-Content-SHA256": result.sha,
        "Content-Disposition": f'attachment; filename="{result.name}"',
    }
    if isinstance(result.source, bytes):
        return RawResponse(result.source, headers=headers, media_type=result.mime)
    if isinstance(result.source, Path):
        return FileResponse(result.source, headers=headers, media_type=result.mime)
    headers["X-Manifest-SHA256"] = headers.pop("X-Content-SHA256")
    return StreamingResponse(iter(result.source), headers=headers, media_type=result.mime)
