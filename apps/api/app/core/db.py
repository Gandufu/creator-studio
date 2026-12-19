from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from uuid import UUID

from alembic.script import ScriptDirectory
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from uuid_utils.compat import uuid7

from .config import ROOT, Settings, database_dsn


class Base(DeclarativeBase):
    """Mappings describe application fields. Alembic owns the database constraints."""


def new_id() -> UUID:
    return uuid7()


def utcnow() -> datetime:
    return datetime.now(UTC)


class Database:
    def __init__(self, config: Settings, *, schema: str | None = None) -> None:
        options = {"application_name": "creator-studio", "timezone": "UTC"}
        if schema is not None:
            if not schema.isidentifier():
                raise ValueError("Invalid schema")
            options["search_path"] = schema
        self.engine = create_async_engine(
            database_dsn(config),
            pool_pre_ping=True,
            hide_parameters=True,
            connect_args={"server_settings": options},
        )
        self.sessions = async_sessionmaker(self.engine, expire_on_commit=False)

    async def check(self) -> None:
        async with self.engine.connect() as conn:
            version = await conn.scalar(text("SHOW server_version_num"))
            if not version or int(version) // 10000 != 17:
                raise RuntimeError("需要 PostgreSQL 17")
            if not await conn.scalar(text("SELECT to_regclass('alembic_version')")):
                raise RuntimeError("尚未初始化数据库，请运行 make migrate")
            applied = (await conn.scalars(text("SELECT version_num FROM alembic_version"))).all()
            expected = ScriptDirectory(str(ROOT / "apps" / "api" / "alembic")).get_heads()
            if sorted(applied) != sorted(expected):
                raise RuntimeError("数据库与服务版本不符，请核对迁移版本")

    @asynccontextmanager
    async def transaction(self) -> AsyncIterator[AsyncSession]:
        async with self.sessions.begin() as db:
            yield db

    async def close(self) -> None:
        await self.engine.dispose()
