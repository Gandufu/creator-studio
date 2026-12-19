"""A01, A08–10. Public REST behavior; only injected failures use internals."""

import asyncio
from uuid import uuid4

from sqlalchemy import func, select

from app.modules.gallery import service as gallery
from app.modules.jobs.models import ImageEvent

from .test_execution import BASE, new_task, resolve, submit
from .test_materials import choose, put
from .test_series import drain, matrix
from .test_storage import png, put_image

GROUP = BASE + "/groups"
ALBUM = BASE + "/albums"


def match(revision):
    return {"If-Match": str(revision)}


def ok(reply):
    assert reply.is_success, reply.text[:350]
    return reply.json()["data"]


async def make(client, app, groups=1, shots=1):
    task = await new_task(client, matrix(groups, shots))
    await submit(client, await resolve(client, task))
    await drain(app.state.runtime)
    return ok(await client.get(GROUP, params={"id": task["taskId"]}))


async def returned(client, g, shot=0, color="red", base=None):
    old = g["shots"][shot]
    target = base or old["target"]["id"]
    img = await put_image(client, png(color), purpose="return", returnVersionId=target)
    url = BASE + "/shots/" + old["id"] + "/upload"
    body = {"assetId": img["id"], "basedOn": target}
    headers = {**match(g["revision"]), "Idempotency-Key": str(uuid4())}
    first = ok(await client.post(url, json=body, headers=headers))
    assert ok(await client.post(url, json=body, headers=headers))["id"] == first["id"]
    return first


async def test_versions_and_decision(client, app, monkeypatch):
    g = (await make(client, app))[0]
    gid = g["groupId"]
    endpoint = GROUP + "/" + gid
    detail = ok(await client.get(endpoint))
    assert not detail["ready"] and len(detail["versions"]) == 1
    v1 = detail["versions"][0]
    comment = ok(
        await client.post(BASE + f"/versions/{v1['id']}/comments", json={"body": "袖口比例需要调整"})
    )
    assert comment["versionId"] == v1["id"]
    assert (
        await client.post(endpoint + "/review", headers=match(g["revision"]), json={"action": "approve"})
    ).status_code == 422
    second = await returned(client, g)
    assert second["parentId"] == v1["id"] and not second["comments"]
    late = await returned(client, g, color="yellow")
    assert late["late"]
    new = ok(await client.get(endpoint))
    assert new["ready"] and new["selectedCount"] == 1 and new["shots"][0]["target"]["id"] == second["id"]
    assert new["versions"][-1]["comments"][0]["body"] == "袖口比例需要调整"
    shot = BASE + "/shots/" + new["shots"][0]["id"]
    assert len(ok(await client.get(shot + "/versions"))) == 3
    chosen = ok(
        await client.post(
            shot + "/select", headers=match(new["revision"]), json={"versionId": late["id"]}
        )
    )
    assert chosen["shots"][0]["target"]["id"] == late["id"]

    async def decision(action, group):
        return await client.post(
            endpoint + "/review",
            headers=match(group["revision"]),
            json={"action": action, "style": "雪景逆光"},
        )

    cancelled = ok(await decision("cancel", chosen))
    assert cancelled["reviewState"] == "cancelled"
    assert (await decision("approve", cancelled)).status_code == 409
    restored = ok(await decision("restore", cancelled))
    result = ok(
        await client.get(GROUP, params={"source": "manual", "q": "袖口", "reviewState": "pending"})
    )
    assert result[0]["commentCount"] == 1 and len(result) == 1
    assert not ok(await client.get(GROUP, params={"source": "ai"}))
    original = gallery.approve

    async def interrupted(*args):
        await original(*args)
        from app.core.errors import AppError

        raise AppError("INTERRUPTED", "interrupted", 503)

    with monkeypatch.context() as patch:
        patch.setattr(gallery, "approve", interrupted)
        assert (await decision("approve", restored)).status_code == 503
    assert not ok(await client.get(ALBUM))
    assert ok(await client.get(endpoint))["reviewState"] == "pending"
    a, b = await asyncio.gather(*[decision("approve", restored) for _ in range(2)])
    assert ok(a)["albumId"] == ok(b)["albumId"]
    album = ok(await client.get(ALBUM + "/" + ok(a)["albumId"]))
    assert album["items"][0]["versionId"] == late["id"] and album["style"] == "雪景逆光"
    async with app.state.runtime.db.transaction() as db:
        assert (
            await db.scalar(
                select(func.count())
                .select_from(ImageEvent)
                .where(ImageEvent.event_type == "group.approved")
            )
            == 1
        )


