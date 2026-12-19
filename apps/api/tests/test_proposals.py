import asyncio
import base64
import hashlib
import json
from contextlib import asynccontextmanager

import httpx
import pytest
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client
from pydantic import AnyUrl
from sqlalchemy import func, select

from app.core.db import new_id
from app.core.errors import AppError
from app.modules.jobs import catalog
from app.modules.jobs import service as jobs
from app.modules.jobs.models import ModelAttempt
from app.modules.mcp.dispatch import invocation
from app.modules.mcp.models import McpBudgetLedger
from app.providers.image import GEMINI_MODELS, GeminiImages, Picture, RenderRequest

from .conftest import http, token
from .test_execution import single, status
from .test_storage import png


@asynccontextmanager
async def mcp_client(app, issued):
    async with http(app) as ai:
        ai.headers["Authorization"] = "Bearer " + issued["token"]
        async with (
            streamable_http_client(str(ai.base_url.join("/mcp")), http_client=ai) as (reader, writer, _),
            ClientSession(reader, writer) as session,
        ):
            await session.initialize()
            yield session


async def tool(session, tool_name, **args):
    result = await session.call_tool(tool_name, args, meta={"skillVersion": "qa-v1"})
    assert not result.isError and result.structuredContent, result.structuredContent
    return result.structuredContent


async def test_blind_upload_and_trial(client, app):
    issued = await token(client)
    second = await token(client)
    async with mcp_client(app, issued) as session:
        task = await tool(session, "image_plan", action="draft", title="临时", idempotencyRef="create")
        task_id = task["taskId"]
        binding = {"purpose": "temporary", "taskId": task_id, "taskOnly": True}
        raw = png()
        prepared = await tool(
            session,
            "image_asset_import",
            source="prepare",
            idempotencyRef="get-address",
            mimeType="image/png",
            byteSize=len(raw),
            sha256=hashlib.sha256(raw).hexdigest(),
            **binding,
        )
        response = await client.put(prepared["uploadUrl"], content=raw)
        assert response.status_code == 200
        assert (await client.put(prepared["uploadUrl"], content=raw)).status_code == 409
        receipt = response.json()["data"]["receiptId"]
        claim = {"source": "upload", "receiptId": receipt, "idempotencyRef": "claim", **binding}
        async with mcp_client(app, second) as other:
            assert (await other.call_tool("image_asset_import", claim)).isError
        item = await tool(session, "image_asset_import", **claim)
        assert (await tool(session, "image_asset_import", **claim))["assetId"] == item["assetId"]
        assert (
            await session.call_tool("image_asset_import", {**claim, "idempotencyRef": "claim-2"})
        ).isError
        plan = single(portraits={"A": {"mode": "temporary", "assetId": item["assetId"]}})
        resolved = await tool(
            session,
            "image_plan",
            action="resolve",
            revision=1,
            idempotencyRef="resolve",
            taskId=task_id,
            **plan,
        )
        args = {
            "operation": "trial",
            "revision": resolved["revision"],
            "planHash": resolved["planHash"],
            "taskId": task_id,
            "targets": [{"group": 1, "shot": 1}],
            "mode": "free",
            "idempotencyRef": "try",
        }
        run = await tool(session, "image_generate", **args)
        assert run["total"] == 1
        assert (await tool(session, "image_generate", **args)) == run
        rt = app.state.runtime
        assert await jobs.run_one(rt, rt.local_user.workspace_id)
        result = await tool(session, "image_run", action="get", runId=run["runId"])
        assert result["completed"] == 1
        assert result["targets"][0]["finalPrompt"] == resolved["targets"][0]["finalPrompt"]
        assert (
            await tool(session, "image_drive", action="status", assetId=result["shots"][0]["assetId"])
        )["state"] == "excluded"
        data = await session.read_resource(AnyUrl("studio://image/tasks/" + task_id))
        assert json.loads(data.contents[0].model_dump()["text"])["source"] == "ai"
        assert (await client.get("/api/v1/mcp/calls")).json()["data"][0]["skillVersion"] == "qa-v1"


@pytest.fixture
def metered(monkeypatch):
    original = catalog.available

    async def price(s):
        items = await original(s)
        items[0].ceiling_minor = 60
        return items

    monkeypatch.setattr(catalog, "available", price)
    # A receipt without a posted debit must keep its reservation until settlement.
    from dataclasses import replace

    from app.providers.image import ProofProvider

    prior = ProofProvider.generate

    async def charge(self, request):
        return replace(await prior(self, request), charged_minor=None)

    monkeypatch.setattr(ProofProvider, "generate", charge)


