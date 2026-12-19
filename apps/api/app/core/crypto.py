"""Workspace-bound credential envelopes and purpose-specific, expiring receipts."""

import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Any

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from .config import Settings
from .errors import AppError


def digest(value: str) -> bytes:
    return hashlib.sha256(value.encode()).digest()


def canonical(value: object) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False, ensure_ascii=False)


def fingerprint(value: object) -> str:
    return digest(canonical(value)).hex()


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii")


class Secrets:
    def __init__(self, config: Settings) -> None:
        self._cipher = AESGCM(bytes.fromhex(config.app_encryption_key.get_secret_value()))
        self._key = bytes.fromhex(config.app_signing_secret.get_secret_value())

    def seal(self, value: str, context: str) -> str:
        iv = secrets.token_bytes(12)
        encrypted = self._cipher.encrypt(iv, value.encode(), context.encode())
        return ":".join(("v1", _b64(iv), _b64(encrypted[-16:]), _b64(encrypted[:-16])))

    def open(self, envelope: str, context: str) -> str:
        version, iv, tag, content = envelope.split(":")
        if version != "v1":
            raise ValueError("不支持的密文版本")
        decode = base64.urlsafe_b64decode
        return self._cipher.decrypt(decode(iv), decode(content) + decode(tag), context.encode()).decode()

    def signature(self, purpose: str, value: str) -> str:
        return _b64(hmac.digest(self._key, f"{purpose}:{value}".encode(), "sha256"))

    def sign(self, purpose: str, claims: dict[str, Any], ttl: int = 300) -> str:
        body = _b64(canonical({**claims, "exp": int(time.time()) + ttl}).encode())
        return body + "." + self.signature(purpose, body)

    def verify(self, purpose: str, ticket: str) -> dict[str, Any]:
        try:
            body, sig = ticket.split(".", 1)
            if len(ticket) > 8192 or not hmac.compare_digest(self.signature(purpose, body), sig):
                raise ValueError
            data = json.loads(base64.urlsafe_b64decode(body))
            if data["exp"] <= int(time.time()):
                raise ValueError
            return data
        except (ValueError, KeyError, TypeError) as exc:
            raise AppError("INVALID_RECEIPT", "凭证无效或已过期", 403) from exc