async def test_import_reuse_seven(client):
    async def material(kind, name, color):
        return choose(
            await put(
                client, kind, await put_image(client, png(color), purpose="material", kind=kind), name
            )
        )

    actor = await material("person", "雪宁", "navy")
    dresses = [await material("wear", "青衣", "teal"), await material("wear", "绛红", "red")]
    ids = [(await put_image(client, png(f"rgb(0,10,{i})"), purpose="external"))["id"] for i in range(8)]
    entries = [
        {"portraits": {"A": actor}, "outfits": {"A": dresses[int(n >= 4)]}, "caption": f"第 {n + 1} 张"}
        for n in range(7)
    ]
    album = ok(
        await client.post(
            ALBUM + "/import",
            json={
                "title": "落雪",
                "style": "雪景逆光",
                "subject": "写真",
                "assetIds": ids[:7],
                "entries": entries,
            },
        )
    )
    await client.post(
        ALBUM + "/import", json={"title": "单张", "style": "雪景逆光", "assetIds": [ids[-1]]}
    )
    assert len(ok(await client.get(ALBUM))) == 1
    assert len(ok(await client.get(ALBUM, params={"view": "images"}))) == 8
    styles = ok(await client.get(ALBUM, params={"view": "styles"}))
    assert styles[0]["styleCount"] == 2
    assert ok(await client.get(ALBUM + "/facets"))["people"][0]["name"] == "雪宁"
    assert (
        ok(
            await client.get(
                ALBUM,
                params={
                    "q": "雪宁",
                    "person": album["people"][0]["materialId"],
                    "style": "雪景逆光",
                    "number": 1,
                },
            )
        )[0]["total"]
        == 7
    )
    root = ALBUM + "/" + album["id"]
    next_task = ok(await client.post(root + "/reuse", json={"mode": "album"}))
    draft = next_task["draft"]
    draft["model"] = "fixture"
    solved = await resolve(client, next_task, draft)
    looks = [
        [b["name"] for b in shot["bindings"] if b["kind"] == "wear"][0] for shot in solved["targets"]
    ]
    assert looks == ["青衣"] * 4 + ["绛红"] * 3
    frames = draft["plan"]["groups"][0]["shots"]
    frames[-1]["outfitOverrides"]["A"] = dresses[0]
    assert (
        await client.post(BASE + "/preview", json={"taskId": next_task["taskId"], "draft": draft})
    ).status_code == 422
    for row in frames:
        row.pop("outfitOverrides", None)
    draft["plan"]["groups"][0]["outfits"]["A"] = dresses[1]
    solved = await resolve(client, solved, draft)
    assert all(x["inputs"][1]["label"] == "绛红" for x in solved["targets"])
    reused = ok(
        await client.post(
            root + "/reuse",
            json={"mode": "style", "taskId": next_task["taskId"], "revision": solved["revision"]},
        )
    )
    assert reused["draft"]["plan"]["portraits"]["A"] == actor
    assert reused["draft"]["plan"]["references"] == [{"purpose": "style", "assetId": ids[0]}]
    assert ok(await client.post(root + "/template", json={"name": "雪光"}))["kind"] == "template"
    order = [x["id"] for x in reversed(album["items"])]
    edited = ok(
        await client.patch(root, headers=match(1), json={"order": order, "coverItemId": order[0]})
    )
    assert (
        edited["coverItemId"] == order[0]
        and [x["id"] for x in edited["items"]] == order
        and edited["number"] == album["number"]
    )
    assert (await client.patch(root, headers=match(1), json={"order": order})).status_code == 409


async def test_page_and_per_group(client, app):
    for n in (6, 6, 1):
        await make(client, app, n)
    first = await client.get(GROUP)
    assert len(ok(first)) == 12 and first.json()["meta"]["total"] == 13
    assert len(ok(await client.get(GROUP, params={"page": 2}))) == 1
    assert len(ok(await client.get(GROUP, params={"state": "succeeded", "pageSize": 24}))) == 13
    groups = await make(client, app, 3, 6)
    group = next(g for g in groups if g["groupNo"] == 2)
    ref = GROUP + "/" + group["groupId"]
    for i in range(6):
        await returned(client, group, i, color=f"rgb(20,10,{i})")
        group = ok(await client.get(ref))
    assert group["ready"] and group["selectedCount"] == 6
    ok(await client.post(ref + "/review", headers=match(group["revision"]), json={"action": "approve"}))
    assert len(ok(await client.get(ALBUM, params={"view": "images"}))) == 6
    assert len(ok(await client.get(GROUP, params={"reviewState": "approved"}))) == 1
