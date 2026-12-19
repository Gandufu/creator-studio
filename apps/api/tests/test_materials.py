import asyncio
from uuid import uuid4

from pydantic import AnyUrl

from app.modules.jobs import service as jobs
from app.modules.materials.prompts import PERSON_SLOTS

from .conftest import token
from .test_execution import new_task, resolve, single, submit
from .test_proposals import mcp_client, tool
from .test_storage import png, put_image

BASE = "/api/v1/image"
ROOT = BASE + "/materials"


async def put(client, kind, resource, name=None, **kw):
    data = {
        "name": name or kind,
        "views": [
            {
                "slot": 6 if kind == "person" else 1,
                "assetId": resource["id"],
                "channel": "mannequin" if kind == "pose" else "photo",
            }
        ],
        "kind": kind,
        **kw,
    }
    response = await client.post(ROOT, json=data)
    assert response.status_code == 201, response.text
    return response.json()["data"]


def choose(x):
    return {
        "mode": "library",
        "number": x["number"],
        "revisionId": x["revisionId"],
        "viewId": next(v["id"] for v in x["views"] if v["primary"]),
    }


async def test_card_revision_and_facets(client):
    face = await put_image(client, png("red"), purpose="material", kind="person")
    other = await put_image(client, png("blue"), purpose="material", kind="person")
    views = [
        {"assetId": face["id"], "slot": 6, "primary": True, "crop": [0, 0, 0.5, 1]},
        {"assetId": other["id"], "slot": 8, "cover": True, "auxiliary": True},
    ]
    form = {
        "name": "小竹",
        "views": views,
        "tags": ["短发"],
        "profile": {"features": {"group": ["模特"], "gender": ["女性"]}, "heightCm": 165},
    }
    person = await put(client, "person", face, **form)
    assert person["number"] == 1
    item = ROOT + "/" + person["materialId"]
    resp = await client.get(
        ROOT,
        params={
            "kind": "person",
            "q": "001",
            "features": ["group=模特", "gender=女性"],
            "angles": ["正脸", "斜侧"],
            "minHeight": 160,
            "maxHeight": 175,
            "tags": ["短发"],
            "completeness": "partial",
        },
    )
    assert resp.status_code == 200 and resp.json()["meta"]["total"] == 1, resp.text
    choices = await client.get(ROOT + "/facets", params={"kind": "person"})
    assert choices.json()["data"]["counts"]["group"] == {"模特": 1}, choices.text
    old = await resolve(client, await new_task(client, single(portraits={"A": choose(person)})))
    assert old["targets"][0]["inputs"][0]["assetId"] == face["id"]

    async def change(name):
        return await client.post(
            item + "/revisions",
            headers={"If-Match": "1"},
            json={**form, "name": name, "views": [views[1], views[0]]},
        )

    results = await asyncio.gather(change("雪宁"), change("秋阳"))
    assert sorted(r.status_code for r in results) == [201, 409], [r.text for r in results]
    current = (await client.get(item)).json()["data"]
    assert current["revision"] == 2 and current["number"] == 1
    assert (await client.get(item + "/revisions")).json()["meta"]["total"] == 2
    hist = (await client.get(item, params={"revisionId": person["revisionId"]})).json()["data"]
    assert not hist["current"] and hist["name"] == "小竹"
    assert old["planHash"] == (await resolve(client, old))["planHash"]
    invalid = await client.post(
        item + "/revisions",
        headers={"If-Match": "2"},
        json={**form, "views": [*views, {"slot": 33, "assetId": face["id"]}]},
    )
    assert invalid.status_code == 422
    assert (await client.post(item + "/archive", headers={"If-Match": "2"})).is_success
    assert (await client.get(item)).status_code == 404
    blocked = await client.post(
        f"{BASE}/tasks/{old['taskId']}/resolve", json={"revision": old["revision"]}
    )
    assert blocked.status_code == 422 and blocked.json()["error"]["details"]["side"] == "A"
    assert (await put(client, "person", face))["number"] == 2


