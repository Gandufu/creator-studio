"""One lease per version. Once a call was submitted, only a receipt can resolve it."""

import asyncio
from dataclasses import dataclass
from datetime import timedelta
from uuid import UUID

import structlog
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError

from app.core.db import new_id, utcnow
from app.core.errors import AppError, conflict, not_found
from app.core.runtime import Runtime, Scope
from app.modules.assets import service as assets
from app.modules.assets.schemas import Intake
from app.modules.auth import service as auth
from app.modules.creation import service as creation
from app.modules.mcp import service as mcp
from app.providers.image import Generated, ImageProvider, ProviderError, RenderRequest
from app.storage.cas import CHUNK, EXT, ImageInfo

from . import catalog, repo
from .models import ModelAttempt, StudioJob
from .schemas import Settlement

log = structlog.get_logger()
LEASE = timedelta(minutes=3)


class LostLease(Exception):
    pass


@dataclass(frozen=True, slots=True)
class Claim:
    ws: UUID
    job_id: UUID
    run_id: UUID
    version_id: UUID
    lease: str
    number: int
    expired: bool


async def claim(rt: Runtime, ws: UUID) -> Claim | None:
    async with rt.db.transaction() as db:
        job = await repo.pick(db, ws)
        if job is None:
            return None
        expired = job.status == "running"
        lease = str(new_id())
        job.lease_owner = lease
        job.lease_until = utcnow() + LEASE
        job.status = "running"
        job.attempt_count += 1
        job.updated_at = utcnow()
        return Claim(ws, job.id, job.run_id, job.version_id, lease, job.attempt_count, expired)


async def _current(s: Scope, c: Claim) -> StudioJob:
    job = await s.db.get(StudioJob, (s.ws, c.job_id), with_for_update=True, populate_existing=True)
    if not job or job.lease_owner != c.lease or job.attempt_count != c.number or job.status != "running":
        raise LostLease
    return job


async def _heartbeat(rt: Runtime, c: Claim) -> None:
    while True:
        await asyncio.sleep(45)
        try:
            async with rt.db.transaction() as db:
                await db.execute(
                    update(StudioJob)
                    .where(
                        StudioJob.workspace_id == c.ws,
                        StudioJob.id == c.job_id,
                        StudioJob.lease_owner == c.lease,
                        StudioJob.attempt_count == c.number,
                        StudioJob.status == "running",
                    )
                    .values(lease_until=utcnow() + LEASE, updated_at=utcnow())
                )
        except Exception as exc:
            log.warning("lease.renewal", error=type(exc).__name__)


async def _authorize(s: Scope, run_id: UUID) -> None:
    run = await creation.run_info(s, run_id)
    actor = await auth.validated_actor(s.db, s.ws, run.requested_by)
    actor.require_write()
    if run.plan.get("originToken"):
        token_id = UUID(run.plan["originToken"])
        tok = await mcp.authorized_token(
            s, token_id, "paid_exec" if run.budget_token_id else "local_exec", lock=True
        )
        if tok.owner_id != s.user:
            raise AppError("TOKEN_INACTIVE", "调用授权已失效", 403)


async def prepare(rt: Runtime, c: Claim) -> tuple[ImageProvider, RenderRequest]:
    async with rt.db.transaction() as db:
        s = await creation.execution_context(rt, db, c.ws, c.run_id)
        run = await creation.run_info(s, c.run_id)
        refs = await creation.input_files(s, c.version_id, run.task_id)
    async with rt.db.transaction() as db:
        s = await creation.execution_context(rt, db, c.ws, c.run_id)
        await _authorize(s, c.run_id)
        _, run, v = await creation.lock_job(s, c.run_id, c.version_id)
        job = await _current(s, c)
        if v.state != "queued" or v.parameters.get("stopRequested"):
            raise AppError("STOPPED", "已停止", 409)
        info = await catalog.configured(s, run.plan["model"])
        if info.revision != run.plan["modelRevision"] or info.mock != (v.origin == "mock"):
            conflict("模型或价格已更新")
        provider = await catalog.provider(s, info)
        limit = run.plan["unitMinor"]
        attempts = await repo.attempts(s, run.id)
        used = sum(
            a.charged_minor if a.charged_minor is not None else a.reserved_minor for a, _ in attempts
        )
        if used + limit > run.limit_minor:
            raise AppError("LIMIT_EXCEEDED", "本次生成额度不足", 409)
        ref = str(new_id())
        attempt = ModelAttempt(
            id=new_id(),
            workspace_id=s.ws,
            job_id=job.id,
            attempt_no=c.number,
            provider_request_key=ref,
            status="reserved",
            reserved_minor=limit,
        )
        db.add(attempt)
        await db.flush()
        if run.budget_token_id:
            try:
                await mcp.budget_reservation(s, run.budget_token_id, run.id, job.id, attempt.id, ref)
            except IntegrityError as exc:
                raise AppError("LIMIT_EXCEEDED", "今日额度或次数已用完", 409) from exc
        request = RenderRequest(
            ref, info.id, v.final_prompt, run.plan["aspectRatio"], refs, v.parameters.get("seed", 0)
        )
        await creation.task_update(s, run.id, v.id, state="running")
        return provider, request


async def mark_submitted(rt: Runtime, c: Claim) -> None:
    async with rt.db.transaction() as db:
        s = await creation.execution_context(rt, db, c.ws, c.run_id)
        await _authorize(s, c.run_id)
        _, _, v = await creation.lock_job(s, c.run_id, c.version_id)
        job = await _current(s, c)
        attempt = await repo.latest(s, job.id)
        if v.parameters.get("stopRequested"):
            raise AppError("STOPPED", "已停止", 409)
        if not attempt or attempt.status != "reserved" or attempt.attempt_no != c.number:
            raise LostLease
        attempt.status = "submitted"


