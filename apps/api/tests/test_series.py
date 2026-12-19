import asyncio
import json
from copy import deepcopy

from sqlalchemy import func, select

from app.core.config import CONTRACTS
from app.modules.jobs import service as jobs
from app.modules.jobs.models import ModelAttempt, StudioJob
from app.providers.image import ProofProvider, ProviderError

from .test_execution import BASE, new_task, post_run, resolve, single, status, submit
from .test_materials import choose, put
from .test_storage import png, put_image


async def drain(rt, limit=100):
    ws = rt.local_user.workspace_id
    calls = 0
    while calls < limit:
        results = await asyncio.gather(*(jobs.run_one(rt, ws) for _ in range(3)))
        calls += sum(results)
        if not any(results):
            return calls
    raise AssertionError("queue did not drain")


def matrix(groups=3, each=6, **kw):
    return single(groups=[{"shots": [{} for _ in range(each)]} for _ in range(groups)], **kw)


async def setup(client):
    results = {}
    for kind, count in [("person", 2), ("wear", 4), ("pose", 7)]:
        resources = []
        for i in range(count):
            a = await put_image(client, png(f"rgb({i * 24},{i * 30},50)"), purpose="material", kind=kind)
            resources.append(await put(client, kind, a, name=f"{kind}-{i + 1}"))
        results[kind] = resources
    return results


async def test_shapes_and_order(client):
    for draft in (
        matrix(7, 1),
        matrix(1, 13),
        single(groups=[{"shots": [{}]}, {"shots": [{}, {}]}]),
        single(portraits={"B": {"mode": "random"}}),
    ):
        res = await client.post(BASE + "/preview", json={"draft": draft})
        assert res.status_code == 422
    biggest = await resolve(client, await new_task(client, matrix(6, 12)))
    assert biggest["generate"] == 72 and len(biggest["targets"]) == 72
    valid = await setup(client)
    a = choose(valid["person"][0])
    b = choose(valid["person"][1])
    draft = single(
        people=2,
        portraits={"A": a, "B": b},
        groups=[
            {
                "outfits": {"A": choose(valid["wear"][0]), "B": choose(valid["wear"][1])},
                "shots": [{"poses": {"A": choose(valid["pose"][0]), "B": choose(valid["pose"][1])}}],
            }
        ],
    )
    frame = (await resolve(client, await new_task(client, draft)))["targets"][0]
    assert [item["position"] for item in frame["inputs"]] == list(range(1, 7))
    assert [item["actorSlot"] for item in frame["inputs"]] == [1, 2] * 3
    assert "左侧人物" in frame["finalPrompt"] and "图6" in frame["finalPrompt"]
    draft["plan"]["groups"][0]["shots"][0]["promptOverride"] = "根据图7拍两人"
    assert (await client.post(BASE + "/preview", json={"draft": draft})).status_code == 422


async def test_trial_then_continue_and_changed_positions(client, app):
    resources = await setup(client)
    rt = app.state.runtime
    draft = {
        "model": "fixture",
        "plan": json.loads((CONTRACTS / "image-plan-v1.example.json").read_text()),
    }
    task = await new_task(client, draft)
    plan = await resolve(client, task)
    trial = await submit(client, plan, "trial", targets=[{"group": 2, "shot": 4}])
    assert trial["total"] == 1
    assert await drain(rt) == 1
    plan = await resolve(client, task)
    assert plan["kept"] == 1 and plan["generate"] == 17
    continuation = await submit(client, plan, "continue")
    assert continuation["total"] == 17
    assert await drain(rt) == 17
    assert (await status(client, continuation))["completed"] == 17
    loaded = await resolve(client, task)
    assert loaded["kept"] == 18
    assert (await post_run(client, loaded, "generate")).status_code == 409
    assert (await post_run(client, loaded, "continue")).status_code == 409
    tests = []
    one = deepcopy(draft)
    one["plan"]["groups"][1]["shots"][3]["poses"] = {"A": choose(resources["pose"][-1])}
    tests.append((one, 1))
    six = deepcopy(draft)
    six["plan"]["groups"][1]["outfits"] = {"A": choose(resources["wear"][-1])}
    tests.append((six, 6))
    all_shots = deepcopy(draft)
    all_shots["plan"]["portraits"] = {"A": choose(resources["person"][1])}
    tests.append((all_shots, 18))
    multiple = deepcopy(six)
    multiple["plan"]["groups"][1]["shots"][3]["promptOverride"] = "浅景深，人物居中"
    tests.append((multiple, 6))
    for change, n in tests:
        preview = await client.post(BASE + "/preview", json={"taskId": task["taskId"], "draft": change})
        assert preview.is_success, preview.text
        assert sum(x["changed"] for x in preview.json()["data"]) == n
    updated = await resolve(client, task, one)
    run = await submit(client, updated, "update")
    assert run["total"] == 1
    assert await drain(rt) == 1
    assert (await status(client, run))["shots"][0]["versionNo"] == 2
    assert (await resolve(client, updated))["kept"] == 18


