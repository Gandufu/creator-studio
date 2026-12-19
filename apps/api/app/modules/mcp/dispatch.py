"""All tools enter through one permission, audit and idempotency boundary."""

import json
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ValidationError

from app.core.crypto import canonical, fingerprint
from app.core.errors import AppError, conflict
from app.core.runtime import Runtime, Scope
from app.core.schemas import Page
from app.modules.assets import downloads
from app.modules.assets import service as assets
from app.modules.assets.schemas import DownloadRequest, Intake, PrepareUpload
from app.modules.creation import service as creation
from app.modules.creation.schemas import Delivery, Draft, MaterialPlan, Resolve, RunRequest, TaskCreate
from app.modules.drive import service as drive
from app.modules.jobs import service as jobs

from . import contracts, proposals, records, service
from .models import McpCall


def dump(value: BaseModel) -> dict[str, Any]:
    return value.model_dump(mode="json", by_alias=True, exclude_none=True)


async def plan(s: Scope, call: McpCall, args: dict[str, Any]) -> dict[str, Any]:
    if args["action"] == "draft":
        return dump(
            await creation.create(
                s,
                TaskCreate(title=args["title"]),
                source_ref=fingerprint([str(call.token_id), call.idempotency_ref]),
            )
        )
    task = await creation.get(s, UUID(args["taskId"]))
    if args["action"] == "material":
        material = MaterialPlan.model_validate(
            {
                k: args[k]
                for k in (
                    "kind",
                    "instruction",
                    "slots",
                    "sourceAssetIds",
                    "materialId",
                    "revisionId",
                    "overrides",
                )
                if k in args
            }
        )
        draft = Draft(
            model=args["model"],
            material=material,
            aspect_ratio=args.get("aspectRatio", task.draft.aspect_ratio),
        )
    else:
        draft = Draft(
            model=args["model"],
            plan=args["plan"],
            aspect_ratio=args.get("aspectRatio", task.draft.aspect_ratio),
            style=args.get("style", task.draft.style),
        )
    return dump(
        await creation.resolve(
            s,
            task.task_id,
            Resolve(
                revision=args["revision"],
                draft=draft,
                operation=args.get("operation"),
                targets=args.get("targets"),
            ),
        )
    )


async def generate(s: Scope, call: McpCall, args: dict[str, Any]) -> dict[str, Any]:
    task = UUID(args["taskId"])
    mode = args.get("mode", "propose")
    request = RunRequest.model_validate(
        {k: args[k] for k in ("revision", "planHash", "operation", "targets") if k in args}
    )
    if mode == "propose":
        return dump(await proposals.propose(s, call, task, request))
    automatic = mode == "budget_execute"
    token = await service.authorized_token(
        s, call.token_id, "paid_exec" if automatic else "local_exec", lock=True
    )
    _, model, _, _ = await creation.quote(s, task, request)
    if (mode == "harness") != (model.provider == "harness"):
        raise AppError("EXECUTION_MODE", "请核对出图方式和模型", 422)
    if mode == "harness":
        s.actor.require_scope("read")
        s.actor.require_scope("ingest")
    if automatic:
        if model.currency != token.currency:
            raise AppError("CURRENCY_MISMATCH", "模型币种与令牌不一致", 422)
    result = await creation.submit(s, task, request, str(call.id), automatic=automatic)
    return dump(result)


async def import_asset(s: Scope, args: dict[str, Any]) -> dict[str, Any]:
    source = args["source"]
    body = {k: v for k, v in args.items() if k not in {"idempotencyRef", "receiptId", "source"}}
    if source == "prepare":
        return dump(await assets.prepare(s, PrepareUpload.model_validate(body)))
    asset = await assets.claim(s, UUID(args["receiptId"]), source, Intake.model_validate(body))
    return {"assetId": str(asset.id), "asset": dump(asset)}


