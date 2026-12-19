from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Query

from app.core.http import Current, Version, reply
from app.core.schemas import Done, Page, Response
from app.modules.assets import service as assets
from app.modules.assets.schemas import AssetView

from . import service
from .schemas import (
    AssignGroup,
    FocusView,
    MaterialCreate,
    MaterialEdit,
    MaterialFacets,
    MaterialFilter,
    MaterialInfo,
    MaterialKind,
    Revision,
    SlotDefinition,
)

router = APIRouter(prefix="/image", tags=["materials"])


@router.get("/materials")
async def materials(
    s: Current, filters: Annotated[MaterialFilter, Query()]
) -> Response[list[MaterialInfo]]:
    rows, total = await service.search(s, filters)
    return reply(s, rows, filters, total)


@router.get("/materials/facets")
async def facets(s: Current, kind: MaterialKind) -> Response[MaterialFacets]:
    return reply(s, await service.facets(s, kind))


@router.get("/materials/slots")
async def slots(s: Current, kind: Literal["person", "wear", "pose"]) -> Response[list[SlotDefinition]]:
    return reply(s, service.definitions(kind))


@router.post("/materials", status_code=201)
async def create(s: Current, data: MaterialCreate) -> Response[MaterialInfo]:
    return reply(s, await service.create(s, data))


@router.post("/assets/{asset_id}/portrait", status_code=201)
async def permanent(s: Current, asset_id: UUID, taskId: UUID) -> Response[AssetView]:
    return reply(s, await assets.promote_person(s, asset_id, taskId))


@router.get("/materials/views")
async def views(s: Current, filters: Annotated[MaterialFilter, Query()]) -> Response[list[FocusView]]:
    rows, total = await service.view_page(s, filters)
    return reply(s, rows, filters, total)


@router.post("/materials/people/group")
async def group(s: Current, data: AssignGroup) -> Response[Done]:
    await service.group_people(s, data.members, data.name)
    return reply(s, Done())


@router.get("/materials/{material_id}")
async def detail(
    s: Current, material_id: UUID, revisionId: UUID | None = None
) -> Response[MaterialInfo]:
    return reply(s, await service.get(s, material_id, revisionId))


@router.get("/materials/{material_id}/revisions")
async def revisions(
    s: Current, material_id: UUID, page: Annotated[Page, Query()]
) -> Response[list[Revision]]:
    rows, total = await service.history(s, material_id, page)
    return reply(s, rows, page, total)


@router.post("/materials/{material_id}/revisions", status_code=201)
async def revise(
    s: Current, material_id: UUID, version: Version, data: MaterialEdit
) -> Response[MaterialInfo]:
    return reply(s, await service.revise(s, material_id, version, data))


@router.post("/materials/{material_id}/archive")
async def archive(s: Current, material_id: UUID, version: Version) -> Response[Done]:
    await service.archive(s, material_id, version)
    return reply(s, Done())
