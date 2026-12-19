import hashlib
from io import BytesIO

import httpx
import pytest
from fastapi import FastAPI
from PIL import Image

from app.core.errors import AppError
from app.core.runtime import Runtime
from app.modules.drive.service import run_one
from app.providers.drive import DRIVE_CHUNK, DriveError, GoogleDrive

ROOT = "/api/v1/drive"
ASSETS = "/api/v1/image/assets"


def png(color: str = "navy", width: int = 100, height: int = 80) -> bytes:
    buffer = BytesIO()
    Image.new("RGB", (width, height), color=color).save(buffer, format="PNG")
    return buffer.getvalue()


async def put_image(client: httpx.AsyncClient, raw: bytes, **params) -> dict:
    resp = await client.post(ASSETS, params=params, files={"file": ("sample.png", raw, "image/png")})
    assert resp.status_code == 201, resp.text
    return resp.json()["data"]


async def connect(client: httpx.AsyncClient) -> None:
    url = (await client.post(ROOT + "/oauth/start")).json()["data"]["url"]
    res = await client.get(url)
    assert res.status_code == 303 and res.headers["location"].endswith("connected"), res.text
    assert (await client.get(url)).headers["location"].endswith("failed")
    folders = await client.post(ROOT + "/folders", json={"name": "Studio QA"})
    assert folders.status_code == 201, folders.text
    folder_id = folders.json()["data"]["id"]
    assert (
        await client.put(ROOT + "/destination", json={"folderId": folder_id, "confirmed": True})
    ).is_success
    assert (await client.put(ROOT + "/auto-sync", json={"enabled": True})).status_code == 422
    ok = await client.put(ROOT + "/auto-sync", json={"enabled": True, "confirmed": True})
    assert ok.is_success, ok.text


async def test_upload_and_range(client: httpx.AsyncClient, app: FastAPI):
    raw = png()
    one = await put_image(client, raw)
    two = await put_image(client, raw, purpose="return")
    assert one["id"] != two["id"] and one["sha256"] == two["sha256"] == hashlib.sha256(raw).hexdigest()
    response = await client.get(one["contentUrl"], headers={"Range": "bytes=5-19"})
    assert response.status_code == 206 and response.content == raw[5:20]
    assert (
        await client.get(one["contentUrl"], headers={"If-None-Match": response.headers["etag"]})
    ).status_code == 304
    thumb = await client.get(one["contentUrl"] + "?edge=256")
    assert thumb.headers["Content-Type"] == "image/webp"
    assert (await client.post(ASSETS, files={"file": ("bad.jpg", raw, "image/jpeg")})).status_code == 415
    assert (await client.post(ASSETS, files={"file": ("bad.png", b"", "image/png")})).status_code == 422
    assert (
        await client.post(ASSETS, files={"file": ("bad.png", b"hello", "image/png")})
    ).status_code == 415
    rt = app.state.runtime
    rt.storage.limit = 80
    assert (await client.post(ASSETS, files={"file": ("huge.png", raw, "image/png")})).status_code == 413
    assert not list((rt.storage.root / "incoming").iterdir())


async def test_drive_pending_and_verified(client: httpx.AsyncClient, app: FastAPI):
    rt: Runtime = app.state.runtime
    assert rt.local_user
    raw = png()
    await connect(client)
    asset = await put_image(client, raw)
    assert (await client.get(ROOT + "/connection")).json()["data"]["unsynced"] == 1
    assert await run_one(rt, rt.local_user.workspace_id)
    jobs = (await client.get(ROOT + "/jobs")).json()["data"]
    assert len(jobs) == 1 and jobs[0]["state"] == "verified", jobs
    assert not await run_one(rt, rt.local_user.workspace_id)
    local = next(rt.storage.root.glob("*/??/" + asset["sha256"]))
    local.unlink()
    assert (await client.get(asset["contentUrl"])).content == raw
    assert local.read_bytes() == raw
    remote = rt.storage.root / "test-drive" / jobs[0]["remoteId"]
    local.unlink()
    remote.write_bytes(png("red"))
    assert (await client.get(asset["contentUrl"])).status_code == 409
    assert not local.exists()
    assert (await client.post(ROOT + "/disconnect?confirmed=yes")).is_success
    assert remote.exists()


