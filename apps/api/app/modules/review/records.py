"""Build immutable shot records separately from the draft being edited."""

from collections import Counter, defaultdict
from collections.abc import Sequence
from typing import cast
from uuid import UUID

from app.core.runtime import Scope
from app.modules.auth.service import LOCAL_EMAIL
from app.modules.creation.models import ImageGroup, ImageShot, ImageTask, ShotVersion
from app.modules.creation.schemas import Binding, Output, SourceInput
from app.modules.drive import service as drive
from app.modules.jobs.schemas import AttemptView

from . import repo
from .schemas import (
    CallTrace,
    Comment,
    GroupDetail,
    GroupSummary,
    MaterialLabel,
    Origin,
    RecordFilter,
    ReviewState,
    ShotRef,
    Stage,
    VersionRecord,
)


def display(name: str) -> str:
    return "Studio Owner" if name == LOCAL_EMAIL else name.split("@", 1)[0]


def decision_block(frames: Sequence[ShotRef]) -> str | None:
    if not frames or any(not row.target for row in frames):
        return "还有照片未生成"
    for row in frames:
        v = row.target
        if not v:
            return "照片未生成"
        if v.state == "unknown":
            return "生成结果待核对"
        if v.state in {"planned", "queued", "running"}:
            return "等待生成完成"
        if v.state != "succeeded" or not v.asset_id:
            return "有照片未完成"
        if not row.selected or v.id != row.selected.id:
            return "当前照片与目标不符"
        if v.origin not in ("upload", "generation"):
            return "测试样片不可入库"
    return None


def stage(shots: list[ShotRef], awaiting: bool) -> Stage:
    counts = Counter(x.target.state for x in shots if x.target)
    if counts["unknown"]:
        return "unknown"
    if counts["running"]:
        return "running"
    if awaiting:
        return "awaiting_upload"
    if counts["queued"] + counts["planned"]:
        return "queued"
    if shots and all(x.selected and x.target and x.selected.id == x.target.id for x in shots):
        return "succeeded"
    if any(x.selected for x in shots):
        return "partial"
    if counts["failed"]:
        return "failed"
    return "cancelled" if counts["cancelled"] else "draft"


def output(v: ShotVersion | None) -> Output | None:
    if not v:
        return None
    return Output(
        id=v.id,
        asset_id=v.output_asset_id,
        version_no=v.version_no,
        origin=v.origin,
        state=v.state,
        error_code=v.parameters.get("errorCode"),
    )


async def summaries(
    s: Scope, rows: Sequence[tuple[ImageGroup, ImageTask, UUID | None]]
) -> list[GroupSummary]:
    groups = [g.id for g, _, _ in rows]
    if not groups:
        return []
    positions: dict[UUID, list[ImageShot]] = defaultdict(list)
    shots = await repo.shots(s, groups)
    ids = {x for shot in shots for x in (shot.target_id, shot.selected_id) if x}
    versions = {v.id: v for v in await repo.versions(s, ids=ids)}
    runs = await repo.runs(s, {v.run_id for v in versions.values()})
    cloud = await drive.transfers(s, {v.output_asset_id for v in versions.values() if v.output_asset_id})
    comments = await repo.comment_counts(s, groups)
    labels: dict[UUID, list[MaterialLabel]] = defaultdict(list)
    for b in await repo.bindings(s, ids):
        labels[b.version_id].append(
            MaterialLabel(
                kind=b.kind,
                actor_slot=b.actor_slot,
                mode=b.mode,
                number=b.snapshot.get("number"),
                name=b.snapshot.get("name", ""),
            )
        )
    for shot in shots:
        positions[shot.group_id].append(shot)
    result = []
    for g, t, album_id in rows:
        frames = []
        materials = {}
        awaiting = False
        targets = []
        for shot in positions[g.id]:
            v = versions[shot.target_id] if shot.target_id else None
            chosen = versions[shot.selected_id] if shot.selected_id else None
            if v:
                targets.append(v)
                awaiting = awaiting or v.provider == "harness" and v.state == "queued"
                for label in labels[v.id]:
                    materials[(label.actor_slot, label.kind, label.mode, label.number)] = label
            remote = cloud.get(chosen.output_asset_id) if chosen and chosen.output_asset_id else None
            frames.append(
                ShotRef(
                    id=shot.id,
                    shot_no=shot.shot_no,
                    target=output(v),
                    selected=output(chosen),
                    comment_count=comments.get(shot.id, 0),
                    drive_state=remote.state if remote else None,
                )
            )
        reason = decision_block(frames)
        if len(frames) != t.shots_per_group:
            reason = "还有照片未生成"
        latest = max(targets, key=lambda v: v.created_at, default=None)
        draft = runs[latest.run_id].plan.get("draft", {}) if latest else t.draft
        result.append(
            GroupSummary(
                group_id=g.id,
                group_no=g.group_no,
                title=g.title,
                task_id=t.id,
                task_title=t.title,
                people=t.people,
                source=cast(Origin, t.source),
                instruction=(draft.get("plan") or {}).get("instruction", t.instruction),
                style=draft.get("style", ""),
                revision=g.revision,
                review_state=cast(ReviewState, g.review_state),
                state=stage(frames, awaiting),
                created_at=g.created_at,
                updated_at=g.updated_at,
                reviewed_at=g.reviewed_at,
                album_id=album_id,
                selected_count=sum(1 for row in frames if row.selected),
                total=t.shots_per_group,
                ready=not reason and g.review_state == "pending",
                blocked_reason=reason,
                comment_count=sum(x.comment_count for x in frames),
                shots=frames,
                materials=list(materials.values()),
            )
        )
    return result


