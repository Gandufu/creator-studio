import secrets
from collections import Counter
from typing import Any
from uuid import UUID

from sqlalchemy import text

from app.core.crypto import fingerprint
from app.core.db import new_id, utcnow
from app.core.errors import AppError, conflict, invalid
from app.core.runtime import Scope
from app.modules.auth import service as auth
from app.modules.jobs import service as jobs

from . import continuity, repo
from .models import ImageRun, ImageShot, ImageTask, ShotVersion, VersionBinding, VersionInput
from .planning import Layout, assert_revision, choose, compile_plan, output
from .schemas import Binding, Draft, Preview, RunRequest, RunView, SourceInput


def phase(counts: Counter[str], size: int) -> str:
    if counts["unknown"]:
        return "unknown"
    if counts["running"]:
        return "running"
    if counts["queued"] or counts["planned"]:
        return "queued"
    if counts["succeeded"] == size:
        return "succeeded"
    if counts["succeeded"]:
        return "partial"
    return "failed" if counts["failed"] else "cancelled"


async def view_run(s: Scope, run: ImageRun) -> RunView:
    versions = await repo.run_versions(s, run.id)
    attempts = await jobs.attempts(s, run.id)
    errors = await jobs.errors(s, run.id)
    known = not run.limit_minor or (
        attempts
        and all(a.charged_minor is not None for a in attempts)
        and not any(v.state in {"planned", "queued", "running", "unknown"} for v in versions)
    )
    cost = sum(a.charged_minor or 0 for a in attempts) if known else None
    counts = Counter(v.state for v in versions)
    return RunView(
        model=run.plan["model"],
        aspect_ratio=run.plan["aspectRatio"],
        run_id=run.id,
        task_id=run.task_id,
        status="awaiting_upload"
        if counts["queued"] and run.plan.get("provider") == "harness"
        else phase(counts, len(versions)),
        version_ids=[v.id for v in versions],
        completed=counts["succeeded"],
        total=len(versions),
        currency=run.currency,
        ceiling_minor=run.limit_minor,
        charged_minor=cost,
        failed=counts["failed"],
        stopped=counts["cancelled"],
        shots=[output(v, errors.get(v.id)) for v in versions],
    )


def version_input(s: Scope, v: ShotVersion, item: SourceInput) -> VersionInput:
    return VersionInput(
        workspace_id=s.ws,
        task_id=v.task_id,
        version_id=v.id,
        position=item.position,
        actor_slot=item.actor_slot,
        purpose=item.purpose,
        asset_id=item.asset_id,
        view_id=item.view_id,
        baseline_id=item.baseline_id,
        input_spec=item.model_dump(mode="json", by_alias=True, exclude_none=True),
    )


async def save_references(
    s: Scope, v: ShotVersion, bindings: list[Binding], inputs: list[SourceInput]
) -> None:
    for b in bindings:
        s.db.add(
            VersionBinding(
                workspace_id=s.ws,
                task_id=v.task_id,
                version_id=v.id,
                actor_slot=b.actor_slot,
                kind=b.kind,
                mode=b.mode,
                revision_id=b.revision_id,
                temporary_asset_id=b.asset_id if b.mode == "temporary" else None,
                continuity_key=b.continuity_key,
                snapshot=b.model_dump(mode="json", by_alias=True, exclude_none=True),
            )
        )
    # The input trigger checks the exact role, revision and view.
    await s.db.flush()
    s.db.add_all([version_input(s, v, item) for item in inputs])
    await s.db.flush()


async def add_version(
    s: Scope, t: ImageTask, run: ImageRun, shot: ImageShot, f: Preview, n: int
) -> ShotVersion:
    v = ShotVersion(
        id=new_id(),
        workspace_id=s.ws,
        task_id=t.id,
        group_id=shot.group_id,
        shot_id=shot.id,
        run_id=run.id,
        version_no=n,
        parent_id=shot.selected_id,
        origin="mock"
        if run.plan["mock"]
        else "upload"
        if run.plan["provider"] == "harness"
        else "generation",
        state="planned",
        input_hash=f.input_hash,
        prompt_revision=f.prompt_revision,
        auto_prompt=f.auto_prompt,
        final_prompt=f.final_prompt,
        provider=run.plan["provider"],
        model=run.plan["model"],
        source_item_id=f.source_item_id,
        parameters={
            **({"seed": secrets.randbits(32)} if run.plan["mock"] else {}),
            "recipeHash": f.input_hash,
            "slot": f.slot,
            "promptAppend": f.prompt_append,
            "aspectRatio": run.plan["aspectRatio"],
            "coordinate": [f.group, f.shot],
        },
    )
    s.db.add(v)
    await s.db.flush()
    shot.target_id = v.id
    await save_references(s, v, f.bindings, f.inputs)
    return v


