import secrets

import httpx
import pytest
from asgi_lifespan import LifespanManager
from cryptography.exceptions import InvalidTag

from app.core.config import Settings
from app.core.crypto import Secrets
from app.core.errors import AppError
from app.main import create_app
from app.modules.auth.service import create_owner

from .conftest import http, token


async def test_local_boundary(client: httpx.AsyncClient):
    me = (await client.get("/api/v1/auth/me")).json()["data"]
    assert me["role"] == "owner" and me["mode"] == "local"
    for headers, status in [
        ({"origin": "https://another.invalid"}, 403),
        ({"host": "bad.invalid"}, 400),
        ({"X-CSRF-Token": ""}, 403),
    ]:
        res = await client.post("/api/v1/mcp/tokens", headers=headers, json={"label": "forbidden"})
        assert res.status_code == status
    assert (await client.post("/mcp")).status_code == 401
    assert (
        await client.post("/api/v1/mcp/tokens", json={"label": "QA", "scopes": ["paid_exec"]})
    ).status_code == 422
    assert (await client.get("/api/v1/mcp/tokens")).json()["data"] == []


async def test_server_login(config: Settings, schema: str):
    cfg = Settings.model_validate(
        {**config.model_dump(), "app_mode": "server", "public_base_url": "https://studio.example"}
    )
    app = create_app(cfg, schema=schema, run_workers=False)
    password = secrets.token_urlsafe(20)
    async with LifespanManager(app), http(app) as client:
        async with app.state.runtime.db.transaction() as db:
            await create_owner(db, "alpha@example.invalid", "甲", password)
            await create_owner(db, "beta@example.invalid", "乙", password)
        assert (await client.get("/api/v1/auth/me")).status_code == 401
        for name in ("alpha", "beta"):
            login = await client.post(
                "/api/v1/auth/login", json={"email": f"{name}@example.invalid", "password": password}
            )
            assert login.status_code == 200, login.text
            assert all(v in login.headers["set-cookie"] for v in ("Secure", "SameSite=lax", "HttpOnly"))
            client.headers["X-CSRF-Token"] = login.json()["data"]["csrfToken"]
            assert not (await client.get("/api/v1/mcp/tokens")).json()["data"]
            secret = await token(client)
            assert secret["token"] not in (await client.get("/api/v1/mcp/tokens")).text
            assert (await client.post("/api/v1/auth/logout")).status_code == 200
            assert (await client.get("/api/v1/auth/me")).status_code == 401


def test_crypto(config: Settings):
    box = Secrets(config)
    ciphertext = box.seal("sample", "a")
    assert ciphertext != box.seal("sample", "a")
    assert box.open(ciphertext, "a") == "sample"
    with pytest.raises(InvalidTag):
        box.open(ciphertext, "b")
    with pytest.raises(AppError):
        box.verify("download", box.sign("upload", {}))
    with pytest.raises(AppError):
        box.verify("download", box.sign("download", {}, ttl=-1))
