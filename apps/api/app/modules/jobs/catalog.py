from uuid import uuid4

from app.core.crypto import fingerprint
from app.core.errors import AppError, invalid
from app.core.runtime import Scope
from app.modules.auth import service as auth
from app.providers.image import GEMINI_MODELS, OPENAI_MODELS, ImageProvider

from .schemas import ModelInfo, ProviderConfig

PROVIDERS = {"openai": OPENAI_MODELS, "gemini": GEMINI_MODELS}


async def configure(s: Scope, provider: str, data: ProviderConfig) -> None:
    s.actor.require_web(owner=True)
    if data.model not in PROVIDERS.get(provider, ()):
        invalid("模型不支持图片参考")
    if s.rt.config.enable_mock_providers:
        raise AppError("SANDBOX", "测试环境不保存真实模型凭据", 409)
    prior = await auth.credentials(s, provider)
    key = data.api_key.get_secret_value().strip() if data.api_key else prior.get("key")
    if not key or not key.isascii() or any(c.isspace() for c in key):
        invalid("请核对模型密钥")
    await auth.put_credentials(
        s,
        provider,
        {
            "key": key,
            "revision": str(uuid4()),
            "model": data.model,
            "ceilingMinor": data.ceiling_minor,
            "currency": data.currency,
        },
    )


async def available(s: Scope) -> list[ModelInfo]:
    if s.rt.config.enable_mock_providers:
        results = [
            ModelInfo(
                id="fixture",
                title="测试样片",
                provider="fixture",
                max_references=14,
                supports_baseline=True,
                ceiling_minor=0,
                currency="USD",
                ready=True,
                mock=True,
                revision="fixture-1",
            )
        ]
    else:
        results = []
        for provider, models in PROVIDERS.items():
            conf = await auth.credentials(s, provider)
            for model in models:
                ready = bool(conf.get("key") and model == conf.get("model"))
                cost = conf.get("ceilingMinor") if ready else None
                currency = conf.get("currency", "USD")
                results.append(
                    ModelInfo(
                        id=model,
                        title=model,
                        provider=provider,
                        max_references=16 if provider == "openai" else 14,
                        supports_baseline=True,
                        ceiling_minor=cost,
                        currency=currency,
                        ready=ready,
                        mock=False,
                        revision=fingerprint(
                            [provider, model, cost, currency, conf.get("revision"), "v1"]
                        ),
                    )
                )
    results.append(
        ModelInfo(
            id="harness",
            title="Harness 回传",
            provider="harness",
            max_references=16,
            supports_baseline=True,
            ceiling_minor=0,
            currency="USD",
            ready=True,
            mock=False,
            revision="harness-1",
        )
    )
    return results


async def configured(s: Scope, ident: str) -> ModelInfo:
    items = await available(s)
    for item in items:
        if item.id == ident and item.ready and item.ceiling_minor is not None:
            return item
    raise AppError("MODEL_UNAVAILABLE", "请在模型设置中配置生图模型和金额上限", 409)


async def provider(s: Scope, model: ModelInfo) -> ImageProvider:
    if model.provider == "harness":
        raise AppError("CLIENT_RENDER", "等待客户端回传", 409)
    keys = {} if model.mock else await auth.credentials(s, model.provider)
    return s.rt.providers.image(model.id, keys)
