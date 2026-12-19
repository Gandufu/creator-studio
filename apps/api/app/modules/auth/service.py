import json
import secrets
from datetime import timedelta
from typing import Any
from uuid import UUID

from anyio import to_thread
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crypto import canonical, digest
from app.core.db import new_id, utcnow
from app.core.errors import AppError, forbidden, unauthenticated
from app.core.runtime import Actor, Runtime, Scope

from . import repo
from .models import AuditLog, User, UserSession, Workspace, WorkspaceMember
from .schemas import Identity, Login

COOKIE = "__Host-studio"
LOCAL_EMAIL = "owner@local.invalid"
hasher = PasswordHasher()


def audit(s: Scope, action: str, resource_type: str, resource_id: UUID, **details: Any) -> None:
    s.db.add(
        AuditLog(
            id=new_id(),
            workspace_id=s.ws,
            user_id=s.user,
            actor_type=s.actor.kind,
            request_id=s.request_id,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            details=details,
        )
    )


async def consume_once(s: Scope, ident: UUID, kind: str, resource_id: UUID) -> None:
    if not await repo.consume_once(s, ident, kind, resource_id):
        raise AppError("ALREADY_REDEEMED", "凭证已使用", 409)


async def create_owner(
    db: AsyncSession, email: str, workspace: str, password: str | None = None
) -> Actor:
    name = email.strip().lower()
    if not workspace.strip() or "@" not in name or (password is None) != (name == LOCAL_EMAIL):
        raise ValueError("账号或工作区名称无效")
    if password is not None and not 12 <= len(password) <= 1024:
        raise ValueError("密码长度须在 12 到 1024 字符之间")
    if await repo.user_by_email(db, name):
        raise ValueError("账号已存在")
    secret = await to_thread.run_sync(hasher.hash, password) if password else "!local"
    ws = Workspace(id=new_id(), name=workspace.strip())
    user = User(id=new_id(), email=name, password_hash=secret)
    db.add_all([ws, user])
    await db.flush()
    db.add(WorkspaceMember(workspace_id=ws.id, user_id=user.id, role="owner"))
    await db.flush()
    return Actor(ws.id, user.id, "owner")


async def load_local(rt: Runtime) -> Actor:
    if not rt.config.local:
        forbidden()
    async with rt.db.transaction() as db:
        await db.execute(text("SELECT pg_advisory_xact_lock(hashtext('studio-local-owner'))"))
        user = await repo.user_by_email(db, LOCAL_EMAIL)
        if not user:
            return await create_owner(db, LOCAL_EMAIL, "本机工作区")
        membership = await repo.first_membership(db, user.id)
        if user.password_hash != "!local" or not membership or membership.role != "owner":
            forbidden()
        return Actor(membership.workspace_id, user.id, membership.role)


async def validated_actor(db: AsyncSession, ws: UUID, user_id: UUID) -> Actor:
    row = await repo.member(db, ws, user_id)
    if row is None:
        unauthenticated()
    return Actor(ws, user_id, row.role)


def _verify(password: str, encoded: str | None) -> bool:
    if not encoded or encoded == "!local":
        # Do comparable work even for nonexistent accounts.
        hasher.hash(password)
        return False
    try:
        return hasher.verify(encoded, password)
    except (InvalidHashError, VerificationError):
        return False


async def login(rt: Runtime, db: AsyncSession, data: Login) -> tuple[Actor, str]:
    if rt.config.local:
        forbidden()
    user = await repo.user_by_email(db, data.email.strip())
    verified = await to_thread.run_sync(
        _verify, data.password.get_secret_value(), user.password_hash if user else None
    )
    if not user or not verified:
        raise AppError("LOGIN_FAILED", "邮箱或密码错误", 401)
    match = (
        await repo.member(db, data.workspace_id, user.id)
        if data.workspace_id
        else await repo.first_membership(db, user.id)
    )
    if not match:
        unauthenticated()
    raw = secrets.token_urlsafe(32)
    db.add(
        UserSession(
            id=new_id(),
            workspace_id=match.workspace_id,
            user_id=user.id,
            token_hash=digest(raw),
            expires_at=utcnow() + timedelta(hours=12),
        )
    )
    return Actor(match.workspace_id, user.id, match.role), raw


async def web_actor(rt: Runtime, db: AsyncSession, cookie: str) -> Actor:
    if rt.config.local and rt.local_user:
        user = rt.local_user
        return await validated_actor(db, user.workspace_id, user.user_id)
    if cookie and not rt.config.local:
        session = await repo.load_session(db, digest(cookie))
        if session:
            return await validated_actor(db, session.workspace_id, session.user_id)
    unauthenticated()


def csrf(rt: Runtime, actor: Actor, cookie: str) -> str:
    return rt.secrets.signature("browser", f"{actor.workspace_id}:{actor.user_id}:{cookie}")


async def identity(s: Scope, cookie: str) -> Identity:
    user = await s.db.get(User, s.user)
    workspace = await s.db.get(Workspace, s.ws)
    if not user or not workspace:
        unauthenticated()
    return Identity(
        user_id=s.user,
        email=user.email,
        workspace_id=s.ws,
        workspace=workspace.name,
        role=s.actor.role,
        mode=s.rt.config.app_mode,
        csrf_token=csrf(s.rt, s.actor, cookie),
        demo=s.rt.config.enable_mock_providers,
    )


async def logout(s: Scope, cookie: str) -> None:
    if cookie:
        await repo.revoke(s, digest(cookie))
        audit(s, "session.revoked", "user", s.user)


async def put_credentials(s: Scope, provider: str, values: dict[str, Any]) -> None:
    s.actor.require_web(owner=True)
    cipher = s.rt.secrets.seal(canonical(values), f"credential:{s.ws}:{provider}")
    ident = await repo.persist_credential(s, provider, cipher)
    audit(s, "credential.updated", "provider", ident, provider=provider)


async def credentials(s: Scope, provider: str) -> dict[str, Any]:
    row = await repo.active_credential(s, provider)
    if not row:
        return {}
    return json.loads(s.rt.secrets.open(row.secret_encrypted, f"credential:{s.ws}:{provider}"))


async def workspace_ids(rt: Runtime) -> list[UUID]:
    if rt.config.local and rt.local_user:
        return [rt.local_user.workspace_id]
    from sqlalchemy import select

    async with rt.db.transaction() as db:
        return list(await db.scalars(select(Workspace.id).order_by(Workspace.id)))
