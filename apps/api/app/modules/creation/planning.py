from collections.abc import Sequence
from uuid import UUID

from app.core.crypto import fingerprint
from app.core.db import new_id, utcnow
from app.core.errors import conflict, invalid
from app.core.runtime import Scope
from app.modules.jobs import service as jobs
from app.modules.jobs.schemas import ModelInfo

from . import continuity, repo
from .models import ImageGroup, ImageShot, ImageTask, ShotVersion
from .recipe import Compiler
from .schemas import (
    Binding,
    Draft,
    Output,
    PlanResult,
    Preview,
    Resolve,
    RunRequest,
    SourceInput,
    TaskCreate,
    TaskDetail,
    TaskSummary,
    TaskUpdate,
)


def output(version: ShotVersion, err: str | None = None) -> Output:
    return Output(
        id=version.id,
        version_no=version.version_no,
        asset_id=version.output_asset_id,
        origin=version.origin,
        state=version.state,
        error_code=err or version.parameters.get("errorCode"),
    )


def summary(t: ImageTask, previews: list[UUID] | None = None) -> TaskSummary:
    return TaskSummary(
        task_id=t.id,
        title=t.title,
        purpose=t.purpose,
        source=t.source,
        state=t.state,
        revision=t.revision,
        updated_at=t.updated_at,
        previews=previews or [],
        photo_count=t.group_count * t.shots_per_group,
    )


