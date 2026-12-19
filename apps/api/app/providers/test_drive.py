"""Isolated Drive transport, used only with ENABLE_MOCK_PROVIDERS."""

import json
import os
import secrets
from collections.abc import AsyncIterator
from pathlib import Path
from urllib.parse import urlencode

import anyio

from app.storage.cas import checksum, file_chunks

from .drive import FOLDER, DriveError, FileMeta, valid_id


class SandboxDrive:
    def __init__(self, root: Path):
        self.root = root / "test-drive"
        self.folders_by_id: dict[str, FileMeta] = {}

    def authorize(self, state: str, challenge: str, redirect: str) -> str:
        return redirect + "?" + urlencode({"state": state, "code": "isolated-test"})

    async def exchange(self, code: str, verifier: str, redirect: str) -> tuple[str, str]:
        if code != "isolated-test":
            raise DriveError("DRIVE_REAUTHORIZE", "模拟授权未完成")
        return "mock@example.invalid", secrets.token_urlsafe()

    async def access(self, refresh: str) -> str:
        return "sandbox"

    def files(self, access_token: str) -> "SandboxDrive":
        return self

    async def metadata(self, ident: str) -> FileMeta:
        path = anyio.Path(self.root / valid_id(ident))
        try:
            values = json.loads(await (path.with_suffix(".json")).read_text())
        except FileNotFoundError as exc:
            raise DriveError("DRIVE_MISSING", "云盘文件不存在") from exc
        if values["mime"] == FOLDER:
            return FileMeta(**values, writable=True)
        if not await path.is_file():
            raise DriveError("DRIVE_MISSING", "文件尚未上传")
        return FileMeta(
            **values,
            size=(await path.stat()).st_size,
            sha256=await anyio.to_thread.run_sync(checksum, Path(path)),
            readable=True,
        )

    async def folders(self, page_token: str | None) -> tuple[list[FileMeta], str | None]:
        dirs = []
        async for item in anyio.Path(self.root).glob("folder-*.json"):
            dirs.append(await self.metadata(item.stem))
        return dirs, None

    async def folder(self, name: str, parent: str | None, marker: str) -> FileMeta:
        ident = "folder-" + valid_id(marker)
        await anyio.Path(self.root).mkdir(parents=True, exist_ok=True)
        await anyio.Path(self.root / (ident + ".json")).write_text(
            json.dumps(dict(id=ident, name=name, mime=FOLDER, parent=parent))
        )
        return await self.metadata(ident)

    async def reserve_id(self) -> str:
        return secrets.token_hex(16)

    async def begin(
        self, ident: str, name: str, mime: str, size: int, parent: str, *, replace: bool
    ) -> str:
        if not (await self.metadata(parent)).writable:
            raise DriveError("DRIVE_FORBIDDEN", "没有写入权限")
        await anyio.Path(self.root / (valid_id(ident) + ".json")).write_text(
            json.dumps(dict(id=ident, name=name, mime=mime, parent=parent))
        )
        await anyio.Path(self.root / (ident + ".partial")).write_bytes(b"")
        return ident

    async def transfer(self, session: str, total: int, offset: int, chunk: bytes | None) -> int:
        target = self.root / valid_id(session)
        part = anyio.Path(target.with_suffix(".partial"))
        if not await part.exists():
            if await anyio.Path(target).exists():
                return (await anyio.Path(target).stat()).st_size
            raise DriveError("DRIVE_EXPIRED", "续传已过期", retry=True)
        pos = (await part.stat()).st_size
        if chunk and offset == pos:
            async with await anyio.open_file(part, "ab") as f:
                pos += await f.write(chunk)
            if pos == total:
                await anyio.to_thread.run_sync(os.replace, part, target)
        return pos

    async def download(self, ident: str) -> AsyncIterator[bytes]:
        async for part in file_chunks(self.root / valid_id(ident)):
            yield part
