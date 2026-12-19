from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import new_id, utcnow
from app.core.runtime import Scope

from .models import AuditLog, ProviderCredential, User, UserSession, WorkspaceMember


async def user_by_email(db: AsyncSession, email: str) -> User | None:
    return await db.scalar(
        select(User).where(func.lower(User.email) == email.lower(), User.disabled_at.is_(None))
    )


async def member(db: AsyncSession, workspace_id: UUID, user_id: UUID) -> WorkspaceMember | None:
    return await db.scalar(
        select(WorkspaceMember)
        .join(User, User.id == WorkspaceMember.user_id)
        .where(
            WorkspaceMember.workspace_id == workspace_id,
            WorkspaceMember.user_id == user_id,
            WorkspaceMember.disabled_at.is_(None),
            User.disabled_at.is_(None),
        )
    )


async def first_membership(db: AsyncSession, user_id: UUID) -> WorkspaceMember | None:
    # Before login the user has no active workspace. Select only their own memberships.
    return await db.scalar(
        select(WorkspaceMember)
        .where(WorkspaceMember.user_id == user_id, WorkspaceMember.disabled_at.is_(None))
        .order_by(WorkspaceMember.created_at, WorkspaceMember.workspace_id)
        .limit(1)
    )


async def load_session(db: AsyncSession, token_hash: bytes) -> UserSession | None:
    return await db.scalar(
        select(UserSession).where(
            UserSession.token_hash == token_hash,
            UserSession.revoked_at.is_(None),
            UserSession.expires_at > func.now(),
        )
    )


async def revoke(scope: Scope, session_hash: bytes) -> None:
    await scope.db.execute(
        update(UserSession)
        .where(
            UserSession.workspace_id == scope.ws,
            UserSession.user_id == scope.user,
            UserSession.token_hash == session_hash,
        )
        .values(revoked_at=utcnow())
    )


async def active_credential(s: Scope, provider: str) -> ProviderCredential | None:
    return await s.db.scalar(
        select(ProviderCredential).where(
            ProviderCredential.workspace_id == s.ws,
            ProviderCredential.provider == provider,
            ProviderCredential.owner_id.is_(None),
            ProviderCredential.revoked_at.is_(None),
        )
    )


async def persist_credential(s: Scope, provider: str, encrypted: str) -> UUID:
    stmt = insert(ProviderCredential).values(
        workspace_id=s.ws, id=new_id(), provider=provider, secret_encrypted=encrypted
    )
    stmt = stmt.on_conflict_do_update(
        index_elements=["workspace_id", "provider", "owner_id"],
        index_where=ProviderCredential.revoked_at.is_(None),
        set_={"secret_encrypted": encrypted, "updated_at": func.now()},
    )
    return (await s.db.execute(stmt.returning(ProviderCredential.id))).scalar_one()


async def consume_once(s: Scope, ident: UUID, kind: str, resource_id: UUID) -> bool:
    stmt = insert(AuditLog).values(
        workspace_id=s.ws,
        id=ident,
        actor_type=s.actor.kind,
        user_id=s.user,
        request_id=s.request_id,
        action=kind,
        resource_type="receipt",
        resource_id=resource_id,
    )
    return (await s.db.scalar(stmt.on_conflict_do_nothing().returning(AuditLog.id))) is not None
