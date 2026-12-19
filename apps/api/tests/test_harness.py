"""Client generation is a return path, never a fallback to Studio billing."""

import asyncio
import base64
import hashlib
import json
from pathlib import Path

import httpx
import pytest
from sqlalchemy import func, select

from app.modules.jobs.models import ModelAttempt, StudioJob
from app.providers.image import OPENAI_MODELS, OpenAIImages, Picture, ProviderError, RenderRequest

from .conftest import token
from .test_execution import single
from .test_proposals import mcp_client, tool
from .test_skill import client_script, serving
from .test_skill import installed as installed
from .test_storage import png, put_image


async def test_harness_round_trip(config, schema, installed, tmp_path):
    async with serving(config, schema) as (app, client, origin):
        key = await token(client, scopes=["read", "local_exec", "ingest"])
        other = await token(client)
        folder = tmp_path
        env = {"CREATOR_STUDIO_URL": origin, "CREATOR_STUDIO_TOKEN": key["token"]}
        ref = await put_image(client, png("teal"))
        async with mcp_client(app, key) as session:
            task = await tool(
                session, "image_plan", action="draft", title="回传", idempotencyRef="draft"
            )
            plan = single(references=[{"purpose": "light", "assetId": ref["id"]}])["plan"]
            solved = await tool(
                session,
                "image_plan",
                action="resolve",
                taskId=task["taskId"],
                revision=1,
                model="harness",
                aspectRatio="4:3",
                plan=plan,
                idempotencyRef="resolve",
            )
            args = {
                "operation": "trial",
                "targets": [{"group": 1, "shot": 1}],
                "taskId": task["taskId"],
                "revision": solved["revision"],
                "planHash": solved["planHash"],
            }
            assert (
                await session.call_tool(
                    "image_generate", {**args, "idempotencyRef": "x", "mode": "free"}
                )
            ).isError
            started = await tool(session, "image_generate", **args, mode="harness", idempotencyRef="go")
            assert started["status"] == "awaiting_upload" and started["ceilingMinor"] == 0
            version = started["versionIds"][0]
            opts = {"action": "input", "versionId": version, "position": 1, "idempotencyRef": "input"}
            async with mcp_client(app, other) as anon:
                assert (await anon.call_tool("space_download_local", opts)).isError
            issued = await tool(session, "space_download_local", **opts)
            replies = await asyncio.gather(*(client.get(issued["downloadUrl"]) for _ in range(2)))
            assert sorted(r.status_code for r in replies) == [200, 409]
            assert (
                hashlib.sha256(next(r.content for r in replies if r.is_success)).hexdigest()
                == issued["sha256"]
            )
            pulled = await client_script(
                installed,
                "harness.py",
                "pull",
                "--run",
                started["runId"],
                "--group",
                "1",
                "--shot",
                "1",
                "--folder",
                str(folder),
                env=env,
            )
            assert (
                pulled["prompt"] == solved["targets"][0]["finalPrompt"]
                and pulled["aspectRatio"] == "4:3"
            )
            assert len(pulled["inputs"]) == 1 and pulled["inputs"][0]["sha256"] == issued["sha256"]
            prompt = Path(pulled["promptPath"])
            assert prompt.parent == tmp_path.resolve()
            assert await asyncio.to_thread(prompt.read_bytes) == pulled["prompt"].encode("utf-8")
            photo = tmp_path / "result.png"
            photo.write_bytes(png("goldenrod"))
            result = await client_script(
                installed,
                "harness.py",
                "deliver",
                "--version",
                version,
                "--engine",
                "client-qa",
                "--prompt",
                str(prompt),
                str(photo),
                env=env,
            )
            assert result["completed"] == 1 and result["chargedMinor"] == 0
            receipt = await tool(session, "image_run", action="get", runId=started["runId"])
            assert receipt["targets"][0]["reviewState"] == "pending"
            assert receipt["targets"][0]["selected"]["id"] == version
            assert (
                await session.call_tool(
                    "image_review",
                    {
                        "action": "deliver",
                        "versionId": version,
                        "assetId": result["shots"][0]["assetId"],
                        "promptHash": hashlib.sha256(pulled["prompt"].encode()).hexdigest(),
                        "engine": "client-qa",
                        "idempotencyRef": "again",
                    },
                )
            ).isError
            async with app.state.runtime.db.transaction() as db:
                for model in [ModelAttempt, StudioJob]:
                    assert not await db.scalar(select(func.count()).select_from(model))


async def test_openai_images_transport(tmp_path):
    image = png("darkgreen")
    file = tmp_path / "sample.png"
    file.write_bytes(image)
    calls = []

    async def handle(req):
        calls.append(req.url.path)
        assert req.headers["Authorization"] == "Bearer isolated-test"
        if req.url.path.endswith("generations"):
            body = json.loads(req.content)
            assert body["size"] == "960x1280" and body["n"] == 1 and body["prompt"] == "snow"
        else:
            assert req.content.count(b'name="image[]"') == 2 and req.content.index(
                b"reference-01"
            ) < req.content.index(b"reference-02")
            assert b"1536x864" in req.content
        return httpx.Response(
            200,
            headers={"x-request-id": "receipt"},
            json={
                "data": [{"b64_json": base64.b64encode(image).decode()}],
                "usage": {"input_tokens": 80},
            },
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
        provider = OpenAIImages(client, "isolated-test")
        for ratio, refs in [("3:4", []), ("16:9", [Picture(file), Picture(file, (0, 0, 0.5, 0.5))])]:
            output = await provider.generate(
                RenderRequest("id", OPENAI_MODELS[0], "snow", ratio, refs, 0)
            )
            assert (
                output.charged_minor is None and output.image == image and output.remote_id == "receipt"
            )
        with pytest.raises(ProviderError):
            await provider.generate(
                RenderRequest("id", OPENAI_MODELS[0], "3:4", "3:4", [Picture(file)] * 17, 0)
            )
    assert calls == ["/v1/images/generations", "/v1/images/edits"]
