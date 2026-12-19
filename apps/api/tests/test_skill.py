"""Install the client in an empty directory and connect to a real loopback HTTP server."""

import asyncio
import json
import os
import socket
import sys
from contextlib import asynccontextmanager
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

import httpx
import pytest
import uvicorn

from app.core.config import Settings
from app.main import create_app

from .conftest import token
from .test_execution import new_task
from .test_proposals import mcp_client, tool
from .test_storage import png


@pytest.fixture
async def installed(client, tmp_path: Path) -> Path:
    result = await client.get("/api/v1/mcp/skill")
    assert result.status_code == 200 and result.headers["content-type"] == "application/zip"
    root = tmp_path / ".agents" / "skills"
    with ZipFile(BytesIO(result.content)) as archive:
        assert "image-creation/SKILL.md" in archive.namelist()
        assert "image-creation/references/clients.md" in archive.namelist()
        for entry in archive.namelist():
            assert entry.startswith("image-creation/") and ".." not in entry
            assert Path(entry).suffix in {".py", ".md", ".yaml"}
            assert b"proof=" not in archive.read(entry)
        archive.extractall(root)
    return root / "image-creation"


async def client_script(installed: Path, script: str, *args: str, env: dict | None = None) -> dict:
    proc = await asyncio.create_subprocess_exec(
        sys.executable,
        str(installed / "scripts" / script),
        *args,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
        cwd=installed,
        env={"PYTHONUTF8": "1", "PATH": os.defpath, **(env or {})},
    )
    stdout, stderr = await asyncio.wait_for(proc.communicate(), timeout=35)
    if proc.returncode != 0:
        import re

        summary = re.findall(r"\b\w+(?:Error|Exception|Exit)\b", stderr.decode())
        raise AssertionError(f"client failed with code {proc.returncode} {summary[-5:]}")
    assert b"cs_pat_" not in stdout + stderr and b"proof=" not in stdout + stderr
    return json.loads(stdout)


@asynccontextmanager
async def serving(config: Settings, schema: str):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
        origin = f"http://127.0.0.1:{port}"
        app = create_app(
            config.model_copy(update={"port": port, "public_base_url": origin}), schema=schema
        )
        server = uvicorn.Server(
            uvicorn.Config(
                app,
                log_config=None,
                access_log=False,
                proxy_headers=False,
                ws="none",
                timeout_graceful_shutdown=3,
            )
        )
        runner = asyncio.create_task(server.serve(sockets=[sock]))
        try:
            async with asyncio.timeout(12):
                while not server.started:
                    if runner.done():
                        await runner
                        raise RuntimeError("test server unavailable")
                    await asyncio.sleep(0.05)
            async with httpx.AsyncClient(
                base_url=origin, headers={"Origin": origin}, trust_env=False
            ) as client:
                me = (await client.get("/api/v1/auth/me")).json()["data"]
                client.headers["X-CSRF-Token"] = me["csrfToken"]
                yield app, client, origin
        finally:
            server.should_exit = True
            await asyncio.wait_for(runner, timeout=15)


async def test_installed_upload_and_compose(config, schema, installed, tmp_path):
    async with serving(config, schema) as (app, client, origin):
        key = await token(client)
        task = await new_task(client)
        path = tmp_path / "actor.png"
        path.write_bytes(png("teal"))
        temp = await client_script(
            installed,
            "upload.py",
            "--purpose",
            "temporary",
            "--task",
            task["taskId"],
            "--task-only",
            str(path),
            env={"CREATOR_STUDIO_URL": origin, "CREATOR_STUDIO_TOKEN": key["token"]},
        )
        assert temp["purpose"] == "temporary"
        plan = await client_script(
            installed, "compose.py", "--asset", temp["assetId"], "--groups", "3", "--shots", "6"
        )
        assert len(plan["groups"]) == 3 and all(len(g["shots"]) == 6 for g in plan["groups"])
        async with mcp_client(app, key) as session:
            result = await tool(
                session,
                "image_plan",
                action="resolve",
                taskId=task["taskId"],
                revision=1,
                model="fixture",
                plan=plan,
                idempotencyRef="temporary",
            )
        assert result["generate"] == 18 and len(result["targets"][0]["inputs"]) == 1
        assert (await client.get("/api/v1/image/materials")).json()["meta"]["total"] == 0
        # A task-only portrait cannot be adopted. An explicitly promoted, uploadable
        # portrait gets a permanent number without changing the original draft.
        ready = await client_script(
            installed,
            "upload.py",
            "--purpose",
            "temporary",
            "--task",
            task["taskId"],
            str(path),
            env={"CREATOR_STUDIO_URL": origin, "CREATOR_STUDIO_TOKEN": key["token"]},
        )
        async with mcp_client(app, key) as session:
            scope = {"action": "promote", "taskId": task["taskId"], "name": "试拍人物"}
            denied = await session.call_tool(
                "image_material_save", {**scope, "assetId": temp["assetId"], "idempotencyRef": "deny"}
            )
            assert denied.isError
            person = await tool(
                session,
                "image_material_save",
                **scope,
                assetId=ready["assetId"],
                idempotencyRef="promote",
            )
            assert person["number"] == 1 and person["views"][0]["slot"] == 6
            source = person["views"][0]["assetId"]
            assert source != ready["assetId"]
            edited = await tool(
                session,
                "image_material_save",
                action="revise",
                materialId=person["materialId"],
                revisionId=person["revisionId"],
                idempotencyRef="cover",
                tags=["常用"],
                views=[
                    {"slot": 6, "assetId": source, "label": "正脸", "angle": "正脸", "primary": True},
                    {
                        "slot": 8,
                        "assetId": source,
                        "label": "斜侧",
                        "crop": [0.1, 0.1, 0.7, 0.7],
                        "cover": True,
                    },
                ],
            )
            assert next(v for v in edited["views"] if v["cover"])["slot"] == 8
            check = await tool(
                session,
                "image_search",
                collection="materials",
                number=1,
                kind="person",
                angles=["正脸"],
                channel="photo",
                tags=["常用"],
                completeness="partial",
            )
            assert check["total"] == 1
            card = await tool(
                session, "image_plan", action="draft", title="侧脸补格", idempotencyRef="new-card"
            )
            slot = await tool(
                session,
                "image_plan",
                action="material",
                taskId=card["taskId"],
                revision=card["revision"],
                model="harness",
                materialId=edited["materialId"],
                revisionId=edited["revisionId"],
                kind="person",
                instruction="",
                slots=[7],
                sourceAssetIds=[],
                idempotencyRef="side",
            )
            assert slot["generate"] == 1 and "脸部侧面" in slot["targets"][0]["finalPrompt"]
            assert slot["targets"][0]["inputs"][0]["assetId"] == source
