from dataclasses import dataclass, field
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from .config import Settings
from .crypto import Secrets
from .db import Database, new_id
from .errors import AppError, forbidden


@dataclass(frozen=True, slots=True)
class Actor:
    workspace_id: UUID
    user_id: UUID
    role: str
    token_id: UUID | None = None
    scopes: frozenset[str] = frozenset()
    system: bool = False

    @property
    def kind(self) -> str:
        if self.system:
            return "system"
        return "ai" if self.token_id else "user"

    def require_web(self, *, owner: bool = False) -> None:
        if self.kind != "user":
            raise AppError("HUMAN_CONFIRMATION_REQUIRED", "请在网页中确认", 403)
        if owner and self.role != "owner":
            forbidden()

    def require_write(self) -> None:
        if self.role not in {"owner", "admin", "editor"}:
            forbidden()

    def require_scope(self, scope: str) -> None:
        if not self.token_id or scope not in self.scopes:
            forbidden()
        if scope != "read":
            self.require_write()


class Runtime:
    def __init__(self, config: Settings, *, schema: str | None = None):
        self.config = config
        self.db = Database(config, schema=schema)
        self.secrets = Secrets(config)
        from app.storage.cas import BlobStorage

        self.storage = BlobStorage(config)
        from app.providers.registry import ProviderRegistry

        self.providers = ProviderRegistry(config)
        self.local_user: Actor | None = None


@dataclass(slots=True)
class Scope:
    rt: Runtime
    db: AsyncSession
    actor: Actor
    request_id: UUID = field(default_factory=new_id)

    @property
    def ws(self) -> UUID:
        return self.actor.workspace_id

    @property
    def user(self) -> UUID:
        return self.actor.user_id
