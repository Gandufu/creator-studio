"""Immutable objects. Only server-computed keys can address the local cache."""

import hashlib
import os
import re
import tempfile
from collections.abc import AsyncIterable, AsyncIterator
from dataclasses import dataclass
from pathlib import Path
from uuid import UUID

import anyio
from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.config import Settings
from app.core.errors import AppError

from .s3 import S3Mirror

CHUNK = 1024 * 1024
MIMES = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}
EXT = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
MAX_PIXELS = 64_000_000


@dataclass(frozen=True, slots=True)
class ImageInfo:
    key: str
    sha256: str
    size: int
    width: int
    height: int
    mime: str


def _inspect(path: Path, claimed: str | None) -> tuple[int, int, str]:
    try:
        with Image.open(path) as im:
            mime = MIMES.get(im.format or "")
            if not mime or claimed and mime != claimed:
                raise AppError("UNSUPPORTED_MEDIA", "仅支持真实的 PNG、JPEG 和 WebP 图片", 415)
            if im.width * im.height > MAX_PIXELS or getattr(im, "is_animated", False):
                raise AppError("IMAGE_DIMENSIONS", "图片尺寸过大或包含动画", 422)
            im.verify()
        with Image.open(path) as im:
            im.load()
            return *ImageOps.exif_transpose(im).size, mime
    except (
        Image.DecompressionBombError,
        UnidentifiedImageError,
        ValueError,
        OSError,
        SyntaxError,
    ) as exc:
        raise AppError("INVALID_IMAGE", "图片无法解码", 415) from exc


async def file_chunks(path: Path, chunk_size: int = CHUNK) -> AsyncIterator[bytes]:
    async with await anyio.open_file(path, "rb") as handle:
        while data := await handle.read(chunk_size):
            yield data


def checksum(path: Path) -> str:
    with path.open("rb") as fp:
        return hashlib.file_digest(fp, "sha256").hexdigest()


def _new_temp(root: Path) -> Path:
    root.mkdir(mode=0o700, parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=root, prefix=".incoming-", delete=False) as fp:
        return Path(fp.name)


def _commit(temp: Path, dest: Path) -> None:
    dest.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with temp.open("rb") as handle:
        os.fsync(handle.fileno())
    os.replace(temp, dest)


def _thumbnail(source: Path, target: Path, edge: int) -> None:
    if target.is_file():
        return
    tmp = _new_temp(target.parent)
    try:
        with Image.open(source) as image:
            image.thumbnail((edge, edge), Image.Resampling.LANCZOS)
            ImageOps.exif_transpose(image).save(tmp, format="WEBP", quality=88)
        _commit(tmp, target)
    finally:
        tmp.unlink(missing_ok=True)


class BlobStorage:
    def __init__(self, config: Settings):
        self.root = config.cas_root
        self.limit = config.max_upload_bytes
        self.mirror = S3Mirror(config) if config.storage_driver == "s3" else None

    def path(self, key: str) -> Path:
        if not re.fullmatch(r"[0-9a-f]{32}/[0-9a-f]{2}/[0-9a-f]{64}", key):
            raise AppError("BAD_OBJECT_KEY", "文件索引无效", 409)
        return self.root / key

    async def put_stream(
        self,
        workspace_id: UUID,
        chunks: AsyncIterable[bytes],
        *,
        claimed: str | None = None,
        declared_size: int | None = None,
        expected_sha: str | None = None,
        restore: bool = False,
    ) -> ImageInfo:
        if declared_size is not None and declared_size > self.limit:
            raise AppError("FILE_TOO_LARGE", "图片超过上传限制", 413)
        tmp = await anyio.to_thread.run_sync(_new_temp, self.root / "incoming")
        size = 0
        digest = hashlib.sha256()
        try:
            async with await anyio.open_file(tmp, "wb") as fp:
                async for chunk in chunks:
                    size += len(chunk)
                    if size > self.limit:
                        raise AppError("FILE_TOO_LARGE", "图片超过上传限制", 413)
                    digest.update(chunk)
                    await fp.write(chunk)
            sha = digest.hexdigest()
            if size == 0:
                raise AppError("EMPTY_FILE", "不能上传空文件", 422)
            if (declared_size is not None and size != declared_size) or (
                expected_sha and sha != expected_sha
            ):
                raise AppError("CHECKSUM_MISMATCH", "文件不完整，请重试", 422)
            width, height, mime = await anyio.to_thread.run_sync(_inspect, tmp, claimed)
            key = f"{workspace_id.hex}/{sha[:2]}/{sha}"
            dest = self.path(key)
            if self.mirror and not restore:
                await anyio.to_thread.run_sync(self.mirror.put, tmp, key, sha, size)
            await anyio.to_thread.run_sync(_commit, tmp, dest)
            return ImageInfo(key, sha, size, width, height, mime)
        finally:
            with anyio.CancelScope(shield=True):
                await anyio.Path(tmp).unlink(missing_ok=True)

    async def cached(self, key: str, sha: str, size: int) -> Path | None:
        path = self.path(key)
        file = anyio.Path(path)
        if await file.is_file() and (await file.stat()).st_size == size:
            return path
        if self.mirror:
            temp = await anyio.to_thread.run_sync(_new_temp, self.root / "incoming")
            try:
                if await anyio.to_thread.run_sync(self.mirror.get, key, temp):
                    if (await anyio.Path(temp).stat()).st_size != size or await anyio.to_thread.run_sync(
                        checksum, temp
                    ) != sha:
                        raise AppError("CORRUPT_STORAGE", "缓存校验失败", 409)
                    await anyio.to_thread.run_sync(_commit, temp, path)
                    return path
            finally:
                with anyio.CancelScope(shield=True):
                    await anyio.Path(temp).unlink(missing_ok=True)
        return None

    async def thumbnail(self, key: str, edge: int) -> Path:
        if edge not in (256, 640, 1280):
            raise AppError("BAD_SIZE", "缩略图尺寸无效", 422)
        source = self.path(key)
        dest = self.root / "thumbs" / str(edge) / (key + ".webp")
        await anyio.to_thread.run_sync(_thumbnail, source, dest, edge)
        return dest