def release(job: StudioJob, status: str, code: str | None) -> None:
    job.status = status
    job.error_code = code
    job.lease_owner = None
    job.lease_until = None
    job.updated_at = utcnow()


async def fail(rt: Runtime, c: Claim, error: AppError) -> None:
    async with rt.db.transaction() as db:
        s = await creation.execution_context(rt, db, c.ws, c.run_id)
        _, run, v = await creation.lock_job(s, c.run_id, c.version_id)
        job = await _current(s, c)
        attempt = await repo.latest(s, job.id)
        sent = bool(attempt and attempt.status in {"submitted", "unknown"})
        uncertain = sent and (not isinstance(error, ProviderError) or error.unknown)
        charged = sent and (not isinstance(error, ProviderError) or error.accepted)
        stopped = error.code == "STOPPED" or v.parameters.get("stopRequested")
        retry = (
            not stopped
            and not uncertain
            and c.number < 3
            and error.code in {"MODEL_UNREACHABLE", "MODEL_THROTTLED", "LEASE_RECLAIMED"}
        )
        state = "unknown" if uncertain else "cancelled" if stopped else "failed"
        if attempt and attempt.status in {"reserved", "submitted"}:
            attempt.status = state
            attempt.error_code = error.code
            if not charged or not run.limit_minor:
                attempt.charged_minor = 0
            if not uncertain:
                attempt.finished_at = utcnow()
        if retry:
            job.run_after = utcnow() + timedelta(seconds=2**c.number)
            release(job, "retrying", error.code)
            await creation.task_update(s, c.run_id, c.version_id, state="queued")
        else:
            release(job, state, error.code)
            await creation.task_update(s, c.run_id, c.version_id, state=state, error_code=error.code)


async def _blocks(data: bytes):
    for start in range(0, len(data), CHUNK):
        yield data[start : start + CHUNK]


async def complete(rt: Runtime, c: Claim, generated: Generated, file: ImageInfo) -> None:
    async with rt.db.transaction() as db:
        s = await creation.execution_context(rt, db, c.ws, c.run_id)
        t, run, v = await creation.lock_job(s, c.run_id, c.version_id)
        job = await _current(s, c)
        attempt = await repo.latest(s, job.id)
        if not attempt or attempt.status != "submitted" or attempt.attempt_no != c.number:
            raise LostLease
        g, i = v.parameters["coordinate"]
        folder = f"Generations/{t.id}/{g:02}" if t.purpose == "photo" else assets.FOLDERS[t.purpose]
        intake = Intake(filename=f"{i:02}-v{v.version_no}.{EXT[file.mime]}")
        output = await assets.register(s, file, intake, origin=v.origin, folder=folder)
        attempt.status = "succeeded"
        attempt.finished_at = utcnow()
        attempt.remote_id = generated.remote_id
        attempt.usage = generated.usage
        attempt.charged_minor = generated.charged_minor
        release(job, "succeeded", None)
        await creation.task_update(s, run.id, v.id, state="succeeded", output=output.id)


async def run_one(rt: Runtime, ws: UUID) -> bool:
    c = await claim(rt, ws)
    if not c:
        return False
    renew = asyncio.create_task(_heartbeat(rt, c))
    try:
        try:
            if c.expired:
                await fail(rt, c, AppError("LEASE_RECLAIMED", "任务中断"))
                return True
            provider, request = await prepare(rt, c)
            await mark_submitted(rt, c)
            generated = await provider.generate(request)
            try:
                image = await rt.storage.put_stream(
                    c.ws, _blocks(generated.image), claimed=generated.mime
                )
            except AppError as bad:
                raise ProviderError("MODEL_INVALID_OUTPUT", "返回的图片不可用", accepted=True) from bad
            await complete(rt, c, generated, image)
        except AppError as exc:
            await fail(rt, c, exc)
        except LostLease:
            pass
        except Exception as exc:
            log.error("render.failed", job_id=str(c.job_id), error=type(exc).__name__)
            await fail(rt, c, AppError("EXECUTION_ERROR", "生成中断", 503))
    except LostLease:
        pass
    finally:
        renew.cancel()
        await asyncio.gather(renew, return_exceptions=True)
    return True


async def settle(s: Scope, attempt_id: UUID, data: Settlement) -> None:
    from app.core.crypto import digest

    s.actor.require_web(owner=True)
    original = await s.db.get(ModelAttempt, (s.ws, attempt_id))
    if not original:
        not_found()
    job = await s.db.get(StudioJob, (s.ws, original.job_id))
    if not job:
        not_found()
    _, run, _ = await creation.lock_job(s, job.run_id, job.version_id)
    item = await s.db.get(ModelAttempt, (s.ws, attempt_id), with_for_update=True, populate_existing=True)
    if (
        not item
        or item.status in {"submitted", "reserved"}
        or (item.charged_minor is not None and item.status != "unknown")
    ):
        conflict("该调用暂不能结算或已经结算")
    if not item.reserved_minor and data.charged_minor:
        conflict("免费调用不能登记实扣")
    item.charged_minor = data.charged_minor
    if item.status == "unknown":
        item.status = "failed"
        item.finished_at = utcnow()
        release(job, "failed", "RECONCILED")
        await creation.task_update(s, run.id, job.version_id, state="failed", error_code="RECONCILED")
    auth.audit(
        s,
        "model.settled",
        "attempt",
        item.id,
        receiptHash=digest(data.reference).hex(),
        amount=data.charged_minor,
    )