async def execute(s: Scope, call: McpCall, args: dict[str, Any]) -> dict[str, Any]:
    if call.tool == "image_capabilities":
        cloud = await drive.status(s)
        return {
            "scopes": sorted(s.actor.scopes),
            "maxGroups": 6,
            "maxShots": 12,
            "models": [dump(m) for m in await jobs.available(s)],
            "drive": {
                "connected": cloud.connected,
                "autoSync": cloud.auto_sync,
                "sandbox": cloud.sandbox,
            },
            "maxUploadBytes": s.rt.config.max_upload_bytes,
        }
    if call.tool == "space_download_local":
        return dump(
            await downloads.issue(
                s,
                DownloadRequest.model_validate({k: v for k, v in args.items() if k != "idempotencyRef"}),
            )
        )
    if call.tool == "image_review" and args["action"] == "deliver":
        body = Delivery.model_validate({k: args[k] for k in ("assetId", "engine", "promptHash")})
        return dump(await creation.deliver(s, UUID(args["versionId"]), body))
    if call.tool == "image_asset_import":
        return await import_asset(s, args)
    if call.tool == "image_material_save":
        from . import materials

        return await materials.save(s, args)
    if call.tool == "image_search" and args["collection"] == "materials":
        from . import materials

        return await materials.search(s, args)
    if call.tool == "image_search":
        return await records.search(s, args)
    if call.tool == "image_review":
        return await records.feedback(s, call, args)
    if call.tool == "image_gallery":
        return await records.album_action(s, args)
    if call.tool == "image_plan":
        return await plan(s, call, args)
    if call.tool == "image_generate":
        return await generate(s, call, args)
    if call.tool == "image_run":
        run_id = UUID(args["runId"])
        action = creation.stop if args["action"] == "stop" else creation.get_run
        result = await action(s, run_id)
        detail = await creation.get(s, result.task_id)
        return {
            **dump(result),
            "targets": [dump(f) for f in detail.shots if f.target and f.target.id in result.version_ids],
        }
    if call.tool == "image_proposal":
        return dump(await proposals.query(s, UUID(args["proposalId"]), args["action"] == "withdraw"))
    if call.tool == "image_drive":
        ident = UUID(args["assetId"])
        policy = await assets.cloud_policy(s, ident)
        if args["action"] == "retry":
            return dump(await drive.change_job(s, ident, retry=True, asset=True))
        transfers, _ = await drive.list_jobs(s, Page(page=1, page_size=1), asset_id=ident)
        if transfers:
            return dump(transfers[0])
        return {
            "assetId": str(ident),
            "state": "excluded" if policy != "drive" else "pending",
        }
    raise AppError("TOOL_UNAVAILABLE", "此工具当前不可用", 503)


async def invocation(
    rt: Runtime, raw: str, tool: str, args: dict[str, Any], skill: str | None
) -> dict[str, Any]:
    contracts.validate(tool, args)
    permission = contracts.required_scope(tool, args)
    request_hash = fingerprint([tool, args])
    ref = args.get("idempotencyRef")
    pending = None
    async with rt.db.transaction() as db:
        # Take the token lock before inserting the audit row. Otherwise two
        # concurrent inserts both hold FK KEY SHARE and deadlock on upgrade.
        actor = await service.authenticate(db, raw, lock=tool == "image_generate")
        s = Scope(rt, db, actor)
        from . import repo

        call, fresh = await repo.record_call(s, tool, ref, request_hash, skill)
        if not fresh:
            actor.require_scope(permission)
            if call.request_hash != request_hash:
                raise AppError("IDEMPOTENCY_CONFLICT", "同一请求键的参数不一致", 409)
            if call.status != "succeeded":
                conflict("已处理该请求，请更换请求键再试")
            return json.loads(rt.secrets.open(call.result_ref["sealed"], f"call:{s.ws}:{call.id}"))
        try:
            async with db.begin_nested():
                actor.require_scope(permission)
                result = await execute(s, call, args)
                result["callId"] = str(call.id)
                if "taskId" in result:
                    call.task_id = UUID(result["taskId"])
                if "runId" in result and call.task_id:
                    call.run_id = UUID(result["runId"])
                if ref:
                    call.result_ref = {
                        "sealed": rt.secrets.seal(canonical(result), f"call:{s.ws}:{call.id}")
                    }
                call.status = "succeeded"
                return result
        except (AppError, ValidationError) as exc:
            pending = exc if isinstance(exc, AppError) else AppError("INVALID_INPUT", "请核对参数", 422)
            call.status = "denied" if pending.http_status == 403 else "failed"
            call.result_ref = {"error": pending.code}
    raise pending


async def resource(rt: Runtime, raw: str, uri: str) -> dict[str, Any]:
    async with rt.db.transaction() as db:
        actor = await service.authenticate(db, raw)
        actor.require_scope("read")
        s = Scope(rt, db, actor)
        if uri == "studio://canvas/selection":
            return await service.selection(s)
        if uri == "studio://image/materials":
            from . import materials

            return await materials.search(s, {})
        if uri == "studio://image/gallery":
            return await records.search(s, {"collection": "albums"})
        if uri.startswith("studio://image/tasks/"):
            try:
                task = UUID(uri.removeprefix("studio://image/tasks/"))
            except ValueError:
                raise AppError("NOT_FOUND", "找不到任务", 404) from None
            return dump(await creation.get(s, task))
    raise AppError("NOT_FOUND", "找不到资源", 404)
