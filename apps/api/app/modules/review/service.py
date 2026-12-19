"""Photo-level history and group-level review share the task's lock order."""

from typing import cast
from uuid import UUID

from app.core.crypto import fingerprint
from app.core.db import new_id, utcnow
from app.core.errors import AppError, conflict, invalid, not_found
from app.core.runtime import Scope
from app.modules.assets import service as assets
from app.modules.auth import service as auth
from app.modules.creation import service as creation
from app.modules.creation.models import ImageRun, ShotVersion
from app.modules.creation.schemas import Binding, Draft, Preview, SourceInput
from app.modules.gallery import service as gallery
from app.modules.jobs import service as jobs

from . import records, repo
from .models import ReviewComment
from .schemas import Decision, MetricFilter, Note, PickVersion, ReturnEdit, ReviewResult, ReviewState

page = records.page
detail = records.detail
history = records.history


async def comment(s: Scope, ident: UUID, data: Note):
    s.actor.require_write()
    v = await repo.version(s, ident)
    await repo.group(s, v.group_id)
    item = ReviewComment(
        workspace_id=s.ws,
        id=new_id(),
        version_id=ident,
        user_id=s.user,
        token_id=s.actor.token_id,
        body=data.body.strip(),
    )
    s.db.add(item)
    await s.db.flush()
    auth.audit(s, "version.commented", "version", v.id, commentId=str(item.id))
    await jobs.notify(s, v.task_id, "version.commented", groupId=str(v.group_id), versionId=str(v.id))
    return next(records.note(row) for row in await repo.notes(s, {v.id}) if row[0].id == item.id)


async def saved_frame(s: Scope, v: ShotVersion, group: int, shot: int) -> Preview:
    return Preview(
        group=group,
        shot=shot,
        bindings=[Binding.model_validate(b.snapshot) for b in await repo.bindings(s, {v.id})],
        inputs=[SourceInput.model_validate(i.input_spec) for i in await repo.inputs(s, {v.id})],
        final_prompt=v.final_prompt,
        auto_prompt=v.auto_prompt,
        prompt_revision=v.prompt_revision,
        input_hash=v.parameters.get("recipeHash", v.input_hash),
        effective_hash=v.input_hash,
        changed=False,
        source_item_id=v.source_item_id,
    )


