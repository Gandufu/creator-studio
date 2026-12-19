"""Tests own only a randomly named schema of an explicitly isolated PG17 test database."""

import os
import secrets
from collections.abc import AsyncIterator, Iterator
from contextlib import contextmanager
from pathlib import Path

import httpx
import pytest
from alembic.config import Config
from asgi_lifespan import LifespanManager
from fastapi import FastAPI
from sqlalchemy import create_engine
from sqlalchemy.engine import URL, make_url

from alembic import command
from app.core.config import ROOT, Settings
from app.main import create_app


@pytest.fixture(scope="session")
def test_url() -> URL:
    url = os.getenv("DATABASE_URL_TEST")
    if not url:
        pytest.fail("请通过 DATABASE_URL_TEST 指定独立 PostgreSQL 17 测试库")
    parsed = make_url(url)
    if parsed.get_backend_name() != "postgresql" or not parsed.database or "test" not in parsed.database:
        pytest.fail("PostgreSQL 测试库的名称须含 test")
    if os.getenv("DATABASE_URL") and make_url(os.environ["DATABASE_URL"]).database == parsed.database:
        pytest.fail("测试库不得与运行库相同")
    return parsed.set(drivername="postgresql+psycopg")


@contextmanager
def namespace(url: URL) -> Iterator[tuple[str, Config]]:
    name = "qa_" + secrets.token_hex(8)
    cfg = Config(str(ROOT / "apps/api/alembic.ini"))
    cfg.attributes.update(url=url, schema=name)
    engine = create_engine(url, hide_parameters=True)
    try:
        with engine.begin() as conn:
            assert conn.dialect.server_version_info and conn.dialect.server_version_info[0] == 17
            conn.exec_driver_sql(f'CREATE SCHEMA "{name}"')
        try:
            yield name, cfg
        finally:
            with engine.begin() as conn:
                conn.exec_driver_sql(f'DROP SCHEMA "{name}" CASCADE')
    finally:
        engine.dispose()


@pytest.fixture
def schema(test_url: URL) -> Iterator[str]:
    with namespace(test_url) as (name, cfg):
        command.upgrade(cfg, "head")
        yield name


@pytest.fixture
def config(test_url: URL, tmp_path: Path) -> Settings:
    return Settings.model_validate(
        dict(
            database_url=test_url.render_as_string(hide_password=False),
            app_mode="local",
            host="127.0.0.1",
            public_base_url="http://127.0.0.1:4390",
            cas_root=tmp_path / "cas",
            app_encryption_key=secrets.token_hex(32),
            app_signing_secret=secrets.token_hex(32),
            enable_mock_providers=True,
            storage_driver="local-cas",
        )
    )


@pytest.fixture
async def app(config: Settings, schema: str) -> AsyncIterator[FastAPI]:
    application = create_app(config, schema=schema, run_workers=False)
    async with LifespanManager(application):
        yield application


def http(app: FastAPI) -> httpx.AsyncClient:
    origin = app.state.runtime.config.public_base_url
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url=origin, headers={"Origin": origin}
    )


@pytest.fixture
async def client(app: FastAPI) -> AsyncIterator[httpx.AsyncClient]:
    async with http(app) as browser:
        me = await browser.get("/api/v1/auth/me")
        assert me.status_code == 200, me.text
        browser.headers["X-CSRF-Token"] = me.json()["data"]["csrfToken"]
        yield browser


async def token(client: httpx.AsyncClient, **changes) -> dict:
    response = await client.post(
        "/api/v1/mcp/tokens",
        json={"label": "QA", "scopes": ["read", "ingest", "local_exec", "propose"], **changes},
    )
    assert response.status_code == 201, response.text
    return response.json()["data"]
