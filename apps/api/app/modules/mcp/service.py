import secrets
from datetime import timedelta
from typing import Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crypto import digest
from app.core.db import new_id, utcnow
from app.core.errors import AppError, not_found, unauthenticated
from app.core.runtime import Actor, Scope
from app.core.schemas import Page
from app.modules.auth import service as auth

from . import repo
from .models import ActiveCanvasSelection, McpToken
from .schemas import CallView, Issued, IssueToken, Selection, TokenView


async def authenticate(db: AsyncSession, raw: str, *, lock: bool = False) -> Actor:
    if not raw.startswith("cs_pat_") or len(raw) > 128:
        unauthenticated()
    token = await repo.by_hash(db, digest(raw), lock=lock)
    if not token:
        unauthenticated()
    member = await auth.validated_actor(db, token.workspace_id, token.owner_id)
    return Actor(member.workspace_id, member.user_id, member.role, token.id, frozenset(token.scopes))


async def issue(s: Scope, data: IssueToken) -> Issued:
    s.actor.require_web(owner=True)
    raw = "cs_pat_" + secrets.token_urlsafe(36)
    now = utcnow()
    row = McpToken(
        workspace_id=s.ws,
        id=new_id(),
        owner_id=s.user,
        label=data.label.strip(),
        prefix=raw[:13],
        token_hash=digest(raw),
        scopes=data.scopes,
        currency=data.currency,
        daily_limit_minor=data.daily_limit_minor,
        daily_call_limit=data.daily_call_limit,
        created_at=now,
        expires_at=now + timedelta(days=data.days),
    )
    s.db.add(row)
    await s.db.flush()
    auth.audit(s, "mcp.issued", "mcp_token", row.id, scopes=data.scopes, prefix=row.prefix)
    return Issued(token=raw, info=TokenView.model_validate(row, from_attributes=True))


async def revoke(s: Scope, ident: UUID) -> None:
    s.actor.require_web(owner=True)
    row = await repo.token_for_update(s, ident)
    if not row:
        not_found()
    if not row.revoked_at:
        row.revoked_at = utcnow()
        auth.audit(s, "mcp.revoked", "mcp_token", row.id, prefix=row.prefix)


async def tokens(s: Scope, page: Page) -> tuple[list[TokenView], int]:
    s.actor.require_web(owner=True)
    rows, n = await repo.tokens(s, page)
    return [TokenView.model_validate(r, from_attributes=True) for r in rows], n


async def calls(s: Scope, page: Page) -> tuple[list[CallView], int]:
    s.actor.require_web(owner=True)
    rows, n = await repo.calls(s, page)
    labels = await repo.run_labels(s, {r.run_id for r, _ in rows if r.run_id})
    return [
        CallView(
            id=r.id,
            tool=r.tool,
            title=labels[r.run_id][3] if r.run_id and r.run_id in labels else None,
            group_ids=labels[r.run_id][4] if r.run_id and r.run_id in labels else [],
            currency=labels[r.run_id][1] if r.run_id and r.run_id in labels else None,
            limit_minor=labels[r.run_id][2] if r.run_id and r.run_id in labels else None,
            charged_minor=labels[r.run_id].charge if r.run_id and r.run_id in labels else None,
            prefix=prefix,
            status=r.status,
            task_id=r.task_id,
            run_id=r.run_id,
            created_at=r.created_at,
            skill_version=r.skill_version,
        )
        for r, prefix in rows
    ], n


async def set_selection(s: Scope, node: Selection | None) -> None:
    s.actor.require_web()
    item = None
    if node:
        from .selection import validate_node

        await validate_node(s, node)
        item = ActiveCanvasSelection(
            node_id=node.node_id,
            task_id=node.task_id,
            selection=node.model_dump(mode="json", by_alias=True),
            expires_at=utcnow() + timedelta(minutes=10),
        )
    await repo.replace_selection(s, item)


async def selection(s: Scope) -> dict[str, Any]:
    item = await s.db.get(ActiveCanvasSelection, (s.ws, s.user))
    return item.selection if item and item.expires_at > utcnow() else {}


async def authorized_token(s: Scope, ident: UUID, permission: str, *, lock: bool = False) -> McpToken:
    token = await repo.token_for_update(s, ident) if lock else await s.db.get(McpToken, (s.ws, ident))
    if not token or token.revoked_at or token.expires_at <= utcnow() or permission not in token.scopes:
        raise AppError("TOKEN_INACTIVE", "调用授权已失效", 403)
    actor = await auth.validated_actor(s.db, s.ws, token.owner_id)
    if permission != "read":
        actor.require_write()
    return token


async def budget_reservation(
    s: Scope, token_id: UUID, run_id: UUID, job_id: UUID, attempt_id: UUID, ref: str
) -> None:
    from .models import McpBudgetLedger

    s.db.add(
        McpBudgetLedger(
            workspace_id=s.ws,
            token_id=token_id,
            run_id=run_id,
            job_id=job_id,
            attempt_id=attempt_id,
            idempotency_ref=ref,
        )
    )
    await s.db.flush()