async def upload(s: Scope, ident: UUID, revision: int, body: ReturnEdit, ref: str):
    s.actor.require_write()
    g, t, shot = await repo.via_shot(s, ident, lock=True)
    key = f"return:{s.actor.token_id or s.user}:{ref}"
    request_hash = fingerprint([str(ident), revision, body.model_dump(mode="json")])
    prior = await repo.by_key(s, key)
    if prior:
        if prior.request_hash != request_hash:
            raise AppError("IDEMPOTENCY_CONFLICT", "回传请求键已使用", 409)
        old = await repo.by_run(s, prior.id)
        if not old:
            not_found()
        return (await records.records(s, [old]))[0]
    if revision > g.revision:
        conflict()
    if g.review_state != "pending":
        conflict("仅待审组可回传")
    source = body.based_on or shot.target_id
    base = await repo.version(s, source) if source else None
    if base and base.shot_id != ident:
        invalid("原版本与照片不符")
    if base and base.state in {"unknown", "queued", "running", "planned"} and base.id == shot.target_id:
        conflict("本张执行尚未完成")
    stale = g.revision != revision or source != shot.target_id
    asset = await assets.returned(s, body.asset_id, body.based_on)
    if await repo.by_upload(s, asset.id):
        conflict("该回传已保存")
    if base:
        f = await saved_frame(s, base, g.group_no, shot.shot_no)
        prior_run = (await repo.runs(s, {base.run_id}))[base.run_id]
        draft = prior_run.plan["draft"]
    else:
        draft = t.draft
        frames = await creation.inspect(s, Draft.model_validate(draft), t.id)
        f = next(frame for frame in frames if frame.coord == (g.group_no, shot.shot_no))
    history = await repo.versions(s, shot_id=ident)
    run = ImageRun(
        id=new_id(),
        workspace_id=s.ws,
        task_id=t.id,
        requested_by=s.user,
        operation="upload",
        idempotency_key=key,
        request_hash=request_hash,
        draft_revision=t.revision,
        currency="USD",
        plan={
            "title": t.title,
            "draft": draft,
            "aspectRatio": draft.get("aspectRatio", "3:4"),
            "provider": "upload",
            "model": "upload",
            "unitMinor": 0,
            "mock": False,
            "originToken": str(s.actor.token_id) if s.actor.token_id else None,
        },
    )
    s.db.add(run)
    await s.db.flush()
    v = ShotVersion(
        id=new_id(),
        workspace_id=s.ws,
        task_id=t.id,
        group_id=g.id,
        shot_id=ident,
        run_id=run.id,
        version_no=history[0].version_no + 1 if history else 1,
        parent_id=source,
        source_item_id=f.source_item_id,
        origin="upload",
        state="succeeded",
        input_hash=f.effective_hash or f.input_hash,
        prompt_revision=f.prompt_revision,
        auto_prompt=f.auto_prompt,
        final_prompt=f.final_prompt,
        parameters={
            "coordinate": [g.group_no, shot.shot_no],
            "recipeHash": f.input_hash,
            "historical": stale,
        },
        provider="upload",
        output_asset_id=asset.id,
        finished_at=utcnow(),
    )
    s.db.add(v)
    await s.db.flush()
    await creation.save_snapshot(s, v, f)
    if not stale:
        shot.target_id = shot.selected_id = v.id
        g.revision += 1
        g.updated_at = t.updated_at = utcnow()
        await s.db.flush()
        await creation.photo_progress(s, t)
    auth.audit(s, "version.uploaded", "version", v.id, historical=stale)
    await jobs.notify(
        s, t.id, "group.updated", groupId=str(g.id), versionId=str(v.id), revision=g.revision
    )
    return (await records.records(s, [v]))[0]


async def select_version(s: Scope, ident: UUID, revision: int, data: PickVersion):
    s.actor.require_web()
    s.actor.require_write()
    g, t, shot = await repo.via_shot(s, ident, lock=True)
    if g.revision != revision or g.review_state != "pending":
        conflict()
    if shot.target_id:
        target = await repo.version(s, shot.target_id)
        if target.state in {"planned", "queued", "running", "unknown"}:
            conflict("本张执行尚未完成")
    version = await repo.version(s, data.version_id)
    if version.shot_id != ident or version.state != "succeeded" or not version.output_asset_id:
        invalid("选中的版本不可用")
    await assets.permanent(s, {version.output_asset_id})
    if shot.target_id != version.id or shot.selected_id != version.id:
        shot.target_id = shot.selected_id = version.id
        g.revision += 1
        g.updated_at = t.updated_at = utcnow()
        await s.db.flush()
        await creation.photo_progress(s, t)
        auth.audit(s, "version.selected", "version", version.id)
        await jobs.notify(
            s, t.id, "group.updated", groupId=str(g.id), versionId=str(version.id), revision=g.revision
        )
    return await detail(s, g.id)


