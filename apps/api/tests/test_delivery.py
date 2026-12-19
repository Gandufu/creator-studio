"""Album transfer, immutable selection, and replays across the MCP and REST boundaries."""

import asyncio
import hashlib
import io
import json
import zipfile

from pydantic import AnyUrl

from app.modules.drive import service as drive

from .conftest import token
from .test_proposals import mcp_client, tool
from .test_review import ALBUM, BASE, GROUP, make, match, ok, returned
from .test_storage import connect


async def test_manifest_zip_and_replay(app, client):
    await connect(client)
    rt = app.state.runtime
    ws = rt.local_user.workspace_id
    row = (await make(client, app, 1, 2))[0]
    path = GROUP + "/" + row["groupId"]
    for n in range(2):
        await returned(client, row, n, ["orange", "lime"][n])
        row = ok(await client.get(path))
    a = ok(
        await client.post(path + "/review", headers=match(row["revision"]), json={"action": "approve"})
    )
    album_id = a["albumId"]
    url = ALBUM + "/" + album_id
    album = ok(await client.get(url))
    assert album["manifestState"] == "pending"
    assert await drive.run_one(rt, ws)
    assert ok(await client.get(url))["manifestState"] == "pending"
    assert await drive.run_one(rt, ws)
    assert await drive.run_one(rt, ws)
    assert not await drive.run_one(rt, ws)
    transfers = ok(await client.get("/api/v1/drive/jobs"))
    assert len(transfers) == 3 and all(j["state"] == "verified" for j in transfers), transfers
    remote = next(j for j in transfers if j["albumId"] == album_id)
    manifest = rt.storage.root / "test-drive" / remote["remoteId"]
    before = json.loads(manifest.read_bytes())
    assert [p["versionId"] for p in before["items"]] == [i["versionId"] for i in album["items"]]
    assert {p["fileId"] for p in before["items"]} == {j["remoteId"] for j in transfers if j["assetId"]}
    order = [item["id"] for item in reversed(album["items"])]
    ok(await client.patch(url, headers=match(1), json={"order": order, "coverItemId": order[0]}))
    assert await drive.run_one(rt, ws)
    assert not await drive.run_one(rt, ws)
    assert len(ok(await client.get("/api/v1/drive/jobs"))) == 3
    after = json.loads(manifest.read_bytes())
    assert after["revision"] == 2 and after["items"] == [
        {**before["items"][1], "position": 1},
        {**before["items"][0], "position": 2},
    ]
    assert ok(await client.get(url))["manifestState"] == "verified"
    async with mcp_client(app, await token(client)) as session:
        card = await tool(session, "image_review", action="get", groupId=row["groupId"])
        assert card["reviewState"] == "approved"
        found = await tool(session, "image_search", collection="groups", reviewState="approved")
        assert found["total"] == 1
        assert (await session.read_resource(AnyUrl("studio://image/gallery"))).contents
        ticket = await tool(
            session, "space_download_local", action="album", idempotencyRef="archive", albumId=album_id
        )
        first, second = sorted(
            await asyncio.gather(client.get(ticket["downloadUrl"]), client.get(ticket["downloadUrl"])),
            key=lambda r: r.status_code,
        )
        assert first.status_code == 200 and second.status_code == 409
        with zipfile.ZipFile(io.BytesIO(first.content)) as archive:
            assert len(archive.namelist()) == 3
            raw = archive.read("manifest.json")
            assert b"cs_pat_" not in raw and b"proof=" not in raw
            assert hashlib.sha256(raw).hexdigest() == ticket["manifestSha256"]
            files = json.loads(raw)["items"]
            assert len(files) == 2
            for n, f in enumerate(files):
                body = archive.read(f["filename"])
                assert f["prompt"] and f["versionId"] == after["items"][n]["versionId"]
                assert f["sha256"] == hashlib.sha256(body).hexdigest()
        created = await tool(
            session, "image_gallery", action="outfit", itemId=order[0], idempotencyRef="copy"
        )
        assert created["state"] == "draft" and not created["shots"]
        note = await tool(
            session,
            "image_review",
            action="comment",
            versionId=files[1]["versionId"],
            body="保持袖口样式",
            idempotencyRef="note",
        )
        assert note["source"] == "ai"
        feedback = await tool(
            session, "image_search", collection="comments", id=row["groupId"], q="袖口"
        )
        assert feedback["items"][0]["versionId"] == note["versionId"]
        history = await tool(session, "image_search", collection="versions", id=note["versionId"])
        assert history["items"][0]["comments"][0]["body"] == "保持袖口样式"
        assert (
            await session.call_tool("image_review", {"action": "approve", "groupId": row["groupId"]})
        ).isError
    pose = album["items"][0]["assetId"]
    ticket = ok(await client.post(BASE + "/exports", json={"action": "asset", "assetId": pose}))
    exp = rt.secrets.sign("download", {"id": ticket["downloadId"]}, ttl=-1)
    assert (
        await client.get(BASE + "/downloads/" + ticket["downloadId"], params={"proof": exp})
    ).status_code == 403


async def test_metrics_without_real_approval(app, client):
    await make(client, app)
    data = ok(await client.get(BASE + "/review/metrics"))
    assert data["positions"] == 0 and data["costs"] == []
    assert data["firstPassRate"] is None and data["averageRetries"] is None