async def test_random_portraits_and_wardrobe_follow_trial(client, app):
    rt = app.state.runtime
    task = await new_task(client, matrix(people=2))
    plan = await resolve(client, task)
    trial = await submit(client, plan, "trial", targets=[{"group": 2, "shot": 4}])
    assert await drain(rt) == 1
    seed = (await status(client, trial))["shots"][0]
    plan = await resolve(client, task)
    assert plan["generate"] == 17
    run = await submit(client, plan, "continue")
    assert await drain(rt) == 17
    status_view = await status(client, run)
    assert status_view["completed"] == 17, status_view
    result = (await client.get(f"{BASE}/tasks/{task['taskId']}")).json()["data"]
    assert len(result["shots"]) == 18
    for f in result["shots"]:
        if (f["group"], f["shot"]) == (2, 4):
            assert f["inputs"] == []
            continue
        assert all(b["mode"] == "random" for b in f["bindings"])
        refs = f["inputs"]
        assert refs[0]["assetId"] == seed["assetId"] and refs[0]["purpose"] == "baseline", f
        assert "左侧人物的五官" in refs[0]["label"] and "右侧人物的五官" in refs[0]["label"]
        assert "随机生成一位" not in f["finalPrompt"]
        if f["group"] == 2:
            assert len(refs) == 1 and "整套服装" in refs[0]["label"]
        elif f["shot"] > 1:
            first = result["shots"][(f["group"] - 1) * 6]
            assert refs[1]["assetId"] == first["selected"]["assetId"]
            assert "整套服装" in refs[1]["label"]
        else:
            assert len(refs) == 1
    again = await resolve(client, task)
    assert again["generate"] == 0
    assert [f["finalPrompt"] for f in again["targets"]] == [f["finalPrompt"] for f in result["shots"]]
    # A Harness handoff must not leak any previous proof sheet into real references.
    switched = {**matrix(people=2), "model": "harness"}
    reply = await client.post(BASE + "/preview", json={"taskId": task["taskId"], "draft": switched})
    assert reply.is_success
    assert all(not frame["inputs"] for frame in reply.json()["data"])


async def test_baseline_failure_prevents_paid_fanout(client, app, monkeypatch):
    rt = app.state.runtime
    task = await new_task(client, matrix())
    run = await submit(client, await resolve(client, task))
    async with rt.db.transaction() as db:
        assert await db.scalar(select(func.count(StudioJob.id))) == 1

    async def deny(self, req):
        raise ProviderError("MODEL_REJECTED", "未受理")

    with monkeypatch.context() as m:
        m.setattr(ProofProvider, "generate", deny)
        assert await drain(rt) == 1
    result = await status(client, run)
    assert result["failed"] == 18, result
    async with rt.db.transaction() as db:
        assert await db.scalar(select(func.count(ModelAttempt.id))) == 1
    retry = await submit(client, await resolve(client, task), "retry")
    assert retry["total"] == 18
    assert await drain(rt) == 18
    assert (await status(client, retry))["completed"] == 18