async def task_args(rt, raw):
    async def call(action, **kw):
        return await invocation(
            rt, raw, "image_plan", {"idempotencyRef": str(new_id()), "action": action, **kw}, "qa"
        )

    task = await call("draft", title="计费")
    plan = await call("resolve", taskId=task["taskId"], revision=1, **single())
    return {
        "idempotencyRef": str(new_id()),
        "operation": "generate",
        **{k: plan[k] for k in ("taskId", "planHash", "revision")},
    }


async def test_proposal_review(client, app, metered):
    rt = app.state.runtime
    issued = await token(client)
    raw = issued["token"]
    args = await task_args(rt, raw)
    with pytest.raises(AppError, match="网页"):
        await invocation(
            rt, raw, "image_generate", {**args, "mode": "free", "idempotencyRef": "wrong"}, None
        )
    with pytest.raises(AppError):
        await invocation(
            rt,
            raw,
            "image_generate",
            {**args, "mode": "budget_execute", "idempotencyRef": "denied"},
            None,
        )
    quote = await invocation(rt, raw, "image_generate", args, "qa")
    assert not await jobs.run_one(rt, rt.local_user.workspace_id)
    assert quote["status"] == "pending" and quote["limitMinor"] == 60
    url = "/api/v1/mcp/proposals/" + quote["proposalId"] + "/decision"
    data = dict(action="approve", planHash=args["planHash"], confirmedMinor=60, currency="USD")
    assert (await client.post(url, json={**data, "confirmedMinor": 59})).status_code == 403

    def check(r):
        assert r.status_code == 200, r.text
        return r.json()["data"]["runId"]

    a, b = await asyncio.gather(client.post(url, json=data), client.post(url, json=data))
    assert check(a) == check(b)
    assert await jobs.run_one(rt, rt.local_user.workspace_id)
    assert not await jobs.run_one(rt, rt.local_user.workspace_id)
    assert (await status(client, a.json()["data"]))["completed"] == 1


@pytest.mark.parametrize("limit,count", [(100, 100), (10000, 1)])
async def test_concurrent_automatic_limits(client, app, metered, limit, count):
    rt = app.state.runtime
    ws = rt.local_user.workspace_id
    raw = (
        await token(
            client,
            scopes=["read", "local_exec", "paid_exec"],
            dailyLimitMinor=limit,
            dailyCallLimit=count,
        )
    )["token"]

    async def submit():
        a = await task_args(rt, raw)
        return await invocation(rt, raw, "image_generate", {**a, "mode": "budget_execute"}, "qa")

    runs = await asyncio.gather(submit(), submit())
    assert all(await asyncio.gather(jobs.run_one(rt, ws), jobs.run_one(rt, ws)))
    finals = await asyncio.gather(*[status(client, r) for r in runs])
    assert sorted(r["status"] for r in finals) == ["failed", "succeeded"], finals
    assert next(r for r in finals if r["failed"])["shots"][0]["errorCode"] == "LIMIT_EXCEEDED"
    async with rt.db.transaction() as db:
        assert await db.scalar(select(func.count(McpBudgetLedger.attempt_id))) == 1
        assert await db.scalar(select(func.count(ModelAttempt.id))) == 1


async def test_provider_wire_format(tmp_path):
    image = png()
    path = tmp_path / "original.png"
    path.write_bytes(image)

    def handle(request: httpx.Request):
        body = json.loads(request.content)
        assert not body["store"] and body["response_format"]["aspect_ratio"] == "3:4"
        assert [x["type"] for x in body["input"]] == ["text", "image", "image"]
        return httpx.Response(
            200,
            json={
                "id": "local-id",
                "steps": [
                    {
                        "type": "model_output",
                        "content": [
                            {
                                "type": "image",
                                "data": base64.b64encode(image).decode(),
                                "mime_type": "image/png",
                            }
                        ],
                    }
                ],
                "usage": {"total_tokens": 31},
            },
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as http_client:
        model = GeminiImages(http_client, "fixture")
        output = await model.generate(
            RenderRequest(
                "key",
                GEMINI_MODELS[0],
                "prompt",
                "3:4",
                [Picture(path), Picture(path, (0, 0, 0.5, 0.5))],
                3,
            )
        )
        assert (
            output.image == image and output.usage["total_tokens"] == 31 and output.charged_minor is None
        )
