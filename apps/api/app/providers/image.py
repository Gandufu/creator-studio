"""Single-image provider boundary. Paid transport is never retried implicitly."""

import base64
import binascii
import hashlib
import io
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

import anyio
import httpx
from PIL import Image, ImageDraw, ImageOps

from app.core.errors import AppError

GEMINI_MODELS = ("gemini-3.1-flash-image", "gemini-3-pro-image", "gemini-nano-banana-3")
GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions"
MAX_INLINE_BYTES = 18 * 1024 * 1024
MAX_RESPONSE_BYTES = 64 * 1024 * 1024


@dataclass(frozen=True, slots=True)
class Picture:
    path: Path
    crop: tuple[float, float, float, float] | None = None


@dataclass(frozen=True, slots=True)
class RenderRequest:
    request_key: str
    model: str
    prompt: str
    aspect_ratio: str
    images: list[Picture]
    seed: int


@dataclass(frozen=True, slots=True)
class Generated:
    image: bytes
    mime: str
    remote_id: str | None
    usage: dict[str, Any]
    charged_minor: int | None


class ProviderError(AppError):
    def __init__(self, code: str, message: str, *, unknown: bool = False, accepted: bool = False):
        super().__init__(code, message, 503 if unknown else 422)
        self.unknown = unknown
        self.accepted = accepted or unknown


class ImageProvider(Protocol):
    async def generate(self, request: RenderRequest) -> Generated: ...


def _read_picture(source: Picture, edge: int) -> Image.Image:
    with Image.open(source.path) as original:
        image = ImageOps.exif_transpose(original)
        if source.crop:
            left, top, width, height = source.crop
            image = image.crop(
                (
                    round(left * image.width),
                    round(top * image.height),
                    round((left + width) * image.width),
                    round((top + height) * image.height),
                )
            )
        image.thumbnail((edge, edge), Image.Resampling.LANCZOS)
        if image.width < 1 or image.height < 1:
            raise ProviderError("INVALID_CROP", "取景范围过小")
        return image.convert("RGBA" if image.has_transparency_data else "RGB")


def normalized(ref: Picture) -> tuple[bytes, str]:
    # Normalization removes EXIF (including GPS) and bounds the size of each inline part.
    im = _read_picture(ref, 1536)
    with io.BytesIO() as buffer:
        mime = "image/png" if im.mode == "RGBA" else "image/jpeg"
        im.save(buffer, "PNG" if im.mode == "RGBA" else "JPEG", quality=94)
        return buffer.getvalue(), mime


def _encode(ref: Picture) -> dict[str, str]:
    raw, mime = normalized(ref)
    return {"type": "image", "mime_type": mime, "data": base64.b64encode(raw).decode("ascii")}


def payload(request: RenderRequest) -> dict[str, Any]:
    if request.model not in GEMINI_MODELS or len(request.images) > 14:
        raise ProviderError("MODEL_CAPABILITY", "模型或参考图数量不支持")
    parts = [{"type": "text", "text": request.prompt}]
    size = len(request.prompt.encode("utf-8"))
    for image in request.images:
        part = _encode(image)
        size += len(part["data"])
        if size > MAX_INLINE_BYTES:
            raise ProviderError("REFERENCE_SIZE", "参考图过大，请减少数量或缩小尺寸")
        parts.append(part)
    return {
        "model": request.model,
        "input": parts,
        "store": False,
        "response_format": {"type": "image", "aspect_ratio": request.aspect_ratio, "image_size": "1K"},
    }


def _decode(data: dict[str, Any]) -> Generated:
    images = [
        part
        for step in data.get("steps", [])
        if step.get("type") == "model_output"
        for part in step.get("content", [])
        if part.get("type") == "image" and part.get("data")
    ]
    if len(images) != 1:
        raise ProviderError("PROVIDER_NO_IMAGE", "未获得有效的单张结果", accepted=True)
    item = images[0]
    usage = {
        key: value
        for key, value in (data.get("usage") or {}).items()
        if isinstance(key, str) and isinstance(value, (int, float))
    }
    return Generated(
        base64.b64decode(item["data"], validate=True), item["mime_type"], data.get("id"), usage, None
    )


class _ImagesAPI:
    def __init__(self, client: httpx.AsyncClient, key: str):
        self.client = client
        self._key = key

    async def post(self, url: str, **fields: Any) -> tuple[dict, str | None]:
        try:
            async with self.client.stream(
                "POST",
                url,
                **fields,
                timeout=httpx.Timeout(300, connect=10),
            ) as response:
                if response.status_code in {400, 401, 403, 404, 413, 422, 429}:
                    code = {401: "MODEL_AUTH", 403: "MODEL_AUTH", 429: "MODEL_THROTTLED"}.get(
                        response.status_code, "MODEL_REJECTED"
                    )
                    raise ProviderError(code, "模型未接受本次请求")
                if response.status_code != 200:
                    raise ProviderError("MODEL_UNCERTAIN", "供应商受理状态待确认", unknown=True)
                body = bytearray()
                async for block in response.aiter_bytes(1024 * 1024):
                    body.extend(block)
                    if len(body) > MAX_RESPONSE_BYTES:
                        raise ProviderError("MODEL_SIZE", "返回的文件过大", accepted=True)
        except (httpx.ConnectError, httpx.ConnectTimeout, httpx.PoolTimeout) as exc:
            raise ProviderError("MODEL_UNREACHABLE", "未能连接模型服务") from exc
        except httpx.HTTPError as exc:
            raise ProviderError("MODEL_UNCERTAIN", "供应商受理状态待确认", unknown=True) from exc
        try:
            raw = await anyio.to_thread.run_sync(json.loads, body)
            if not isinstance(raw, dict):
                raise ValueError
            return raw, response.headers.get("x-request-id")
        except (KeyError, AttributeError, TypeError, binascii.Error, ValueError) as exc:
            raise ProviderError("MODEL_INVALID", "模型回执无法解析", unknown=True) from exc