async def test_atomic_scopes_and_references(client, app):
    images = [
        await put_image(client, png(c), purpose="material")
        for c in ["red", "navy", "white", "yellow", "black"]
    ]
    a, b, c = await asyncio.gather(
        *[put(client, k, images[i]) for i, k in enumerate(("person", "wear", "pose"))]
    )
    assert [a["number"], b["number"], c["number"]] == [1, 1, 1]
    assets = await asyncio.gather(*[put(client, "pose", images[2]) for _ in range(6)])
    assert sorted(r["number"] for r in assets) == list(range(2, 8))
    outfit = await put(client, "wear", images[3], "绛红")
    pose = next(p for p in assets if p["number"] == 4)
    draft = single(
        portraits={"A": choose(a)},
        groups=[{"outfits": {"A": choose(outfit)}, "shots": [{"poses": {"A": choose(pose)}}]}],
        references=[{"assetId": images[4]["id"], "purpose": "light"}],
    )
    task = await new_task(client, draft)
    plan = await resolve(client, task)
    f = plan["targets"][0]
    assert [r["purpose"] for r in f["inputs"]] == ["person", "wear", "pose", "light"]
    assert "图2" in f["finalPrompt"] and "图4" in f["finalPrompt"]
    run = await submit(client, plan)
    rt = app.state.runtime
    assert await jobs.run_one(rt, rt.local_user.workspace_id)
    detail = (await client.get(f"{BASE}/tasks/{task['taskId']}")).json()["data"]
    assert detail["shots"][0]["inputs"] == f["inputs"]
    assert detail["shots"][0]["selected"]["id"] == run["versionIds"][0]
    draft["plan"].pop("portraits")
    f = (await resolve(client, task, draft))["targets"][0]
    assert "五官完整" in f["autoPrompt"] and "穿上图1" in f["autoPrompt"]
    draft["plan"]["groups"][0]["outfits"]["A"]["viewId"] = str(uuid4())
    assert (await client.post(BASE + "/preview", json={"draft": draft})).status_code == 404


async def test_material_plans_and_adoption(client, app):
    img = await put_image(client, png())
    m = {"kind": "person", "slots": [1, 6, 7, 8], "instruction": "圆脸", "sourceAssetIds": [img["id"]]}
    task = await new_task(client, {"material": m, "model": "fixture"}, purpose="person")
    plan = await resolve(client, task)
    assert len(plan["targets"]) == 4
    slots = (await client.get(ROOT + "/slots", params={"kind": "person"})).json()["data"]
    assert [s["label"] for s in slots] == list(PERSON_SLOTS)
    for f in plan["targets"]:
        assert "角色设定师" in f["autoPrompt"] and PERSON_SLOTS[f["slot"] - 1] in f["autoPrompt"]
    flow = await submit(client, plan, "trial", targets=[{"group": 1, "shot": 2}])
    rt = app.state.runtime
    await jobs.run_one(rt, rt.local_user.workspace_id)
    generated = (await client.get(BASE + "/runs/" + flow["runId"])).json()["data"]
    assert generated["completed"] == 1, generated
    invalid = await client.post(
        ROOT,
        json={
            "name": "临时",
            "kind": "person",
            "views": [{"assetId": generated["shots"][0]["assetId"], "slot": 6}],
        },
    )
    assert invalid.status_code == 422
    more = {**m, "slots": [2, 3, 4, 5]}
    assert (await client.post(BASE + "/preview", json={"draft": {"material": more}})).status_code == 422
    card = await put(
        client,
        "person",
        img,
        views=[{"assetId": img["id"], "slot": i} for i in (1, 6, 7, 8)],
        profile={"baseConfirmed": True},
    )
    more.update(
        materialId=card["materialId"],
        revisionId=card["revisionId"],
        slots=[i for i in range(1, 33) if i not in (1, 6, 7, 8)],
    )
    full = await resolve(
        client, await new_task(client, {"material": more, "model": "fixture"}, purpose="person")
    )
    assert full["generate"] == 28 and full["targets"][-1]["slot"] == 32


async def test_material_mcp_and_task_only(client, app):
    issued = await token(client)
    async with mcp_client(app, issued) as session:
        face = await put_image(client, png(), purpose="material")
        created = await tool(
            session,
            "image_material_save",
            action="create",
            name="雪宁",
            kind="person",
            assetIds=[face["id"]],
            idempotencyRef="new",
        )
        assert created["views"][0]["slot"] == 6
        page = await tool(session, "image_search", collection="materials", kind="person", number=1)
        assert page["items"][0]["number"] == 1
        assert (await session.read_resource(AnyUrl("studio://image/materials"))).contents
        revised = await tool(
            session,
            "image_material_save",
            action="revise",
            materialId=created["materialId"],
            revisionId=created["revisionId"],
            views=[{"slot": 7, "assetId": face["id"], "label": "侧面"}],
            idempotencyRef="update",
        )
        assert revised["revision"] == 2
        task = await new_task(client)
        for private in (False, True):
            temp = await put_image(
                client, png(), purpose="temporary", taskId=task["taskId"], taskOnly=private
            )
            direct = await client.post(
                ROOT,
                json={"kind": "person", "name": "临时", "views": [{"assetId": temp["id"], "slot": 6}]},
            )
            assert direct.status_code == 404
            promoted = await client.post(
                f"{BASE}/assets/{temp['id']}/portrait", params={"taskId": task["taskId"]}
            )
            assert promoted.status_code == (422 if private else 201)