def shape(draft: Draft) -> tuple[int, int, int, str]:
    if draft.material:
        count = len(draft.material.slots)
        return (1, (count + 11) // 12, min(12, count), draft.material.instruction)
    if draft.plan:
        return (
            draft.plan.people,
            len(draft.plan.groups),
            len(draft.plan.groups[0].shots),
            draft.plan.instruction,
        )
    return (1, 1, 1, "")


def serialize(draft: Draft) -> dict:
    return draft.model_dump(mode="json", by_alias=True, exclude_none=True, exclude_unset=False)


def assert_revision(task: ImageTask, revision: int) -> None:
    if task.revision != revision:
        conflict(revision=task.revision)


async def create(s: Scope, data: TaskCreate, *, source_ref: str | None = None) -> ImageTask:
    s.actor.require_write()
    if data.parent_id:
        await repo.task(s, data.parent_id)
    d = data.draft
    if d.material and data.purpose != d.material.kind or d.plan and data.purpose != "photo":
        invalid("素材与任务用途不一致")
    people, groups, each, note = shape(d)
    row = ImageTask(
        id=new_id(),
        workspace_id=s.ws,
        created_by=s.user,
        source="ai" if s.actor.token_id else "manual",
        source_ref=source_ref or (str(new_id()) if s.actor.token_id else None),
        purpose=data.purpose,
        title=data.title.strip(),
        instruction=note,
        people=people,
        group_count=groups,
        shots_per_group=each,
        draft=serialize(d),
        parent_id=data.parent_id,
    )
    s.db.add(row)
    await s.db.flush()
    return row


async def save(s: Scope, t: ImageTask, data: TaskUpdate, revision: int) -> None:
    s.actor.require_write()
    assert_revision(t, revision)
    d = data.draft
    body = serialize(d)
    if t.draft == body and t.title == data.title.strip():
        return
    people, groups, each, note = shape(d)
    purpose = d.material.kind if d.material else "photo" if d.plan else t.purpose
    if (t.people, t.group_count, t.shots_per_group, t.purpose) != (people, groups, each, purpose):
        if await repo.groups(s, t.id):
            conflict("人数或组数已变化，请另存为新草稿", fork=True)
    t.people, t.group_count, t.shots_per_group, t.instruction = people, groups, each, note
    t.purpose = purpose
    t.title = data.title.strip()
    t.draft = body
    t.revision += 1
    t.updated_at = utcnow()
    await s.db.flush()


class Layout:
    def __init__(
        self, groups: Sequence[ImageGroup], shots: Sequence[ImageShot], versions: dict[UUID, ShotVersion]
    ):
        self.groups = {g.group_no: g for g in groups}
        self.by_id = {g.id: g for g in groups}
        self.shots = {(self.by_id[a.group_id].group_no, a.shot_no): a for a in shots}
        self.versions = versions

    @classmethod
    async def read(cls, s: Scope, task_id: UUID, *, lock: bool = False) -> "Layout":
        groups = await repo.groups(s, task_id, lock)
        shots = await repo.shots(s, task_id, lock)
        ids = {v for shot in shots for v in (shot.target_id, shot.selected_id) if v}
        versions = await repo.versions(s, ids)
        return cls(groups, shots, versions)

    async def ensure(self, s: Scope, t: ImageTask) -> None:
        if self.groups:
            return
        for n in range(1, t.group_count + 1):
            title = t.title if t.group_count == 1 else f"{t.title} · 第 {n} 组"
            group = ImageGroup(id=new_id(), workspace_id=s.ws, task_id=t.id, group_no=n, title=title)
            s.db.add(group)
            self.groups[n] = group
            self.by_id[group.id] = group
        await s.db.flush()
        for g in self.groups.values():
            for i in range(1, t.shots_per_group + 1):
                if t.purpose != "photo" and (g.group_no - 1) * 12 + i > len(
                    t.draft["material"]["slots"]
                ):
                    continue
                shot = ImageShot(id=new_id(), workspace_id=s.ws, task_id=t.id, group_id=g.id, shot_no=i)
                s.db.add(shot)
                self.shots[g.group_no, i] = shot
        await s.db.flush()

    def attach(self, frame: Preview) -> None:
        shot = self.shots.get(frame.coord)
        if not shot:
            return
        group = self.by_id[shot.group_id]
        frame.group_id = group.id
        frame.shot_id = shot.id
        frame.review_state = group.review_state
        frame.review_revision = group.revision
        if shot.target_id:
            frame.target = output(self.versions[shot.target_id])
        if shot.selected_id:
            version = self.versions[shot.selected_id]
            frame.selected = output(version)
            frame.changed = frame.input_hash != version.parameters.get("recipeHash", version.input_hash)


async def detail(s: Scope, t: ImageTask) -> TaskDetail:
    layout = await Layout.read(s, t.id)
    ids = list(layout.versions)
    refs: dict[UUID, list[SourceInput]] = {}
    chosen: dict[UUID, list[Binding]] = {}
    if ids:
        for item in await repo.inputs(s, ids):
            refs.setdefault(item.version_id, []).append(SourceInput.model_validate(item.input_spec))
        for item in await repo.bindings(s, ids):
            chosen.setdefault(item.version_id, []).append(Binding.model_validate(item.snapshot))
    frames = []
    for coord, shot in sorted(layout.shots.items()):
        ident = shot.target_id or shot.selected_id
        if not ident:
            continue
        version = layout.versions[ident]
        f = Preview(
            group=coord[0],
            shot=coord[1],
            auto_prompt=version.auto_prompt,
            final_prompt=version.final_prompt,
            inputs=refs.get(ident, []),
            bindings=chosen.get(ident, []),
            input_hash=version.parameters.get("recipeHash", version.input_hash),
            source_item_id=version.source_item_id,
            slot=version.parameters.get("slot"),
            prompt_revision=version.prompt_revision,
            changed=False,
        )
        layout.attach(f)
        f.effective_hash = version.input_hash
        f.baselines = [
            continuity.Basis.model_validate(entry) for entry in version.parameters.get("baselines", [])
        ]
        frames.append(f)
    return TaskDetail(
        **summary(t).model_dump(),
        draft=Draft.model_validate(t.draft),
        shots=frames,
        active_run_id=await repo.active_run(s, t.id),
    )


async def inspect(s: Scope, draft: Draft, task_id: UUID | None) -> list[Preview]:
    if task_id:
        await repo.task(s, task_id)
    frames = await Compiler(s, task_id or UUID(int=0), draft).build()
    if task_id:
        layout = await Layout.read(s, task_id)
        for f in frames:
            layout.attach(f)
    if draft.plan and len(frames) > 1:
        await continuity.preview(s, task_id, draft.plan, frames, mock=draft.model == "fixture")
    return frames


async def compile_plan(s: Scope, t: ImageTask) -> tuple[PlanResult, ModelInfo]:
    d = Draft.model_validate(t.draft)
    model = await jobs.configured(s, d.model)
    frames = await inspect(s, d, t.id)
    changed = sum(f.changed for f in frames)
    for f in frames:
        if f.check_edits:
            invalid("请核对本张手改提示词", group=f.group, shot=f.shot, field="prompt")
        reserved = len(f.inputs) + sum(1 for dep in f.baselines if not dep.asset_id)
        if reserved > model.max_references or f.baselines and not model.supports_baseline:
            invalid("参考图超出模型上限", group=f.group, shot=f.shot, limit=model.max_references)
    # Include both pointers. A late completion, upload or review decision invalidates old approval.
    plan_hash = fingerprint(
        [
            str(t.id),
            t.revision,
            model.revision,
            [
                [
                    f.effective_hash or f.input_hash,
                    f.repeat.effective_hash if f.repeat else None,
                    [entry.model_dump(mode="json") for entry in f.baselines],
                    str(f.target.id) if f.target else None,
                    str(f.selected.id) if f.selected else None,
                    f.review_revision,
                ]
                for f in frames
            ],
        ]
    )
    unit = model.ceiling_minor or 0
    return PlanResult(
        task_id=t.id,
        revision=t.revision,
        model=model.id,
        plan_hash=plan_hash,
        targets=frames,
        generate=changed,
        kept=len(frames) - changed,
        currency=model.currency,
        unit_minor=unit,
        ceiling_minor=unit * changed,
        mock=model.mock,
    ), model


async def resolve(s: Scope, ident: UUID, data: Resolve) -> PlanResult:
    t = await repo.task(s, ident, lock=True)
    assert_revision(t, data.revision)
    if data.draft:
        await save(s, t, TaskUpdate(title=t.title, draft=data.draft), data.revision)
    plan, model = await compile_plan(s, t)
    if data.operation:
        frames = choose(
            plan,
            RunRequest(
                revision=t.revision,
                operation=data.operation,
                targets=data.targets,
                plan_hash=plan.plan_hash,
            ),
        )
        if any(
            len(f.inputs) > model.max_references or f.baselines and not model.supports_baseline
            for f in frames
        ):
            invalid("模型不支持本次参考图数量")
        plan.kept = sum(
            1 for f in plan.targets if f.selected and f.coord not in {x.coord for x in frames}
        )
        plan.generate = len(frames)
        plan.ceiling_minor = plan.unit_minor * len(frames)
        plan.targets = frames
    return plan


def choose(plan: PlanResult, request: RunRequest) -> list[Preview]:
    if plan.plan_hash != request.plan_hash:
        conflict("输入、价格或结果已变化，请重新核对")
    op = request.operation
    candidates = plan.targets
    if request.targets:
        index = {f.coord: f for f in candidates}
        if any(t.coord not in index for t in request.targets):
            invalid("照片位置超出范围")
        candidates = [index[t.coord] for t in request.targets]
    if op in {"reroll", "trial"}:
        candidates = [
            f.model_copy(update={k: getattr(f.repeat, k) for k in type(f.repeat).model_fields})
            if f.repeat
            else f
            for f in candidates
        ]
    if op == "continue":
        if not any(f.selected for f in plan.targets):
            conflict("请先完成一张试拍")
        if any(f.selected and f.changed for f in plan.targets):
            conflict("试拍搭配已修改，请先更新试拍")
        candidates = [f for f in candidates if not f.selected]
    elif op in {"update", "generate"}:
        if (
            op == "update"
            and any(f.selected and f.changed for f in plan.targets)
            and any(not f.target for f in plan.targets)
        ):
            candidates = [f for f in candidates if f.selected]
        candidates = [f for f in candidates if f.changed]
    elif op == "retry":
        candidates = [f for f in candidates if f.target and f.target.state in ("failed", "cancelled")]
    if not candidates:
        conflict("没有需要生成的照片")
    for item in candidates:
        if item.review_state in {"approved", "cancelled"}:
            conflict("已入库或已取消的组不能直接修改", group=item.group, fork=True)
        if item.target and item.target.state in {"unknown", "planned", "running", "queued"}:
            conflict("该位置仍在执行或核对中", group=item.group, shot=item.shot)
    return candidates
