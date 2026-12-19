"""A17: installed client, real loopback MCP and PG, synthetic receipts and sandbox Drive."""

import asyncio
import importlib.util
import json

from sqlalchemy import func, select

from app.modules.drive import service as drive
from app.modules.jobs.models import ModelAttempt, StudioJob
from app.modules.mcp.models import McpBudgetLedger

from .conftest import token
from .test_review import ALBUM, BASE, GROUP, match, ok
from .test_series import setup
from .test_skill import client_script, serving
from .test_skill import installed as installed
from .test_storage import connect, png


async def test_skill_to_approved_album(config, schema, installed, tmp_path, monkeypatch):
    spec = importlib.util.spec_from_file_location(
        "studio_client", installed / "scripts/studio_client.py"
    )
    assert spec and spec.loader
    skill = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(skill)
    async with serving(config, schema) as (app, client, origin):
        rt = app.state.runtime
        ws = rt.local_user.workspace_id

        async def flush_drive(expected: int):
            async with asyncio.timeout(15):
                while True:
                    await asyncio.gather(drive.run_one(rt, ws), drive.run_one(rt, ws))
                    data = ok(await client.get("/api/v1/drive/jobs", params={"pageSize": 100}))
                    assert not any(j["state"] == "blocked" for j in data)
                    if len(data) == expected and all(j["state"] == "verified" for j in data):
                        return
                    await asyncio.sleep(0.01)

        await setup(client)
        await connect(client)
        issued = await token(client, scopes=["read", "ingest", "local_exec"])
        monkeypatch.setenv("CREATOR_STUDIO_TOKEN", issued["token"])
        monkeypatch.setenv("CREATOR_STUDIO_URL", origin)
        async with skill.connect() as studio:
            assert (await studio.call("image_capabilities"))["drive"]["autoSync"]
            for kind, number in [("person", 1), ("wear", 2), ("pose", 4)]:
                found = await studio.call(
                    "image_search", collection="materials", kind=kind, number=number
                )
                assert found["items"][0]["number"] == number and found["total"] == 1
            task = await studio.call(
                "image_plan", action="draft", title="湖畔冬日", idempotencyRef="draft"
            )
            plan = await client_script(
                installed,
                "compose.py",
                "--person",
                "001",
                "--outfit",
                "002",
                "003",
                "004",
                "--pose",
                "004",
                "--groups",
                "3",
                "--shots",
                "6",
                "--instruction",
                "雪后窗前，发丝透出冷光",
            )
            task_id = task["taskId"]
            rev = task["revision"]
            seen = []
            for op, size in (("trial", 1), ("continue", 17)):
                result = await studio.call(
                    "image_plan",
                    action="resolve",
                    taskId=task_id,
                    model="harness",
                    revision=rev,
                    style="雪景逆光",
                    plan=plan,
                    idempotencyRef="resolve-" + op,
                    operation=op,
                    **({"targets": [{"group": 1, "shot": 1}]} if op == "trial" else {}),
                )
                assert result["generate"] == size == len(result["targets"])
                rev = result["revision"]
                args = {
                    "taskId": task_id,
                    "mode": "harness",
                    "planHash": result["planHash"],
                    "revision": rev,
                    "operation": op,
                    "idempotencyRef": "execute-" + op,
                }
                if op == "trial":
                    args["targets"] = [{"group": 1, "shot": 1}]
                run = await studio.call("image_generate", **args)
                assert run == await studio.call("image_generate", **args)
                assert run["total"] == size and run["status"] == "awaiting_upload"
                status = await studio.call("image_run", action="get", runId=run["runId"])
                assert len(status["targets"]) == size
                for item in status["targets"]:
                    frame = await studio.pull(run["runId"], item["group"], item["shot"], tmp_path)
                    assert frame["versionId"] not in seen
                    seen.append(frame["versionId"])
                    assert [x["role"] for x in frame["inputs"]] == (
                        ["person", "wear", "pose"] if op == "trial" else ["person", "wear"]
                    )
                    assert frame["prompt"] == item["finalPrompt"]
                    # Synthetic pixels test receipt integrity only. No model and no vendor account.
                    output = tmp_path / "fixture.png"
                    output.write_bytes(png(f"rgb(110,43,{len(seen)})", 90, 120))
                    await studio.deliver(frame["versionId"], frame["prompt"], output, "fixture-client")
                done = await studio.call("image_run", action="get", runId=run["runId"])
                assert done["completed"] == size and not done["chargedMinor"]
            assert len(seen) == 18
            await flush_drive(18)
            rows = await studio.call("image_search", collection="groups", source="ai", q="衣服 002")
            assert rows["total"] == 1
            records = await studio.call("image_search", collection="groups", source="ai", id=task_id)
            assert records["total"] == 3
            for row in records["items"]:
                assert row["reviewState"] == "pending" and row["ready"]
                assert all(p["driveState"] == "verified" for p in row["shots"])
            group = next(g for g in records["items"] if g["groupNo"] == 2)
            detail = await studio.call("image_review", action="get", groupId=group["groupId"])
            assert len(detail["versions"]) == 6
            assert all(v["call"]["skill"] == "image-creation@1.0.0" for v in detail["versions"])
            assert not ok(await client.get(ALBUM))
            accepted = ok(
                await client.post(
                    GROUP + "/" + group["groupId"] + "/review",
                    headers=match(group["revision"]),
                    json={"action": "approve"},
                )
            )
            await flush_drive(19)
            for filters in ({"taskId": task_id}, {"q": "湖畔冬日"}):
                resp = await client.get("/api/v1/drive/jobs", params={**filters, "pageSize": 100})
                transfers = ok(resp)
                assert len(transfers) == 19
                assert sum(item["albumId"] is not None for item in transfers) == 1
            assert not ok(await client.get("/api/v1/drive/jobs", params={"q": "无匹配任务"}))
            assert not await drive.run_one(rt, ws)
            album = ok(await client.get(ALBUM + "/" + accepted["albumId"]))
            assert album["manifestState"] == "verified" and album["total"] == 6
            transfers = ok(await client.get("/api/v1/drive/jobs", params={"pageSize": 100}))
            assert len(transfers) == 19
            assert len([j for j in transfers if j["folder"].startswith("Generations/")]) == 18
            assert len(ok(await client.get(ALBUM, params={"view": "images"}))) == 6
            selected = album["items"][3]["versionId"]
            ok(
                await client.post(
                    BASE + "/versions/" + selected + "/comments", json={"body": "只把动作改成回眸"}
                )
            )
            feedback = await studio.call("image_search", collection="comments", id=selected)
            assert feedback["total"] == 1 and feedback["items"][0]["versionId"] == selected
            assert "回眸" in feedback["items"][0]["body"]
            derived = await studio.call(
                "image_gallery",
                action="reuse",
                albumId=album["id"],
                mode="album",
                idempotencyRef="reuse",
            )
            assert len(derived["draft"]["plan"]["groups"][0]["shots"]) == 6
            assert not derived["shots"]
            temp = await studio.call(
                "image_plan", action="draft", title="临时演员", idempotencyRef="temp"
            )
            raw = tmp_path / "actor.png"
            raw.write_bytes(png("coral"))
            img = await studio.upload(
                raw, {"purpose": "temporary", "taskId": temp["taskId"], "taskOnly": True}
            )
            body = await client_script(
                installed, "compose.py", "--asset", img["assetId"], "--pose", "004"
            )
            test = await studio.call(
                "image_plan",
                action="resolve",
                taskId=temp["taskId"],
                model="harness",
                revision=temp["revision"],
                plan=body,
                idempotencyRef="temp-solve",
            )
            assert [ref["purpose"] for ref in test["targets"][0]["inputs"]] == ["person", "pose"]
            assert (await studio.call("image_drive", action="status", assetId=img["assetId"]))[
                "state"
            ] == "excluded"
            assert (await studio.call("image_search", collection="materials", kind="person"))[
                "total"
            ] == 2
            assert not await drive.run_one(rt, ws)
            metrics = ok(await client.get(BASE + "/review/metrics"))
            assert metrics["positions"] == 18 and metrics["approved"] == 6
            assert metrics["decidedGroups"] == 1 and metrics["pendingGroups"] == 2
            assert metrics["costs"] == [] and metrics["averageRetries"] == 0
            trial = await studio.call(
                "image_search",
                collection="metrics",
                model="harness",
                promptRevision=metrics["promptRevisions"][0],
                source="ai",
                taskType="series",
                days=7,
            )
            assert trial["approved"] == 6 and trial["positions"] == 18
            singles = await studio.call("image_search", collection="metrics", taskType="single")
            assert singles["positions"] == 0 and singles["firstPassRate"] is None
            async with rt.db.transaction() as db:
                for model in [StudioJob, ModelAttempt, McpBudgetLedger]:
                    assert not await db.scalar(select(func.count()).select_from(model))
            assert issued["token"] not in json.dumps(detail)
