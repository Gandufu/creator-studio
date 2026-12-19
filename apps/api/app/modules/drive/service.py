import base64
from pathlib import Path
from uuid import UUID

from sqlalchemy import text

from app.core.crypto import digest, fingerprint
from app.core.db import new_id, utcnow
from app.core.errors import AppError, conflict, invalid
from app.core.runtime import Scope
from app.core.schemas import Page
from app.modules.assets import service as assets
from app.modules.assets.schemas import AssetView, Intake, Receipt
from app.modules.auth import service as auth
from app.providers.drive import FOLDER, Drive, DriveError, valid_id

from . import repo
from .models import DriveConnection, DriveFile, DriveSyncJob
from .schemas import (
    AuthStart,
    AutoSync,
    ConnectionView,
    DriveTarget,
    Folder,
    Folders,
    GoogleConfig,
    PickerAccess,
    RemoteImage,
    TransferView,
)

GOOGLE = "google-drive"
LOCATION = "drive-location"


def callback(s: Scope) -> str:
    return s.rt.config.public_base_url + "/api/v1/drive/oauth/callback"


def _pending_key(s: Scope) -> str:
    return f"drive-pending-{s.user}"


def _context(conn: DriveConnection) -> str:
    return f"drive:{conn.workspace_id}:{conn.id}"


async def _lock_workspace(s: Scope) -> None:
    await s.db.execute(
        text("SELECT pg_advisory_xact_lock(hashtextextended(:scope,0))"),
        {"scope": f"drive-settings:{s.ws}"},
    )


async def configuration(s: Scope, data: GoogleConfig) -> None:
    s.actor.require_web(owner=True)
    await _lock_workspace(s)
    prior = await auth.credentials(s, GOOGLE)
    if prior.get("clientId") not in {None, data.client_id} and await repo.active(s):
        conflict("请先断开当前连接")
    if prior.get("clientId") != data.client_id:
        prior = {}
    values = {**prior, "clientId": data.client_id.strip()}
    if data.client_secret and data.client_secret.get_secret_value().strip():
        values["clientSecret"] = data.client_secret.get_secret_value().strip()
    if not values.get("clientSecret"):
        invalid("请填写客户端密钥")
    if data.picker_key and data.picker_key.get_secret_value().strip():
        values["pickerKey"] = data.picker_key.get_secret_value().strip()
    if data.picker_app_id:
        values["pickerAppId"] = data.picker_app_id
    await auth.put_credentials(s, GOOGLE, values)


async def _pending(s: Scope) -> dict:
    import time

    pending = await auth.credentials(s, _pending_key(s))
    if pending.get("expires", 0) <= time.time():
        return {}
    return pending


async def status(s: Scope) -> ConnectionView:
    conn = await repo.active(s)
    owner = s.actor.kind == "user" and s.actor.role == "owner"
    pending = await _pending(s) if owner else {}
    keys = await auth.credentials(s, GOOGLE) if owner else {}
    location = await auth.credentials(s, LOCATION) if conn and owner else {}
    waiting, blocked = await repo.counts(s, conn.id) if conn else (0, 0)
    missing = await assets.candidates_count(s, repo.mapped_assets(s, conn.id if conn else None))
    return ConnectionView(
        configured=s.rt.config.enable_mock_providers or bool(keys) or bool(conn),
        connected=bool(conn),
        auto_sync=bool(conn and conn.auto_sync),
        account=conn.account_ref if conn and owner else None,
        folder_id=conn.root_folder_id if owner and conn else None,
        folder_name=location.get("name"),
        callback_url=callback(s),
        pending_account=pending.get("account"),
        client_id=keys.get("clientId", ""),
        picker_app_id=keys.get("pickerAppId"),
        unsynced=waiting,
        blocked=blocked,
        missing=missing,
        sandbox=s.rt.config.enable_mock_providers,
    )


