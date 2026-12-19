"""A proposal freezes a quote. Nothing is dispatched until a fresh web decision."""

from datetime import timedelta
from uuid import UUID

from app.core.db import new_id, utcnow
from app.core.errors import AppError, conflict, invalid, not_found
from app.core.runtime import Scope
from app.modules.auth import service as auth
from app.modules.creation import service as creation
from app.modules.creation.schemas import RunRequest

from . import service
from .models import McpCall, McpProposal
from .schemas import Decision, ProposalView


def view(s: Scope, item: McpProposal) -> ProposalView:
    expired = item.status == "pending" and item.expires_at <= utcnow()
    data = item.payload
    return ProposalView(
        proposal_id=item.id,
        status="expired" if expired else item.status,
        task_id=item.task_id,
        plan_hash=item.plan_hash,
        title=data["title"],
        instruction=data["instruction"],
        model=data["model"],
        operation=data["request"]["operation"],
        limit_minor=item.limit_minor,
        currency=item.currency,
        review_url=f"{s.rt.config.public_base_url}/studio/image?proposal={item.id}",
        expires_at=item.expires_at,
        created_at=item.created_at,
        run_id=item.run_id,
        targets=data["targets"],
    )


async def propose(s: Scope, call: McpCall, task_id: UUID, request: RunRequest) -> ProposalView:
    s.actor.require_scope("propose")
    token = await service.authorized_token(s, call.token_id, "propose", lock=True)
    task, model, frames, limit = await creation.quote(s, task_id, request)
    if not limit:
        invalid("免费任务请明确使用 free 模式")
    call.task_id = task.id
    await s.db.flush()
    item = McpProposal(
        id=new_id(),
        workspace_id=s.ws,
        task_id=task.id,
        call_id=call.id,
        plan_hash=request.plan_hash,
        limit_minor=limit,
        currency=model.currency,
        payload={
            "request": request.model_dump(mode="json", by_alias=True, exclude_none=True),
            "title": task.title,
            "instruction": task.instruction,
            "model": model.id,
            "targets": [
                {"group": f.group, "shot": f.shot, "prompt": f.final_prompt, "inputCount": len(f.inputs)}
                for f in frames
            ],
        },
        expires_at=min(utcnow() + timedelta(minutes=30), token.expires_at),
    )
    s.db.add(item)
    await s.db.flush()
    return view(s, item)


async def read(s: Scope, ident: UUID, *, lock: bool = False) -> tuple[McpProposal, McpCall]:
    item = await s.db.get(McpProposal, (s.ws, ident), with_for_update=lock, populate_existing=True)
    if not item:
        not_found()
    call = await s.db.get(McpCall, (s.ws, item.call_id))
    if not call or s.actor.token_id and s.actor.token_id != call.token_id:
        not_found()
    return item, call


async def query(s: Scope, ident: UUID, withdraw: bool) -> ProposalView:
    item, _ = await read(s, ident, lock=withdraw)
    if withdraw:
        s.actor.require_scope("propose")
        if item.status != "pending" or item.expires_at <= utcnow():
            conflict("提案已处理或已过期")
        item.status = "withdrawn"
    return view(s, item)


async def decide(s: Scope, ident: UUID, data: Decision) -> ProposalView:
    s.actor.require_web()
    s.actor.require_write()
    item, call = await read(s, ident, lock=True)
    if item.plan_hash != data.plan_hash:
        conflict("提案已更新")
    if data.action == "approve" and (
        item.limit_minor != data.confirmed_minor or item.currency != data.currency
    ):
        raise AppError("HUMAN_CONFIRMATION_REQUIRED", "请确认本次金额与币种", 403)
    if data.action == "approve" and item.status == "approved":
        return view(s, item)
    if item.status != "pending" or item.expires_at <= utcnow():
        conflict("提案已处理或已过期")
    if data.action != "reject":
        await service.authorized_token(s, call.token_id, "propose", lock=True)
        request = RunRequest.model_validate(item.payload["request"])
        if data.action == "approve":
            request.confirmed_minor = item.limit_minor
            request.currency = item.currency
            run = await creation.submit(
                s, item.task_id, request, "proposal:" + str(ident), proposal=ident
            )
            item.run_id = run.run_id
            call.run_id = run.run_id
        else:
            await creation.quote(s, item.task_id, request)
    item.status = {"reject": "rejected", "adopt": "adopted", "approve": "approved"}[data.action]
    item.reviewed_at = utcnow()
    item.reviewed_by = s.user
    auth.audit(s, "proposal." + item.status, "proposal", ident)
    await s.db.flush()
    return view(s, item)
