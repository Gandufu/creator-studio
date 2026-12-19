"""Narrow Drive v3 surface shared by the sync worker and the Picker importer."""

import re
from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Any, Protocol
from urllib.parse import urlencode, urlsplit

import httpx

from app.core.errors import AppError
from app.storage.cas import CHUNK

FOLDER = "application/vnd.google-apps.folder"
DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file"
API = "https://www.googleapis.com/drive/v3"
UPLOAD = "https://www.googleapis.com/upload/drive/v3/files"
TOKEN_URL = "https://oauth2.googleapis.com/token"
FIELDS = "id,name,parents,size,sha256Checksum,mimeType,trashed,capabilities(canAddChildren,canDownload)"
DRIVE_CHUNK = 8 * 1024 * 1024


class DriveError(AppError):
    def __init__(self, code: str, message: str, *, retry: bool = False):
        super().__init__(code, message, 503 if retry else 409)
        self.retry = retry


@dataclass(frozen=True, slots=True)
class FileMeta:
    id: str
    name: str
    mime: str
    parent: str | None = None
    size: int = 0
    sha256: str | None = None
    writable: bool = False
    readable: bool = False

    @classmethod
    def parse(cls, data: dict[str, Any]) -> "FileMeta":
        if data.get("trashed"):
            raise DriveError("DRIVE_MISSING", "云盘文件已移入回收站")
        access = data.get("capabilities", {})
        return cls(
            data["id"],
            data["name"],
            data["mimeType"],
            next(iter(data.get("parents", [])), None),
            int(data.get("size", 0)),
            data.get("sha256Checksum"),
            access.get("canAddChildren", False),
            access.get("canDownload", False),
        )


class Drive(Protocol):
    async def metadata(self, ident: str) -> FileMeta: ...
    async def folders(self, page_token: str | None) -> tuple[list[FileMeta], str | None]: ...
    async def folder(self, name: str, parent: str | None, marker: str) -> FileMeta: ...
    async def reserve_id(self) -> str: ...
    async def begin(
        self, ident: str, name: str, mime: str, size: int, parent: str, *, replace: bool
    ) -> str: ...
    async def transfer(self, session: str, total: int, offset: int, chunk: bytes | None) -> int: ...
    def download(self, ident: str) -> AsyncIterator[bytes]: ...


class DriveOAuth(Protocol):
    def authorize(self, state: str, challenge: str, redirect: str) -> str: ...
    async def exchange(self, code: str, verifier: str, redirect: str) -> tuple[str, str]: ...
    async def access(self, refresh: str) -> str: ...
    def files(self, access_token: str) -> Drive: ...


def _check(response: httpx.Response) -> None:
    status = response.status_code
    if 200 <= status < 300:
        return
    if status == 401:
        raise DriveError("DRIVE_REAUTHORIZE", "请重新连接 Google Drive")
    if status == 404:
        raise DriveError("DRIVE_MISSING", "云盘文件或目录不可用")
    if status == 409:
        raise DriveError("DRIVE_CONFLICT", "文件已存在，正在核对", retry=True)
    reason = ""
    if response.is_stream_consumed:
        try:
            payload = response.json()
            reason = payload["error"]["errors"][0]["reason"]
        except (ValueError, IndexError, KeyError, TypeError):
            pass
    if status == 429 or status >= 500 or reason in {"userRateLimitExceeded", "rateLimitExceeded"}:
        raise DriveError("DRIVE_BUSY", "云盘繁忙，等待重试", retry=True)
    if reason == "storageQuotaExceeded":
        raise DriveError("DRIVE_QUOTA", "云盘可用空间不足")
    if status == 403:
        raise DriveError("DRIVE_FORBIDDEN", "云盘权限不足")
    raise DriveError("DRIVE_REJECTED", "云盘请求未完成")


class GoogleOAuth:
    def __init__(self, client_id: str, client_secret: str, client: httpx.AsyncClient):
        self.client_id = client_id
        self._secret = client_secret
        self.http = client

    def authorize(self, state: str, challenge: str, redirect: str) -> str:
        params = {
            "response_type": "code",
            "client_id": self.client_id,
            "scope": DRIVE_SCOPE,
            "redirect_uri": redirect,
            "access_type": "offline",
            "prompt": "consent",
            "state": state,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
        }
        return "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(params)

    async def _token(self, **grant: str) -> dict[str, Any]:
        try:
            response = await self.http.post(
                TOKEN_URL, data={"client_id": self.client_id, "client_secret": self._secret, **grant}
            )
            if response.status_code in {400, 401}:
                raise DriveError("DRIVE_REAUTHORIZE", "请核对应用配置并重新授权")
            _check(response)
            data = response.json()
            if not data.get("access_token"):
                raise DriveError("DRIVE_REAUTHORIZE", "未获得云盘访问权限")
            return data
        except httpx.HTTPError as exc:
            raise DriveError("DRIVE_NETWORK", "云盘连接中断", retry=True) from exc

    async def exchange(self, code: str, verifier: str, redirect: str) -> tuple[str, str]:
        data = await self._token(
            code=code, code_verifier=verifier, redirect_uri=redirect, grant_type="authorization_code"
        )
        if not data.get("refresh_token") or DRIVE_SCOPE not in data.get("scope", DRIVE_SCOPE).split():
            raise DriveError("DRIVE_REAUTHORIZE", "缺少云盘离线授权")
        response = await self.http.get(
            API + "/about",
            params={"fields": "user(emailAddress,permissionId)"},
            headers={"Authorization": "Bearer " + data["access_token"]},
        )
        _check(response)
        user = response.json()["user"]
        return user.get("emailAddress") or user["permissionId"], data["refresh_token"]

    async def access(self, refresh: str) -> str:
        return (await self._token(refresh_token=refresh, grant_type="refresh_token"))["access_token"]

    def files(self, access_token: str) -> "GoogleDrive":
        return GoogleDrive(self.http, access_token)