async def begin_auth(s: Scope) -> AuthStart:
    s.actor.require_web(owner=True)
    oauth = s.rt.providers.oauth(await auth.credentials(s, GOOGLE))
    nonce = str(new_id())
    state = s.rt.secrets.sign("drive:state", {"id": nonce, "w": str(s.ws), "u": str(s.user)}, 600)
    verifier = s.rt.secrets.signature("drive:pkce", nonce).rstrip("=")
    challenge = base64.urlsafe_b64encode(digest(verifier)).decode().rstrip("=")
    return AuthStart(url=oauth.authorize(state, challenge, callback(s)))


async def finish_auth(s: Scope, state: str, code: str) -> None:
    import time

    s.actor.require_web(owner=True)
    claims = s.rt.secrets.verify("drive:state", state)
    if claims["w"] != str(s.ws) or claims["u"] != str(s.user):
        raise AppError("INVALID_STATE", "授权会话不一致", 403)
    await auth.consume_once(s, UUID(claims["id"]), "drive.oauth", s.ws)
    oauth = s.rt.providers.oauth(await auth.credentials(s, GOOGLE))
    verifier = s.rt.secrets.signature("drive:pkce", claims["id"]).rstrip("=")
    account, refresh = await oauth.exchange(code, verifier, callback(s))
    await auth.put_credentials(
        s, _pending_key(s), {"account": account, "refresh": refresh, "expires": int(time.time()) + 900}
    )


async def connection(s: Scope, lock: bool = False) -> DriveConnection:
    conn = await repo.active(s, lock=lock)
    if not conn:
        raise DriveError("DRIVE_OFFLINE", "请连接 Google Drive")
    return conn


def refresh_token(s: Scope, conn: DriveConnection) -> str:
    if not conn.refresh_encrypted or conn.disconnected_at:
        raise DriveError("DRIVE_OFFLINE", "请重新连接 Google Drive")
    return s.rt.secrets.open(conn.refresh_encrypted, _context(conn))


async def drive_for(s: Scope, conn: DriveConnection) -> Drive:
    return await s.rt.providers.drive(await auth.credentials(s, GOOGLE), refresh_token(s, conn))


async def _target_options(s: Scope) -> tuple[str, str]:
    pending = await _pending(s)
    if pending:
        return pending["account"], pending["refresh"]
    conn = await connection(s)
    return conn.account_ref, refresh_token(s, conn)


async def picker(s: Scope, *, selecting_folder: bool = False) -> PickerAccess:
    s.actor.require_web(owner=True)
    keys = await auth.credentials(s, GOOGLE)
    if s.rt.config.enable_mock_providers or not keys.get("pickerKey") or not keys.get("pickerAppId"):
        raise AppError("PICKER_SETUP", "请先配置 Picker", 409)
    refresh = (
        (await _target_options(s))[1] if selecting_folder else refresh_token(s, await connection(s))
    )
    return PickerAccess(
        api_key=keys["pickerKey"],
        app_id=keys["pickerAppId"],
        access_token=await s.rt.providers.access_token(keys, refresh),
    )


async def folders(s: Scope, cursor: str | None) -> Folders:
    s.actor.require_web(owner=True)
    _, refresh = await _target_options(s)
    drive = await s.rt.providers.drive(await auth.credentials(s, GOOGLE), refresh)
    items, more = await drive.folders(cursor)
    return Folders(
        items=[Folder(id=i.id, name=i.name, writable=i.writable) for i in items], next_page=more
    )


async def new_folder(s: Scope, name: str) -> Folder:
    s.actor.require_web(owner=True)
    if not name.strip():
        invalid("请填写文件夹名称")
    account, refresh = await _target_options(s)
    drive = await s.rt.providers.drive(await auth.credentials(s, GOOGLE), refresh)
    meta = await drive.folder(
        name.strip(), None, fingerprint([str(s.ws), account, "root", name.strip()])
    )
    auth.audit(s, "drive.folder", "workspace", s.ws)
    return Folder(id=meta.id, name=meta.name, writable=meta.writable)


