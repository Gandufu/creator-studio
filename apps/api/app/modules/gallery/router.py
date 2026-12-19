from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query

from app.core.http import Current, Version, reply
from app.core.schemas import Response
from app.modules.creation.schemas import TaskDetail
from app.modules.materials.schemas import MaterialInfo

from . import service
from .schemas import AlbumCard, AlbumDetail, AlbumEdit, AlbumFilter, Facets, ImportAlbum, Reuse, Template

router = APIRouter(prefix="/image/albums", tags=["gallery"])


@router.get("")
async def albums(s: Current, filters: Annotated[AlbumFilter, Query()]) -> Response[list[AlbumCard]]:
    rows, total = await service.page(s, filters)
    return reply(s, rows, filters, total)


@router.get("/facets")
async def facets(s: Current) -> Response[Facets]:
    return reply(s, await service.facets(s))


@router.post("/import", status_code=201)
async def ingest(s: Current, data: ImportAlbum) -> Response[AlbumDetail]:
    return reply(s, await service.ingest(s, data))


@router.get("/{album_id}")
async def get(s: Current, album_id: UUID) -> Response[AlbumDetail]:
    return reply(s, await service.get(s, album_id))


@router.patch("/{album_id}")
async def update(s: Current, album_id: UUID, version: Version, data: AlbumEdit) -> Response[AlbumDetail]:
    return reply(s, await service.edit(s, album_id, version, data))


@router.post("/{album_id}/reuse")
async def reuse(s: Current, album_id: UUID, data: Reuse) -> Response[TaskDetail]:
    return reply(s, await service.reuse(s, album_id, data))


@router.post("/{album_id}/template", status_code=201)
async def template(s: Current, album_id: UUID, data: Template) -> Response[MaterialInfo]:
    return reply(s, await service.template(s, album_id, data))
