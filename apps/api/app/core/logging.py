import logging
import sys
from typing import Any

import structlog
from structlog.typing import EventDict

_SECRET_FIELDS = {
    "password",
    "token",
    "api_key",
    "secret",
    "authorization",
    "cookie",
    "session",
    "access_token",
    "refresh_token",
    "ticket",
    "code_verifier",
    "authorization_code",
    "signature",
    "proof",
    "client_secret",
    "set_cookie",
    "x_csrf_token",
    "x_goog_api_key",
    "download_url",
    "upload_url",
    "final_prompt",
    "auto_prompt",
    "prompt",
    "url",
}


_PROTECTED = frozenset(field.replace("_", "") for field in _SECRET_FIELDS)


def _sensitive(field: object) -> bool:
    return str(field).casefold().replace("_", "").replace("-", "") in _PROTECTED


def redact(_: object, __: str, event: EventDict) -> EventDict:
    def clean(value: Any) -> Any:
        if isinstance(value, dict):
            return {k: "[redacted]" if _sensitive(k) else clean(v) for k, v in value.items()}
        if isinstance(value, (tuple, list)):
            return [clean(v) for v in value]
        return value

    return clean(event)


def configure() -> None:
    # HTTP clients and the access logger include callback and upload query parameters by default.
    for name in ("httpx", "httpcore", "uvicorn.access", "mcp", "sqlalchemy.engine", "botocore"):
        logging.getLogger(name).setLevel(logging.WARNING)
    structlog.configure(
        processors=[
            structlog.processors.TimeStamper(fmt="iso"),
            structlog.stdlib.add_log_level,
            redact,
            structlog.processors.JSONRenderer(ensure_ascii=False),
        ],
        logger_factory=structlog.PrintLoggerFactory(file=sys.stderr),
        cache_logger_on_first_use=True,
    )