async def decide(s: Scope, ident: UUID, revision: int, data: Decision) -> ReviewResult:
    s.actor.require_web()
    s.actor.require_write()
    g, t = await repo.group(s, ident, lock=True)
    if g.review_state == "approved" and data.action == "approve":
        return ReviewResult(
            group_id=ident,
            revision=g.revision,
            review_state="approved",
            album_id=await repo.album_id(s, ident),
        )
    if g.revision != revision:
        conflict(revision=g.revision)
    if g.review_state != ("cancelled" if data.action == "restore" else "pending"):
        conflict("审核状态已变化")
    album = None
    if data.action == "approve":
        await repo.shots(s, [ident], lock=True)
        row = (await records.summaries(s, [(g, t, None)]))[0]
        if not row.ready:
            invalid(row.blocked_reason or "有照片未完成")
        g.review_state = "approved"
    else:
        g.review_state = "cancelled" if data.action == "cancel" else "pending"
    g.reviewed_by = s.user if g.review_state != "pending" else None
    g.reviewed_at = utcnow() if g.reviewed_by else None
    g.updated_at = utcnow()
    g.revision += 1
    await s.db.flush()
    if data.action == "approve":
        album = await gallery.approve(s, g, t, data.style, data.subject)
    event = {"approve": "group.approved", "cancel": "group.cancelled", "restore": "group.restored"}[
        data.action
    ]
    auth.audit(s, event, "group", g.id, revision=g.revision, albumId=str(album) if album else None)
    await jobs.notify(
        s, t.id, event, groupId=str(g.id), revision=g.revision, albumId=str(album) if album else None
    )
    return ReviewResult(
        group_id=ident,
        revision=g.revision,
        review_state=cast(ReviewState, g.review_state),
        album_id=album,
    )


async def search(s: Scope, collection: str, filters):
    if collection == "groups":
        return await page(s, filters)
    rows, total = await repo.find(s, collection, filters)
    if collection == "comments":
        return [records.note(row) for row in rows], total
    return await records.records(s, [v for v in rows if isinstance(v, ShotVersion)]), total


async def metrics(s: Scope, filters: MetricFilter):
    from collections import defaultdict

    from .schemas import Amounts, Metrics

    groups = defaultdict(lambda: defaultdict(list))
    settled = defaultdict(int)
    pending = defaultdict(int)
    accepted_cost = defaultdict(int)
    accepted_pending = defaultdict(int)
    accepted_photos = defaultdict(set)
    models, revisions = await repo.metric_options(s)
    unknown = cancelled = 0
    for row in await repo.metric_rows(s, filters):
        unknown += int(row.state == "unknown")
        groups[row.group_id][row.shot_id].append(row)
        if not row.id or row.provider == "harness":
            continue
        currency = row.currency
        settled[currency] += row.settled or 0
        pending[currency] += row.pending
        if row.review_state == "approved":
            accepted_photos[currency].add(row.shot_id)
            accepted_cost[currency] += row.settled or 0
            accepted_pending[currency] += row.pending
    decided = first = accepted = positions = failed = waiting = technical = creative = 0
    for items in groups.values():
        rows = [series[0] for series in items.values()]
        state = rows[0].review_state
        positions += len(rows)
        failed += sum(1 for v in rows if v.state == "failed")
        if state == "pending":
            waiting += 1
            continue
        cancelled += int(state == "cancelled")
        if any(v.state == "succeeded" for v in rows):
            decided += 1
            first += int(
                state == "approved"
                and all(v.state == "succeeded" and v.id == v.selected_id for v in rows)
            )
        if state != "approved":
            continue
        accepted += len(rows)
        for series in items.values():
            counts = [1 if v.provider == "harness" else v.calls for v in series if v.id]
            technical += sum(max(n - 1, 0) for n in counts)
            creative += max(sum(1 for n in counts if n) - 1, 0)
    costs = []
    for currency in sorted(settled):
        count = len(accepted_photos[currency])
        total = accepted_cost[currency] if count and not accepted_pending[currency] else None
        costs.append(
            Amounts(
                currency=currency,
                settled_minor=settled[currency],
                pending=pending[currency],
                accepted_minor=total,
                per_accepted_minor=total / count if total is not None else None,
            )
        )
    return Metrics(
        models=models,
        prompt_revisions=revisions,
        unknown=unknown,
        cancelled_groups=cancelled,
        positions=positions,
        approved=accepted,
        first_accepted=first,
        decided_groups=decided,
        pending_groups=waiting,
        first_failed=failed,
        first_pass_rate=first / decided if decided else None,
        average_retries=(technical + creative) / accepted if accepted else None,
        creative_retries=creative,
        technical_retries=technical,
        costs=costs,
    )