async def set_target(s: Scope, target: DriveTarget) -> None:
    s.actor.require_web(owner=True)
    await _lock_workspace(s)
    account, refresh = await _target_options(s)
    drive = await s.rt.providers.drive(await auth.credentials(s, GOOGLE), refresh)
    folder = await drive.metadata(target.folder_id)
    if not folder.writable or folder.mime != FOLDER:
        raise DriveError("DRIVE_FORBIDDEN", "请选择可写的云盘目录")
    old = await repo.active(s, lock=True)
    if old and old.account_ref == account and old.root_folder_id == folder.id:
        conn = old
        s.rt.providers.forget(refresh_token(s, old))
    else:
        if old:
            s.rt.providers.forget(refresh_token(s, old))
            await repo.stop_connection(s, old)
        conn = DriveConnection(
            id=new_id(),
            workspace_id=s.ws,
            owner_id=s.user,
            account_ref=account,
            root_folder_id=folder.id,
            auto_sync=False,
        )
        s.db.add(conn)
    conn.refresh_encrypted = s.rt.secrets.seal(refresh, _context(conn))
    await s.db.flush()
    await repo.remember_folder(s, conn.id, "root", folder.id)
    await auth.put_credentials(s, _pending_key(s), {})
    await auth.put_credentials(s, LOCATION, {"name": folder.name})
    auth.audit(s, "drive.target", "drive_connection", conn.id)


async def disconnect(s: Scope) -> None:
    s.actor.require_web(owner=True)
    await _lock_workspace(s)
    conn = await repo.active(s, lock=True)
    if conn:
        s.rt.providers.forget(refresh_token(s, conn))
        await repo.stop_connection(s, conn)
        auth.audit(s, "drive.disconnected", "drive_connection", conn.id)
    await auth.put_credentials(s, _pending_key(s), {})
    await auth.put_credentials(s, LOCATION, {})


async def queue_asset(s: Scope, asset: assets.ImageAsset, blob: assets.ImageBlob) -> None:
    if asset.cloud_policy != "drive" or asset.receipt_id and not asset.claimed_at:
        return
    conn = await repo.active(s)
    if conn and conn.auto_sync:
        await repo.schedule(
            s, conn, asset.folder_key, blob.sha256, blob.byte_size, asset=asset.id, blob=blob.id
        )


async def auto_sync(s: Scope, data: AutoSync) -> None:
    s.actor.require_web(owner=True)
    conn = await connection(s, lock=True)
    conn.auto_sync = data.enabled
    conn.confirmed_by = s.user
    conn.confirmed_at = utcnow()
    if not data.enabled:
        await repo.pause(s, conn)
    elif data.backfill:
        await repo.resume_paused(s, conn)
        while batch := await assets.candidates(s, repo.mapped_assets(s, conn.id)):
            for asset, blob in batch:
                await repo.schedule(
                    s, conn, asset.folder_key, blob.sha256, blob.byte_size, asset=asset.id, blob=blob.id
                )
            await s.db.flush()
    auth.audit(
        s, "drive.auto", "drive_connection", conn.id, enabled=data.enabled, backfill=data.backfill
    )


async def restore(s: Scope, ident: UUID, blob: assets.ImageBlob) -> Path:
    conn = await connection(s)
    mapping = await repo.verified(s, conn.id, ident)
    if not mapping or not mapping.remote_file_id:
        raise DriveError("DRIVE_UNVERIFIED", "没有已校验的云端原件")
    drive = await drive_for(s, conn)
    meta = await drive.metadata(mapping.remote_file_id)
    if (
        meta.parent != mapping.folder_id
        or meta.size != blob.byte_size
        or meta.sha256
        and meta.sha256 != blob.sha256
    ):
        raise DriveError("DRIVE_MISMATCH", "云端文件与原件不一致")
    result = await s.rt.storage.put_stream(
        s.ws,
        drive.download(mapping.remote_file_id),
        restore=True,
        expected_sha=blob.sha256,
        claimed=blob.mime_type,
        declared_size=blob.byte_size,
    )
    return s.rt.storage.path(result.key)


