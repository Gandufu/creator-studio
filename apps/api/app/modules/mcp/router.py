from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query
from fastapi.responses import Response as RawResponse

from app.core.http import Current, reply
from app.core.schemas import Done, Page, Response

from . import bundle, repo, service
from . import proposals as proposal_service
from .contracts import RESOURCES, TOOLS
from .schemas import (
    CallView,
    Catalog,
    Decision,
    Issued,
    IssueToken,
    ProposalView,
    Selection,
    TokenView,
    ToolInfo,
)

router = APIRouter(prefix="/mcp", tags=["mcp"])


@router.get("/tokens")
async def tokens(s: Current, page: Annotated[Page, Query()]) -> Response[list[TokenView]]:
    data, total = await service.tokens(s, page)
    return reply(s, data, page, total)


@router.post("/tokens", status_code=201)
async def issue(s: Current, data: IssueToken) -> Response[Issued]:
    return reply(s, await service.issue(s, data))


@router.post("/tokens/{token_id}/revoke")
async def revoke(s: Current, token_id: UUID) -> Response[Done]:
    await service.revoke(s, token_id)
    return reply(s, Done())


@router.get("/calls")
async def calls(s: Current, page: Annotated[Page, Query()]) -> Response[list[CallView]]:
    data, total = await service.calls(s, page)
    return reply(s, data, page, total)


@router.put("/selection")
async def select_node(s: Current, node: Selection) -> Response[Done]:
    await service.set_selection(s, node)
    return reply(s, Done())


@router.delete("/selection")
async def clear_selection(s: Current) -> Response[Done]:
    await service.set_selection(s, None)
    return reply(s, Done())


@router.get(
    "/skill",
    response_class=RawResponse,
    responses={
        200: {"content": {"application/zip": {"schema": {"type": "string", "format": "binary"}}}}
    },
)
def download_skill(s: Current) -> RawResponse:
    s.actor.require_web()
    return RawResponse(
        bundle.package(),
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{bundle.SKILL}.zip"'},
    )


@router.get("/catalog")
async def catalog(s: Current) -> Response[Catalog]:
    return reply(
        s,
        Catalog(
            endpoint=s.rt.config.public_base_url + "/mcp",
            tools=[ToolInfo(name=t.name, description=t.description or "") for t in TOOLS],
            resources=list(RESOURCES),
        ),
    )


@router.get("/proposals")
async def proposals(
    s: Current,
    status: str | None = None,
    proposalId: UUID | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    pageSize: Annotated[int, Query(ge=1, le=100)] = 12,
) -> Response[list[ProposalView]]:
    s.actor.require_web()
    paging = Page(page=page, page_size=pageSize)
    items, total = await repo.proposals(s, paging, status=status, ident=proposalId)
    return reply(s, [proposal_service.view(s, x) for x in items], paging, total)


@router.post("/proposals/{proposal_id}/decision")
async def decide(s: Current, proposal_id: UUID, data: Decision) -> Response[ProposalView]:
    return reply(s, await proposal_service.decide(s, proposal_id, data))