async def test_reorder_preserves_independent_note(client):
    person = await put(client, "person", await put_image(client, png("blue")))
    wear = await put(client, "wear", await put_image(client, png("red")))
    pose = await put(client, "pose", await put_image(client, png("white")))
    raw = single(
        portraits={"A": choose(person)},
        groups=[
            {
                "outfits": {"A": choose(wear)},
                "shots": [{"poses": {"A": choose(pose)}, "promptAppend": "\n披帛落到手肘，右手接雪。"}],
            }
        ],
    )
    before = (await resolve(client, await new_task(client, raw)))["targets"][0]
    assert "图3" in before["finalPrompt"] and before["finalPrompt"].endswith("右手接雪。")
    raw["plan"]["portraits"] = {}
    after = (await resolve(client, await new_task(client, raw)))["targets"][0]
    assert (
        "图2" in after["finalPrompt"]
        and "图3" not in after["finalPrompt"]
        and after["finalPrompt"].endswith("右手接雪。")
    )
    shot = raw["plan"]["groups"][0]["shots"][0]
    del shot["promptAppend"]
    for text in ("按图1的人物进行生成", "动作：004", "展示无脸人像"):
        shot["promptOverride"] = text
        res = await client.post(BASE + "/preview", json={"draft": raw})
        assert res.status_code == 422 and res.json()["error"]["details"]["shot"] == 1


async def test_a_single_change_only_rebills_its_scope(client, app):
    materials = await setup(client)
    form = matrix(portraits={"A": choose(materials["person"][0])})
    for i, g in enumerate(form["plan"]["groups"]):
        g["outfits"] = {"A": choose(materials["wear"][i])}
    task = await new_task(client, form)
    rt = app.state.runtime
    plan = await resolve(client, task)
    await submit(client, plan)
    assert await drain(rt) == 18
    form["plan"]["groups"][1]["outfits"] = {"A": choose(materials["wear"][3])}
    plan = await resolve(client, plan, form)
    assert (await submit(client, plan, "update"))["total"] == 6
    assert await drain(rt) == 6
    form["plan"]["portraits"] = {"A": choose(materials["person"][1])}
    plan = await resolve(client, plan, form)
    assert (await submit(client, plan, "update"))["total"] == 18
    assert await drain(rt) == 18


async def test_reroll_anchor_and_edit_after_trial(client, app):
    task = await new_task(client, matrix())
    rt = app.state.runtime
    requested = [{"group": 2, "shot": 4}]
    trial = await submit(client, await resolve(client, task), "trial", targets=requested)
    assert await drain(rt) == 1
    before = (await status(client, trial))["shots"][0]
    plan = await resolve(client, task)
    first = plan["targets"][9]
    assert first["inputs"] == [] and first["repeat"]["inputs"][0]["assetId"] == before["assetId"]
    run = await submit(client, plan, "reroll", targets=requested)
    assert run["total"] == 1 and await drain(rt) == 1
    frame = (await client.get(f"{BASE}/tasks/{task['taskId']}")).json()["data"]["shots"][0]
    assert frame["finalPrompt"] == first["repeat"]["finalPrompt"]
    assert frame["target"]["versionNo"] == 2
    draft = matrix()
    draft["plan"]["groups"][1]["shots"][3]["promptAppend"] = "\n竹影落在左侧窗格。"
    preview = await resolve(client, task, draft)
    changed = await submit(client, preview, "update")
    assert changed["total"] == 1 and await drain(rt) == 1
    assert (await resolve(client, preview))["generate"] == 17


async def test_prompt_review_after_change(client):
    original = single()
    task = await new_task(client, original)
    shot = (await resolve(client, task))["targets"][0]
    original["plan"]["groups"][0]["shots"][0].update(
        promptBasis=shot["promptBasis"], promptOverride="细雨中的人像"
    )
    original["plan"]["instruction"] = "室内灯光"
    preview = await client.post(BASE + "/preview", json={"taskId": task["taskId"], "draft": original})
    assert preview.json()["data"][0]["checkEdits"]
    failed = await client.post(
        f"{BASE}/tasks/{task['taskId']}/resolve", json={"revision": 1, "draft": original}
    )
    assert failed.status_code == 422
