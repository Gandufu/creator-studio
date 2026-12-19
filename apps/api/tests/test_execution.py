import asyncio
from datetime import timedelta

import httpx
import pytest
from fastapi import FastAPI
from sqlalchemy import func, select

from app.core.db import new_id, utcnow
from app.core.runtime import Runtime, Scope
from app.modules.jobs import executor, repo, service
from app.modules.jobs.models import ModelAttempt, StudioJob
from app.providers.image import ProofProvider, ProviderError
from tests.test_storage import png, put_image

BASE = "/api/v1/image"


def single(**changes):
    return {
        "model": "fixture",
        "plan": {
            "version": 1,
            "people": 1,
            "instruction": "山野晨光",
            "groups": [{"shots": [{}]}],
            **changes,
        },
    }


async def new_task(client: httpx.AsyncClient, draft=None, purpose="photo", title="试拍"):
    res = await client.post(
        BASE + "/tasks", json={"title": title, "draft": draft or {}, "purpose": purpose}
    )
    assert res.status_code == 201, res.text
    return res.json()["data"]


async def resolve(client: httpx.AsyncClient, task, draft=None):
    res = await client.post(
        f"{BASE}/tasks/{task['taskId']}/resolve", json={"revision": task["revision"], "draft": draft}
    )
    assert res.status_code == 200, res.text
    return res.json()["data"]


async def post_run(client: httpx.AsyncClient, plan, operation="generate", key=None, **kwargs):
    return await client.post(
        f"{BASE}/tasks/{plan['taskId']}/runs",
        headers={"Idempotency-Key": key or str(new_id())},
        json={
            "operation": operation,
            "revision": plan["revision"],
            "planHash": plan["planHash"],
            **kwargs,
        },
    )


async def submit(client: httpx.AsyncClient, plan, operation="generate", key=None, **kwargs):
    r = await post_run(client, plan, operation, key, **kwargs)
    assert r.status_code == 202, r.text
    return r.json()["data"]


async def status(client: httpx.AsyncClient, run):
    r = await client.get(f"{BASE}/runs/{run['runId']}")
    assert r.status_code == 200, r.text
    return r.json()["data"]


async def test_single_run_and_replay(client: httpx.AsyncClient, app: FastAPI):
    rt: Runtime = app.state.runtime
    assert rt.local_user
    ws = rt.local_user.workspace_id
    task = await new_task(client)
    temp = await put_image(client, png(), purpose="temporary", taskId=task["taskId"])
    selected = {"A": {"mode": "temporary", "assetId": temp["id"]}}
    plan = await resolve(client, task, single(portraits=selected))
    frame = plan["targets"][0]
    assert len(frame["inputs"]) == 1 and "图1" in frame["autoPrompt"]
    assert (
        await client.post(BASE + "/preview", json={"draft": single(portraits=selected)})
    ).status_code == 404
    run, replay = await asyncio.gather(
        submit(client, plan, key="first"), submit(client, plan, key="first")
    )
    assert replay["runId"] == run["runId"] and run["status"] == "queued"
    assert (await post_run(client, plan, "reroll", key="first")).status_code == 409
    assert sum(await asyncio.gather(service.run_one(rt, ws), service.run_one(rt, ws))) == 1
    result = await status(client, run)
    assert result["completed"] == 1 and result["chargedMinor"] == 0, result
    assert result["shots"][0]["origin"] == "mock"
    assert (
        await client.get(f"{BASE}/assets/{result['shots'][0]['assetId']}/content")
    ).status_code == 200
    assert (await submit(client, plan, key="first"))["completed"] == 1
    resolved = await resolve(client, plan)
    assert resolved["kept"] == 1 and resolved["generate"] == 0
    assert (await post_run(client, resolved)).status_code == 409
    attempts = await client.get(f"{BASE}/runs/{run['runId']}/attempts")
    assert len(attempts.json()["data"]) == 1
    async with rt.db.transaction() as db:
        s = Scope(rt, db, rt.local_user)
        entries = await repo.events(s, 0)
        assert [e.event_type for e in entries] == [
            "run.started",
            "shot.updated",
            "shot.updated",
            "run.finished",
        ]
        assert [e.seq for e in await repo.events(s, 2)] == [3, 4]
        assert await db.scalar(select(func.count(ModelAttempt.id))) == 1


async def test_stop_and_resume(client: httpx.AsyncClient, app: FastAPI):
    rt = app.state.runtime
    task = await new_task(client, single())
    first = await submit(client, await resolve(client, task))
    r = await client.post(f"{BASE}/runs/{first['runId']}/stop")
    assert r.json()["data"]["stopped"] == 1, r.text
    assert not await service.run_one(rt, rt.local_user.workspace_id)
    plan = await resolve(client, task)
    again = await submit(client, plan, "retry")
    assert await service.run_one(rt, rt.local_user.workspace_id)
    assert (await status(client, again))["shots"][0]["versionNo"] == 2


@pytest.mark.parametrize("expired", [False, True])
async def test_uncertain_does_not_retry(
    client: httpx.AsyncClient, app: FastAPI, expired: bool, monkeypatch
):
    rt = app.state.runtime
    ws = rt.local_user.workspace_id
    task = await new_task(client, single())
    run = await submit(client, await resolve(client, task))
    if expired:
        c = await executor.claim(rt, ws)
        assert c
        await executor.prepare(rt, c)
        await executor.mark_submitted(rt, c)
        async with rt.db.transaction() as db:
            j = await db.get(StudioJob, (ws, c.job_id))
            assert j
            j.lease_until = utcnow() - timedelta(minutes=10)
    else:

        async def timeout(self, request):
            raise ProviderError("MODEL_UNCERTAIN", "未知", unknown=True)

        monkeypatch.setattr(ProofProvider, "generate", timeout)
    assert await service.run_one(rt, ws)
    assert not await service.run_one(rt, ws)
    result = await status(client, run)
    assert result["status"] == "unknown", result
    plan = await resolve(client, task)
    assert (await post_run(client, plan, "reroll")).status_code == 409
    bills = (await client.get(f"{BASE}/runs/{run['runId']}/attempts")).json()["data"]
    assert len(bills) == 1
    url = f"{BASE}/attempts/{bills[0]['id']}/settle"
    data = {"reference": "qa", "chargedMinor": 0, "confirmed": True}
    assert (await client.post(url, json=data)).status_code == 200
    assert (await client.post(url, json=data)).status_code == 409
    assert (await status(client, run))["status"] == "failed"
