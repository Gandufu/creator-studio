from typing import Any, NoReturn


class AppError(Exception):
    def __init__(self, code: str, message: str, http_status: int = 400, **details: Any) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.http_status = http_status
        self.details = details

    def data(self, request_id: str) -> dict[str, Any]:
        return {
            "code": self.code,
            "message": self.message,
            "requestId": request_id,
            "details": self.details,
        }


def not_found() -> NoReturn:
    raise AppError("NOT_FOUND", "找不到这条记录", 404)


def forbidden() -> NoReturn:
    raise AppError("FORBIDDEN", "权限不足", 403)


def unauthenticated() -> NoReturn:
    raise AppError("UNAUTHENTICATED", "请重新登录", 401)


def conflict(message: str = "内容已更新，请刷新后重试", **details: Any) -> NoReturn:
    raise AppError("REVISION_CONFLICT", message, 409, **details)


def invalid(message: str, **details: Any) -> NoReturn:
    raise AppError("INVALID_INPUT", message, 422, **details)