async def submit(
    s: Scope,
    ident: UUID,
    request: RunRequest,
    key: str,
    *,
    automatic: bool = False,
    proposal: UUID | None = None,
) -> RunView:
    s.actor.require_write()
    key = ("mcp:" if s.actor.token_id else "web:") + key
    req_hash = fingerprint([str(s.user), str(ident), request.model_dump(mode="json")])
    await s.db.execute(
        text("SELECT pg_advisory_xact_lock(hashtextextended(:key,0))"), {"key": f"run:{s.ws}:{key}"}
    )
    prior = await repo.by_key(s, key)
    if prior:
        if prior.request_hash != req_hash:
            raise AppError("IDEMPOTENCY_CONFLICT", "请求键与已有操作不一致", 409)
        return await view_run(s, prior)
    t = await repo.task(s, ident, lock=True)
    assert_revision(t, request.revision)
    layout = await Layout.read(s, t.id, lock=True)
    plan, model = await compile_plan(s, t)
    frames = choose(plan, request)
    if any(
        len(f.inputs) > model.max_references or f.baselines and not model.supports_baseline
        for f in frames
    ):
        invalid("模型不支持本次参考图数量")
    ceiling = plan.unit_minor * len(frames)
    token = None
    if automatic:
        s.actor.require_scope("paid_exec")
        if not ceiling:
            invalid("免费任务请使用 free 模式")
        token = s.actor.token_id
    elif ceiling:
        s.actor.require_web()
        if request.confirmed_minor != ceiling or request.currency != plan.currency:
            raise AppError("HUMAN_CONFIRMATION_REQUIRED", "请核对本次执行金额", 403)
    if await repo.active_run(s, t.id):
        conflict("上次执行尚未结束")
    await layout.ensure(s, t)
    freeze: dict[str, Any] = {
        "draft": t.draft,
        "title": t.title,
        "model": model.id,
        "provider": model.provider,
        "mock": model.mock,
        "modelRevision": model.revision,
        "unitMinor": plan.unit_minor,
        "aspectRatio": t.draft["aspectRatio"],
        "targets": [list(f.coord) for f in frames],
        "planHash": plan.plan_hash,
        "proposalId": str(proposal) if proposal else None,
        "originToken": str(s.actor.token_id) if s.actor.token_id else None,
    }
    run = ImageRun(
        id=new_id(),
        workspace_id=s.ws,
        task_id=t.id,
        requested_by=s.user,
        operation=request.operation,
        idempotency_key=key,
        request_hash=req_hash,
        draft_revision=t.revision,
        plan=freeze,
        limit_minor=ceiling,
        currency=plan.currency,
        budget_token_id=token,
        confirmed_by=s.user if ceiling and not automatic else None,
        confirmed_at=utcnow() if ceiling and not automatic else None,
    )
    s.db.add(run)
    await s.db.flush()
    numbers = await repo.latest_numbers(s, t.id)
    for group_no in {f.group for f in frames}:
        group = layout.groups[group_no]
        group.revision += 1
        group.updated_at = utcnow()
    added = {}
    for f in frames:
        shot = layout.shots[f.coord]
        v = await add_version(s, t, run, shot, f, numbers.get(shot.id, 0) + 1)
        added[f.coord] = v
    draft = Draft.model_validate(t.draft)
    if draft.plan and len(plan.targets) > 1:
        continuity.schedule(frames, draft.plan, added)
    t.state = "queued"
    t.updated_at = utcnow()
    auth.audit(
        s,
        "generation.submitted",
        "run",
        run.id,
        operation=request.operation,
        count=len(frames),
        limit=ceiling,
    )
    await jobs.notify(s, t.id, "run.started", runId=str(run.id), revision=t.revision)
    await continuity.advance(s, run)
    return await view_run(s, run)


async def refresh_task(s: Scope, t: ImageTask, run: ImageRun) -> None:
    await continuity.advance(s, run)
    await s.db.flush()
    versions = await repo.run_versions(s, run.id)
    counts = Counter(v.state for v in versions)
    state = phase(counts, len(versions))
    if state in {"queued", "running", "unknown"}:
        t.state = "running" if state == "unknown" else state
    else:
        layout = await Layout.read(s, t.id)
        n = sum(
            1
            for shot in layout.shots.values()
            if shot.selected_id and shot.target_id == shot.selected_id
        )
        t.state = "succeeded" if n == len(layout.shots) else "partial" if n else state
        await jobs.notify(s, t.id, "run.finished", runId=str(run.id), state=state)
    t.updated_at = utcnow()


async def stop(s: Scope, run_id: UUID) -> RunView:
    s.actor.require_write()
    existing = await repo.run(s, run_id)
    t = await repo.task(s, existing.task_id, lock=True)
    run = await repo.run(s, run_id, lock=True)
    versions = await repo.run_versions(s, run_id)
    active = [v for v in versions if v.state in {"planned", "queued", "running"}]
    if not active:
        return await view_run(s, run)
    await jobs.cancel_waiting(s, run_id)
    for v in active:
        if v.state == "running":
            v.parameters = {**v.parameters, "stopRequested": True}
        else:
            v.state = "cancelled"
            v.finished_at = utcnow()
    auth.audit(s, "generation.stopped", "run", run.id)
    await refresh_task(s, t, run)
    return await view_run(s, run)
