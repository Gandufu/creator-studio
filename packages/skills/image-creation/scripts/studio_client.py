"""Studio transport for authorized images. No keys or transfer URLs in command output."""

import asyncio
import hashlib
import os
from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import urlsplit
from uuid import UUID, uuid4

import httpx
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

CHUNK = 1024 * 1024
EXT = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}


def checked_path(path: Path) -> Path:
    protected = {"library", ".studio-local"}
    if protected.intersection(path.parts):
        raise ValueError("file unavailable")
    target = path.resolve(strict=True)
    if protected.intersection(target.parts):
        raise ValueError("file unavailable")
    return target


def describe(path: Path) -> dict:
    with path.open("rb") as source:
        header = source.read(12)
        source.seek(0)
        sha = hashlib.file_digest(source, "sha256").hexdigest()
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        mime = "image/png"
    elif header.startswith(b"\xff\xd8\xff"):
        mime = "image/jpeg"
    elif header.startswith(b"RIFF") and header[8:12] == b"WEBP":
        mime = "image/webp"
    else:
        raise ValueError("unsupported image")
    return {"mimeType": mime, "byteSize": path.stat().st_size, "sha256": sha}


async def chunks(path: Path):
    with path.open("rb") as f:
        while chunk := await asyncio.to_thread(f.read, CHUNK):
            yield chunk


class Studio:
    def __init__(self, session: ClientSession, origin: str):
        self.session = session
        self.origin = urlsplit(origin)

    def address(self, receipt: dict, kind: str) -> str:
        url = receipt[kind + "Url"]
        parsed = urlsplit(url)
        if (parsed.scheme, parsed.netloc, parsed.path) != (
            self.origin.scheme,
            self.origin.netloc,
            f"/api/v1/image/{kind}s/" + str(UUID(receipt[kind + "Id"])),
        ):
            raise ValueError("refusing cross-origin transfer")
        return url

    async def call(self, name: str, **args) -> dict:
        response = await self.session.call_tool(
            name, args, meta={"skillVersion": "image-creation@1.0.0"}
        )
        data = response.structuredContent or {}
        if response.isError or not data:
            raise ValueError(data.get("error", {}).get("code", "STUDIO_ERROR"))
        return data

    async def upload(self, path: Path, use: dict, tags: dict | None = None) -> dict:
        path = checked_path(path)
        if not path.is_file():
            raise ValueError("file unavailable")
        info = await asyncio.to_thread(describe, path)
        key = str(uuid4())
        pre = await self.call(
            "image_asset_import",
            source="prepare",
            idempotencyRef=key + "-prepare",
            **info,
            **use,
            **(tags or {}),
        )
        async with httpx.AsyncClient(trust_env=False, follow_redirects=False, timeout=120) as direct:
            sent = await direct.put(
                self.address(pre, "upload"),
                headers={"Content-Length": str(info["byteSize"]), "Content-Type": info["mimeType"]},
                content=chunks(path),
            )
            sent.raise_for_status()
            receipt = sent.json()["data"]["receiptId"]
        asset = await self.call(
            "image_asset_import",
            source="upload",
            receiptId=receipt,
            idempotencyRef=key + "-upload",
            **use,
        )
        if asset["asset"]["sha256"] != info["sha256"]:
            raise ValueError("checksum mismatch")
        return {"assetId": asset["assetId"], "purpose": use["purpose"], "sha256": info["sha256"]}

    async def pull(self, run: str, group: int, shot: int, folder: Path) -> dict:
        folder = checked_path(folder)
        if not folder.is_dir():
            raise ValueError("invalid destination")
        state = await self.call("image_run", action="get", runId=str(UUID(run)))
        frame = next((f for f in state["targets"] if (f["group"], f["shot"]) == (group, shot)), None)
        if not frame or state["status"] != "awaiting_upload" or frame["target"]["state"] != "queued":
            raise ValueError("SHOT_NOT_READY")
        version = frame["target"]["id"]
        files = []
        async with httpx.AsyncClient(trust_env=False, follow_redirects=False, timeout=90) as direct:
            for pos, item in enumerate(frame["inputs"], 1):
                if item["position"] != pos:
                    raise ValueError("invalid input order")
                ticket = await self.call(
                    "space_download_local",
                    action="input",
                    versionId=version,
                    position=pos,
                    idempotencyRef=str(uuid4()),
                )
                dest = folder / f"{UUID(version)}-{pos:02}.{EXT[ticket['mimeType']]}"
                if dest.is_symlink():
                    raise ValueError("invalid destination")
                if not dest.exists():
                    async with direct.stream("GET", self.address(ticket, "download")) as reply:
                        reply.raise_for_status()
                        with dest.open("xb") as out:
                            try:
                                async for chunk in reply.aiter_bytes(CHUNK):
                                    out.write(chunk)
                                    if out.tell() > ticket["byteSize"]:
                                        raise ValueError("download size exceeded")
                                out.flush()
                                if describe(dest)["sha256"] != ticket["sha256"]:
                                    raise ValueError("checksum mismatch")
                            except BaseException:
                                dest.unlink(missing_ok=True)
                                raise
                elif describe(dest)["sha256"] != ticket["sha256"]:
                    raise ValueError("destination exists")
                files.append(
                    {
                        "path": str(dest),
                        "position": pos,
                        "role": item["purpose"],
                        "sha256": ticket["sha256"],
                    }
                )
        prompt = frame["finalPrompt"].encode("utf-8")
        prompt_path = folder / f"{UUID(version)}-prompt.txt"
        if prompt_path.is_symlink():
            raise ValueError("invalid destination")
        if prompt_path.exists():
            if not prompt_path.is_file() or prompt_path.read_bytes() != prompt:
                raise ValueError("PROMPT_FILE_CONFLICT")
        else:
            with prompt_path.open("xb") as out:
                out.write(prompt)
        return {
            "runId": run,
            "promptPath": str(prompt_path),
            "versionId": version,
            "groupId": frame["groupId"],
            "shotId": frame["shotId"],
            "prompt": frame["finalPrompt"],
            "aspectRatio": state.get("aspectRatio"),
            "inputs": files,
        }

    async def deliver(self, version: str, prompt: str, file: Path, engine: str) -> dict:
        version = str(UUID(version))
        result = await self.upload(file, {"purpose": "return", "returnVersionId": version})
        digest = hashlib.sha256(prompt.encode()).hexdigest()
        return await self.call(
            "image_review",
            action="deliver",
            versionId=version,
            assetId=result["assetId"],
            engine=engine,
            promptHash=digest,
            idempotencyRef=version + "-" + result["assetId"],
        )


@asynccontextmanager
async def connect():
    origin = os.environ.get("CREATOR_STUDIO_URL", "http://127.0.0.1:4390").rstrip("/")
    base = urlsplit(origin)
    if (
        not base.hostname
        or base.scheme not in ("http", "https")
        or base.path
        or base.username is not None
        or base.password is not None
        or base.fragment
        or base.query
        or (base.scheme == "http" and base.hostname not in {"127.0.0.1", "localhost", "::1"})
    ):
        raise ValueError("invalid origin")
    token = os.environ["CREATOR_STUDIO_TOKEN"]
    if not token.startswith("cs_pat_"):
        raise ValueError("invalid token")
    async with (
        httpx.AsyncClient(
            headers={"Authorization": "Bearer " + token}, trust_env=False, follow_redirects=False
        ) as http,
        streamable_http_client(origin + "/mcp", http_client=http) as (reader, writer, _),
        ClientSession(reader, writer) as session,
    ):
        await session.initialize()
        yield Studio(session, origin)