async def page(s: Scope, filters: RecordFilter):
    rows, total = await repo.page(s, filters)
    return await summaries(s, [tuple(x) for x in rows]), total


def note(row) -> Comment:
    c, email, token, shot_id, group_id = row
    return Comment(
        id=c.id,
        version_id=c.version_id,
        shot_id=shot_id,
        group_id=group_id,
        author=token or display(email),
        source="ai" if token else "manual",
        body=c.body,
        created_at=c.created_at,
    )


async def records(s: Scope, versions: Sequence[ShotVersion]) -> list[VersionRecord]:
    if not versions:
        return []
    ids = {v.id for v in versions}
    runs = await repo.runs(s, {v.run_id for v in versions})
    cloud = await drive.transfers(s, {v.output_asset_id for v in versions if v.output_asset_id})
    calls = {
        run: CallTrace(id=cid, token_prefix=p, skill=skill, proposal_id=pid)
        for run, cid, p, skill, pid in await repo.traces(s, set(runs))
    }
    inputs: dict[UUID, list[SourceInput]] = defaultdict(list)
    bindings: dict[UUID, list[Binding]] = defaultdict(list)
    comments: dict[UUID, list[Comment]] = defaultdict(list)
    attempts: dict[UUID, list[AttemptView]] = defaultdict(list)
    for row in await repo.notes(s, ids):
        comments[row[0].version_id].append(note(row))
    for entry in await repo.inputs(s, ids):
        inputs[entry.version_id].append(SourceInput.model_validate(entry.input_spec))
    for binding in await repo.bindings(s, ids):
        bindings[binding.version_id].append(Binding.model_validate(binding.snapshot))
    for vid, item in await repo.attempts(s, ids):
        attempts[vid].append(
            AttemptView(
                id=item.id,
                version_id=vid,
                attempt_no=item.attempt_no,
                status=item.status,
                reserved_minor=item.reserved_minor,
                charged_minor=item.charged_minor,
                error_code=item.error_code,
                started_at=item.started_at,
                finished_at=item.finished_at,
                remote_id=item.remote_id,
                usage=item.usage,
            )
        )
    result = []
    for v in versions:
        run = runs[v.run_id]
        plan = run.plan
        draft = plan.get("draft", {})
        result.append(
            VersionRecord(
                id=v.id,
                version_no=v.version_no,
                origin=v.origin,
                state=v.state,
                asset_id=v.output_asset_id,
                error_code=v.parameters.get("errorCode"),
                group_id=v.group_id,
                task_id=v.task_id,
                shot_id=v.shot_id,
                run_id=v.run_id,
                parent_id=v.parent_id,
                source_item_id=v.source_item_id,
                operation=run.operation,
                title=plan.get("title", ""),
                source="ai" if v.run_id in calls or plan.get("originToken") else "manual",
                instruction=(draft.get("plan") or {}).get("instruction", ""),
                aspect_ratio=plan["aspectRatio"],
                provider=v.provider,
                model=v.model,
                seed=v.parameters.get("seed"),
                engine=v.parameters.get("engine"),
                call=calls.get(v.run_id),
                prompt_revision=v.prompt_revision,
                auto_prompt=v.auto_prompt,
                final_prompt=v.final_prompt,
                bindings=bindings[v.id],
                inputs=inputs[v.id],
                transfer=cloud.get(v.output_asset_id) if v.output_asset_id else None,
                attempts=attempts[v.id],
                currency=run.currency,
                ceiling_minor=plan.get("unitMinor", 0),
                comments=comments[v.id],
                created_at=v.created_at,
                finished_at=v.finished_at,
                late=bool(v.parameters.get("stopRequested") or v.parameters.get("historical")),
            )
        )
    return result


async def detail(s: Scope, ident: UUID) -> GroupDetail:
    g, t = await repo.group(s, ident)
    summary = (await summaries(s, [(g, t, await repo.album_id(s, ident))]))[0]
    versions = await records(s, await repo.versions(s, group_id=ident))
    return GroupDetail(
        **summary.model_dump(),
        versions=versions,
        author=display(await repo.author(s, t.created_by)),
        reviewed_by=display(await repo.author(s, g.reviewed_by)) if g.reviewed_by else None,
    )


async def history(s: Scope, ident: UUID):
    await repo.via_shot(s, ident)
    return await records(s, await repo.versions(s, shot_id=ident))