def valid_id(ident: str) -> str:
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,256}", ident):
        raise DriveError("INVALID_DRIVE_ID", "云盘编号无效")
    return ident


class GoogleDrive:
    def __init__(self, http: httpx.AsyncClient, access_token: str):
        self.http = http
        self._auth = {"Authorization": "Bearer " + access_token}

    async def _request(self, method: str, url: str, **kwargs: Any) -> httpx.Response:
        headers = {**self._auth, **kwargs.pop("headers", {})}
        try:
            response = await self.http.request(method, url, headers=headers, **kwargs)
        except httpx.HTTPError as exc:
            raise DriveError("DRIVE_NETWORK", "云盘连接中断", retry=True) from exc
        _check(response)
        return response

    async def metadata(self, ident: str) -> FileMeta:
        r = await self._request(
            "GET",
            API + "/files/" + valid_id(ident),
            params={"fields": FIELDS, "supportsAllDrives": True},
        )
        return FileMeta.parse(r.json())

    async def _folders(
        self, extra: str = "", page_token: str | None = None
    ) -> tuple[list[FileMeta], str | None]:
        params = {
            "q": f"mimeType='{FOLDER}' and trashed=false" + extra,
            "pageSize": "50",
            "spaces": "drive",
            "fields": f"nextPageToken,files({FIELDS})",
            "supportsAllDrives": "true",
            "includeItemsFromAllDrives": "true",
        }
        if page_token:
            params["pageToken"] = page_token
        result = (await self._request("GET", API + "/files", params=params)).json()
        return [FileMeta.parse(item) for item in result.get("files", [])], result.get("nextPageToken")

    async def folders(self, page_token: str | None) -> tuple[list[FileMeta], str | None]:
        return await self._folders(page_token=page_token)

    async def folder(self, name: str, parent: str | None, marker: str) -> FileMeta:
        where = " and appProperties has { key='studioFolder' and value='" + valid_id(marker) + "' }"
        if parent:
            where += " and '" + valid_id(parent) + "' in parents"
        previous, _ = await self._folders(where)
        if previous:
            return previous[0]
        data: dict[str, Any] = {
            "name": name,
            "mimeType": FOLDER,
            "appProperties": {"studioFolder": marker},
        }
        if parent:
            data["parents"] = [parent]
        r = await self._request(
            "POST", API + "/files", params={"fields": FIELDS, "supportsAllDrives": True}, json=data
        )
        return FileMeta.parse(r.json())

    async def reserve_id(self) -> str:
        return (
            await self._request("GET", API + "/files/generateIds", params={"count": 1, "space": "drive"})
        ).json()["ids"][0]

    async def begin(
        self, ident: str, name: str, mime: str, size: int, parent: str, *, replace: bool
    ) -> str:
        path = UPLOAD + "/" + valid_id(ident) if replace else UPLOAD
        data = (
            {"name": name}
            if replace
            else {"id": valid_id(ident), "name": name, "parents": [valid_id(parent)]}
        )
        result = await self._request(
            "PATCH" if replace else "POST",
            path,
            params={"uploadType": "resumable", "supportsAllDrives": True, "fields": FIELDS},
            json=data,
            headers={"X-Upload-Content-Type": mime, "X-Upload-Content-Length": str(size)},
        )
        session = result.headers.get("Location")
        if not session:
            raise DriveError("DRIVE_PROTOCOL", "缺少续传地址")
        return session

    async def transfer(self, session: str, total: int, offset: int, chunk: bytes | None) -> int:
        parts = urlsplit(session)
        if (
            parts.scheme != "https"
            or parts.netloc != "www.googleapis.com"
            or not parts.path.startswith("/upload/drive/v3/files")
        ):
            raise DriveError("DRIVE_PROTOCOL", "续传地址无效")
        span = (
            f"bytes */{total}" if chunk is None else f"bytes {offset}-{offset + len(chunk) - 1}/{total}"
        )
        try:
            r = await self.http.put(
                session, headers={**self._auth, "Content-Range": span}, content=chunk or b""
            )
        except httpx.HTTPError as exc:
            raise DriveError("DRIVE_NETWORK", "上传连接中断", retry=True) from exc
        if r.status_code in (404, 410):
            raise DriveError("DRIVE_EXPIRED", "续传已过期", retry=True)
        if r.status_code == 308:
            received = r.headers.get("Range")
            if received is None:
                return 0
            match = re.fullmatch(r"bytes=0-(\d+)", received)
            if not match or int(match[1]) >= total:
                raise DriveError("DRIVE_OFFSET", "云端断点无效")
            return int(match[1]) + 1
        _check(r)
        return total

    async def download(self, ident: str) -> AsyncIterator[bytes]:
        async with self.http.stream(
            "GET",
            API + "/files/" + valid_id(ident),
            headers=self._auth,
            params={"alt": "media", "supportsAllDrives": True},
        ) as r:
            _check(r)
            async for chunk in r.aiter_bytes(CHUNK):
                yield chunk