class GeminiImages(_ImagesAPI):
    async def generate(self, request: RenderRequest) -> Generated:
        data = await anyio.to_thread.run_sync(payload, request)
        headers = {"x-goog-api-key": self._key, "Api-Revision": "2026-05-20"}
        raw, _ = await self.post(GEMINI_ENDPOINT, json=data, headers=headers)
        try:
            return await anyio.to_thread.run_sync(_decode, raw)
        except (KeyError, AttributeError, TypeError, binascii.Error, ValueError) as exc:
            raise ProviderError("MODEL_INVALID", "模型回执无法解析", accepted=True) from exc


OPENAI_MODELS = (
    "gpt-image-2.6-flare",
    "gpt-image-2.6-sunburst",
    "gpt-image-2.5-flare",
    "gpt-image-2.5-sunburst",
)
OPENAI_SIZES = {
    "1:1": "1024x1024",
    "3:4": "960x1280",
    "4:3": "1280x960",
    "9:16": "864x1536",
    "16:9": "1536x864",
}


def _openai_parts(pictures: list[Picture]) -> list[tuple[str, tuple[str, bytes, str]]]:
    files = []
    size = 0
    for i, picture in enumerate(pictures, 1):
        body, mime = normalized(picture)
        size += len(body)
        if size > 48 * 1024 * 1024:
            raise ProviderError("REFERENCE_SIZE", "参考图过大，请缩小尺寸")
        ext = "jpg" if mime == "image/jpeg" else "png"
        files.append(("image[]", (f"reference-{i:02}.{ext}", body, mime)))
    return files


def _openai_output(data: dict, request_id: str | None) -> Generated:
    images = data.get("data")
    if not isinstance(images, list) or len(images) != 1 or not images[0].get("b64_json"):
        raise ProviderError("PROVIDER_NO_IMAGE", "未获得有效的单张结果", accepted=True)
    usage = {k: v for k, v in (data.get("usage") or {}).items() if isinstance(v, (float, int))}
    return Generated(
        base64.b64decode(images[0]["b64_json"], validate=True), "image/png", request_id, usage, None
    )


class OpenAIImages(_ImagesAPI):
    base = "https://api.openai.com/v1/images/"

    async def generate(self, request: RenderRequest) -> Generated:
        size = OPENAI_SIZES.get(request.aspect_ratio)
        if not size or request.model not in OPENAI_MODELS or len(request.images) > 16:
            raise ProviderError("MODEL_CAPABILITY", "模型、画幅或参考图数量不支持")
        headers = {"Authorization": f"Bearer {self._key}"}
        values = {"model": request.model, "prompt": request.prompt, "size": size, "output_format": "png"}
        if request.images:
            files = await anyio.to_thread.run_sync(_openai_parts, request.images)
            raw, remote_id = await self.post(
                self.base + "edits", headers=headers, data={**values, "n": "1"}, files=files
            )
        else:
            raw, remote_id = await self.post(
                self.base + "generations", headers=headers, json={**values, "n": 1}
            )
        try:
            return await anyio.to_thread.run_sync(_openai_output, raw, remote_id)
        except (AttributeError, TypeError, ValueError, binascii.Error, KeyError) as exc:
            raise ProviderError("MODEL_INVALID", "模型回执无法解析", accepted=True) from exc


class ProofProvider:
    """An unmistakable contact sheet for offline engineering and interaction tests."""

    async def generate(self, request: RenderRequest) -> Generated:
        return await anyio.to_thread.run_sync(self._render, request)

    @staticmethod
    def _render(request: RenderRequest) -> Generated:
        a, b = map(int, request.aspect_ratio.split(":"))
        height = 720 if b >= a else round(720 * b / a)
        width = round(height * a / b)
        color = hashlib.sha256((request.prompt + str(request.seed)).encode()).digest()
        canvas = Image.new("RGB", (width, height), tuple(25 + c // 5 for c in color[:3]))
        draw = ImageDraw.Draw(canvas)
        count = len(request.images)
        if count:
            cols = 1 if count == 1 else min(3, count)
            rows = (count + cols - 1) // cols
            cell = (width // cols, (height - 48) // rows)
            for i, picture in enumerate(request.images):
                img = ImageOps.contain(_read_picture(picture, 720), cell)
                canvas.paste(
                    img,
                    (
                        (i % cols) * cell[0] + (cell[0] - img.width) // 2,
                        (i // cols) * cell[1] + (cell[1] - img.height) // 2,
                    ),
                )
        else:
            for i in range(18):
                x = color[i] * width // 255
                y = color[i + 1] * (height - 60) // 255
                radius = 12 + color[i + 3] // 4
                draw.ellipse((x - radius, y - radius, x + radius, y + radius), outline="white", width=2)
        draw.rectangle((0, height - 48, width, height), fill="black")
        draw.text(
            (12, height - 34),
            f"TEST PREVIEW   /   {request.seed:08x}   /   {count} REF",
            fill="white",
            font_size=15,
        )
        with io.BytesIO() as out:
            canvas.save(out, format="PNG")
            return Generated(out.getvalue(), "image/png", "mock-" + request.request_key, {}, 0)
