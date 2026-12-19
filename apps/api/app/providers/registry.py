import asyncio
import time
from typing import Any

import httpx

from app.core.config import Settings
from app.core.crypto import digest
from app.core.errors import AppError

from .drive import Drive, DriveOAuth, GoogleOAuth
from .test_drive import SandboxDrive


class ProviderRegistry:
    """One HTTP pool per process. No implicit redirects or automatic paid retries."""

    def __init__(self, config: Settings):
        self.config = config
        self.http = httpx.AsyncClient(timeout=httpx.Timeout(60, connect=10), follow_redirects=False)
        self.sandbox = SandboxDrive(config.cas_root) if config.enable_mock_providers else None
        self._access: dict[bytes, tuple[float, str]] = {}
        self._refresh = asyncio.Lock()

    async def close(self) -> None:
        self._access.clear()
        await self.http.aclose()

    def oauth(self, keys: dict[str, Any]) -> DriveOAuth:
        if self.sandbox:
            return self.sandbox
        if not keys.get("clientId") or not keys.get("clientSecret"):
            raise AppError("DRIVE_SETUP", "请先配置 Google 应用", 409)
        return GoogleOAuth(keys["clientId"], keys["clientSecret"], self.http)

    async def access_token(self, keys: dict[str, Any], refresh: str) -> str:
        token_key = digest(refresh)
        async with self._refresh:
            cached = self._access.get(token_key)
            if cached and cached[0] > time.monotonic():
                return cached[1]
            result = await self.oauth(keys).access(refresh)
            self._access = {k: v for k, v in self._access.items() if v[0] > time.monotonic()}
            self._access[token_key] = (time.monotonic() + 2700, result)
            return result

    def forget(self, refresh: str) -> None:
        self._access.pop(digest(refresh), None)

    async def drive(self, keys: dict[str, Any], refresh: str) -> Drive:
        return self.oauth(keys).files(await self.access_token(keys, refresh))

    def image(self, model: str, keys: dict[str, Any]):
        from .image import GEMINI_MODELS, OPENAI_MODELS, GeminiImages, OpenAIImages, ProofProvider

        if self.config.enable_mock_providers and model == "fixture":
            return ProofProvider()
        if not self.config.enable_mock_providers and keys.get("key") and keys.get("model") == model:
            if model in OPENAI_MODELS:
                return OpenAIImages(self.http, keys["key"])
            if model in GEMINI_MODELS:
                return GeminiImages(self.http, keys["key"])
        raise AppError("MODEL_UNAVAILABLE", "模型未配置或已停用", 409)