async def import_file(s: Scope, data: RemoteImage) -> AssetView | Receipt:
    s.actor.require_web(owner=True)
    drive = await drive_for(s, await connection(s))
    meta = await drive.metadata(valid_id(data.file_id))
    if not meta.readable or meta.mime not in {"image/jpeg", "image/png", "image/webp"}:
        raise DriveError("DRIVE_FORMAT", "请选择可读取的 PNG、JPEG 或 WebP 图片")
    intake = Intake(
        purpose=data.purpose,
        filename=meta.name[:255],
        task_id=data.task_id,
        task_only=data.task_only,
        kind=data.kind,
    )
    info = await s.rt.storage.put_stream(
        s.ws,
        drive.download(meta.id),
        declared_size=meta.size,
        expected_sha=meta.sha256,
        claimed=meta.mime,
    )
    receipt = new_id() if data.for_mcp else None
    asset = await assets.register(s, info, intake, receipt=receipt)
    return Receipt(receipt_id=receipt, expires_in=300) if receipt else asset


def describe(job: DriveSyncJob, m: DriveFile, name: str) -> TransferView:
    return TransferView(
        id=job.id,
        state=job.state,
        asset_id=m.asset_id,
        album_id=m.album_id,
        folder=m.folder_key,
        size=m.expected_bytes,
        confirmed=job.confirmed_bytes,
        updated_at=job.updated_at,
        error_code=job.error_code,
        remote_id=m.remote_file_id if m.verified_at else None,
        verified_at=m.verified_at,
        name=name or ("相册清单" if m.album_id else m.expected_sha256[:12]),
    )


async def list_jobs(
    s: Scope,
    page: Page,
    *,
    q: str = "",
    status: str | None = None,
    asset_id: UUID | None = None,
    task_id: UUID | None = None,
):
    from app.modules.creation import service as creation
    from app.modules.gallery import service as gallery

    filters = []
    if task_id:
        await creation.node_task(s, "draft", task_id)
        outputs, groups = creation.delivery_scope(s, task_id=task_id)
        filters.append(repo.transfer_scope(outputs, gallery.delivery_scope(s, groups)))
    conn = await repo.active(s)
    if not conn:
        return [], 0
    if term := q.strip():
        outputs, groups = creation.delivery_scope(s, title=term)
        filters.append(
            repo.transfer_scope(
                outputs, gallery.delivery_scope(s, groups), filenames=assets.name_matches(s, term)
            )
        )
    items, total = await repo.jobs(s, conn.id, page, status=status, filters=filters, asset_id=asset_id)
    names = await assets.names(s, [m.asset_id for _, m in items if m.asset_id])
    return [describe(j, m, names.get(m.asset_id, "") if m.asset_id else "") for j, m in items], total


async def change_job(s: Scope, ident: UUID, *, retry: bool, asset: bool = False) -> TransferView:
    if not asset:
        s.actor.require_web(owner=True)
    conn = await connection(s, lock=True)
    if retry and not conn.auto_sync:
        conflict("自动保存已关闭")
    job, m = await repo.pair(
        s, conn.id, job_id=None if asset else ident, asset_id=ident if asset else None, lock=True
    )
    if job.state == "verified":
        conflict("文件已同步")
    if retry and job.state == "uploading":
        conflict("上传进行中")
    job.state = "queued" if retry else "cancelled"
    job.run_after = job.updated_at = utcnow()
    job.lease_owner = job.lease_until = job.error_code = None
    if not retry:
        job.session_encrypted = None
        job.confirmed_bytes = 0
    from app.modules.creation import service as creation

    await creation.notify_delivery(s, m.asset_id, job.state)
    auth.audit(s, "drive.retry" if retry else "drive.cancel", "drive_job", job.id)
    return describe(job, m, "")


async def run_one(rt, ws: UUID) -> bool:
    from . import transfer

    return await transfer.run_one(rt, ws)


async def transfers(s: Scope, ids: set[UUID]) -> dict[UUID, TransferView]:
    if not ids:
        return {}
    conn = await repo.active(s)
    if not conn:
        return {}
    return {
        m.asset_id: describe(j, m, "") for j, m in await repo.transfers(s, conn.id, ids) if m.asset_id
    }


async def manifest_state(s: Scope, ident: UUID, revision: int) -> str | None:
    conn = await repo.active(s)
    if not conn:
        return None
    row = await repo.album_job(s, conn.id, ident)
    if not row or row[1].album_revision != revision:
        return "pending" if conn.auto_sync else None
    return row[0].state