async def test_drive_pause_retry_and_backfill(client: httpx.AsyncClient, app: FastAPI, monkeypatch):
    rt: Runtime = app.state.runtime
    assert rt.local_user and rt.providers.sandbox
    ws = rt.local_user.workspace_id
    await put_image(client, png())
    await connect(client)
    assert not await run_one(rt, ws)
    for enabled, backfill in [(False, False), (True, True), (False, False)]:
        result = await client.put(
            ROOT + "/auto-sync", json={"enabled": enabled, "confirmed": True, "backfill": backfill}
        )
        assert result.is_success, result.text
    assert not await run_one(rt, ws)
    assert (
        await client.put(
            ROOT + "/auto-sync", json={"enabled": True, "confirmed": True, "backfill": True}
        )
    ).is_success
    original = rt.providers.sandbox.transfer

    async def lost(*args):
        await original(*args)
        raise DriveError("DRIVE_NETWORK", "lost", retry=True)

    monkeypatch.setattr(rt.providers.sandbox, "transfer", lost)
    assert await run_one(rt, ws)
    first = (await client.get(ROOT + "/jobs")).json()["data"][0]
    assert first["state"] == "retrying", first
    monkeypatch.setattr(rt.providers.sandbox, "transfer", original)
    assert (await client.post(ROOT + f"/jobs/{first['id']}/retry")).is_success
    assert await run_one(rt, ws)
    after = (await client.get(ROOT + "/jobs")).json()["data"]
    assert len(after) == 1 and after[0]["state"] == "verified"
    assert len([p for p in rt.providers.sandbox.root.iterdir() if not p.suffix]) == 1


async def test_drive_resume_after_confirmed_chunk(client: httpx.AsyncClient, app: FastAPI, monkeypatch):
    rt: Runtime = app.state.runtime
    assert rt.local_user and rt.providers.sandbox
    ws = rt.local_user.workspace_id
    await connect(client)
    raw = png("teal") + b"\0" * DRIVE_CHUNK
    await put_image(client, raw)
    sent = []
    transfer = rt.providers.sandbox.transfer

    async def interrupted(session, total, offset, chunk):
        if chunk:
            sent.append(offset)
        if len(sent) == 2 and chunk:
            raise DriveError("DRIVE_NETWORK", "lost", retry=True)
        return await transfer(session, total, offset, chunk)

    monkeypatch.setattr(rt.providers.sandbox, "transfer", interrupted)
    assert await run_one(rt, ws)
    job = (await client.get(ROOT + "/jobs")).json()["data"][0]
    assert job["state"] == "retrying" and job["confirmed"] == DRIVE_CHUNK, job
    assert (await client.post(ROOT + f"/jobs/{job['id']}/retry")).is_success
    await run_one(rt, ws)
    assert sent == [0, DRIVE_CHUNK, DRIVE_CHUNK]
    assert (await client.get(ROOT + "/jobs")).json()["data"][0]["state"] == "verified"


async def test_google_drive_protocol():
    async def handler(request: httpx.Request):
        assert request.headers.get("Content-Range") == "bytes */30"
        return httpx.Response(308, headers={"Range": "bytes=0-17"})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        client = GoogleDrive(http, "test")
        assert (
            await client.transfer(
                "https://www.googleapis.com/upload/drive/v3/files?upload_id=abc", 30, 0, None
            )
            == 18
        )
        with pytest.raises(AppError):
            await client.transfer("https://other.invalid/upload/drive/v3/files", 30, 0, None)
