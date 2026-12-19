"""Keep identity task-wide and a wardrobe within its group, even with unspecified inputs."""

from uuid import UUID

from app.core.crypto import fingerprint
from app.core.db import utcnow
from app.core.errors import invalid
from app.core.runtime import Scope
from app.modules.jobs import service as jobs

from . import repo
from .models import ImageRun, ShotVersion
from .schemas import Basis, PhotoPlan, Preview, RepeatPlan, SourceInput

type Coord = tuple[int, int]


def duties(frame: Preview, plan: PhotoPlan) -> dict[UUID, str]:
    roles = {}
    for b in frame.bindings:
        if b.mode != "random" or b.kind not in {"person", "wear"}:
            continue
        if b.kind == "wear" and len(plan.groups[frame.group - 1].shots) == 1:
            continue
        name = ("左侧" if b.actor_slot == 1 else "右侧") if plan.people == 2 else ""
        roles[b.continuity_key] = name + (
            "人物的五官、脸型、发型和肤色" if b.kind == "person" else "人物的整套服装、剪裁和配饰"
        )
    return roles


def as_reference(dep: Basis, index: int) -> SourceInput:
    if not dep.version_id or not dep.asset_id:
        invalid("基准图缺失", group=dep.group, shot=dep.shot)
    return SourceInput(
        position=index,
        actor_slot=0,
        purpose="baseline",
        asset_id=dep.asset_id,
        baseline_id=dep.version_id,
        label="、".join(dep.uses),
    )


def compose(prompt: str, bases: list[Basis], first: int) -> str:
    """Expand only once, after we know every actual image position."""
    if not bases:
        return prompt
    original = prompt
    total = first - 1 + len(bases)
    if first > 1:
        original = original.replace(
            f"请根据提供的 {first - 1} 张参考图", f"请根据提供的 {total} 张参考图", 1
        )
    else:
        original = original.replace("请生成一张", f"请根据提供的 {total} 张参考图，生成一张", 1)
    # Only substitute our own lines, never discard original user prose.
    mapping = {"人物的五官": "人物", "人物的整套服装": "服装"}
    lines = original.splitlines()
    for i, dep in enumerate(bases, first):
        for use in dep.uses:
            side = use[:2] if use.startswith(("左侧", "右侧")) else ""
            role = next((v for k, v in mapping.items() if k in use), None)
            if not role:
                continue
            for n, line in enumerate(lines):
                head = f"• {side}{role}　"
                if line.startswith((head + "随机生成一位", head + "为本组随机搭配")):
                    lines[n] = f"{head}沿用图{i}中{use}。"
    lines.append("组图基准（仅保持指定部分）")
    lines.extend(
        f"图{i}仅用于保持{'、'.join(dep.uses)}，忽略原动作、镜头和背景。"
        for i, dep in enumerate(bases, first)
    )
    return "\n".join(lines)


def effective(recipe_hash: str, refs: list[Basis], text: str) -> str:
    return (
        fingerprint([recipe_hash, [b.model_dump(mode="json") for b in refs], text])
        if refs
        else recipe_hash
    )


async def preview(
    s: Scope, task_id: UUID | None, plan: PhotoPlan, frames: list[Preview], *, mock: bool
) -> None:
    roles = {f.coord: duties(f, plan) for f in frames}
    keys = {key for r in roles.values() for key in r}
    anchors = await repo.anchors(s, task_id, keys, mock=mock) if task_id else {}
    leaders: dict[UUID, Coord] = {}
    for frame in frames:
        refs: dict[tuple[int, int, UUID | None], Basis] = {}
        for key, use in roles[frame.coord].items():
            version = anchors.get(key)
            if version:
                g, i = version.parameters["coordinate"]
                entry = refs.setdefault(
                    (g, i, version.id),
                    Basis(
                        group=g, shot=i, version_id=version.id, asset_id=version.output_asset_id, uses=[]
                    ),
                )
            else:
                pos = leaders.setdefault(key, frame.coord)
                if pos == frame.coord:
                    continue
                entry = refs.setdefault((*pos, None), Basis(group=pos[0], shot=pos[1], uses=[]))
            entry.uses.append(use)
        frame.baselines = list(refs.values())
        if not frame.baselines:
            continue
        if (
            frame.selected
            and not frame.changed
            and any(b.version_id == frame.selected.id for b in frame.baselines)
        ):
            future = frame.model_copy(deep=True)
            attach_known(future)
            if future.effective_hash:
                frame.repeat = RepeatPlan(
                    auto_prompt=future.auto_prompt,
                    final_prompt=future.final_prompt,
                    inputs=future.inputs,
                    baselines=future.baselines,
                    effective_hash=future.effective_hash,
                )
            frame.baselines = [b for b in frame.baselines if b.version_id != frame.selected.id]
        attach_known(frame)


def attach_known(frame: Preview) -> None:
    if frame.baselines and all(dep.asset_id for dep in frame.baselines):
        first = len(frame.inputs) + 1
        frame.inputs.extend(as_reference(b, i) for i, b in enumerate(frame.baselines, first))
        frame.auto_prompt = compose(frame.auto_prompt, frame.baselines, first)
        frame.final_prompt = (
            frame.auto_prompt + frame.prompt_append
            if frame.prompt_append
            else compose(frame.final_prompt, frame.baselines, first)
        )
        frame.effective_hash = effective(frame.input_hash, frame.baselines, frame.final_prompt)


def schedule(frames: list[Preview], plan: PhotoPlan, versions: dict[Coord, ShotVersion]) -> None:
    # Choose leaders within the *submitted* subset. A trial anywhere in the
    # matrix becomes a valid anchor, without dispatching earlier coordinates.
    leaders: dict[UUID, Coord] = {}
    for f in frames:
        v = versions[f.coord]
        existing = {use: b for b in f.baselines if b.version_id for use in b.uses}
        refs: dict[UUID, Basis] = {}
        for key, use in duties(f, plan).items():
            known = existing.get(use)
            if known and known.version_id:
                refs[known.version_id] = known
                continue
            lead = leaders.setdefault(key, f.coord)
            if lead == f.coord:
                continue
            earlier = versions[lead]
            refs.setdefault(
                earlier.id, Basis(group=lead[0], shot=lead[1], version_id=earlier.id, uses=[])
            ).uses.append(use)
        v.parameters = {
            **v.parameters,
            "baselines": [b.model_dump(mode="json") for b in refs.values()],
            "baseCount": sum(i.purpose != "baseline" for i in f.inputs),
        }
        if f.effective_hash and refs and all(b.asset_id for b in refs.values()):
            v.parameters = {**v.parameters, "attached": True}
            v.input_hash = f.effective_hash


async def advance(s: Scope, run: ImageRun) -> None:
    """Called under the task lock. Only versions with all dependencies ready are enqueued."""
    from .execution import version_input

    await s.db.flush()
    items = await repo.run_versions(s, run.id)
    waiting = [
        (v, [Basis.model_validate(b) for b in v.parameters.get("baselines", [])])
        for v in items
        if v.state == "planned"
    ]
    if not waiting:
        return
    needed = {b.version_id for _, entries in waiting for b in entries if b.version_id}
    linked = await repo.versions(s, needed)
    for v, bases in waiting:
        parents = [linked[b.version_id] for b in bases if b.version_id]
        if len(parents) != len(bases):
            invalid("基准版本不可用")
        if any(p.state in {"failed", "cancelled"} or p.parameters.get("stopRequested") for p in parents):
            v.parameters = {**v.parameters, "errorCode": "BASELINE_FAILED"}
            v.finished_at = utcnow()
            v.state = "failed"
            await jobs.notify(
                s,
                run.task_id,
                "shot.updated",
                runId=str(run.id),
                groupId=str(v.group_id),
                shotId=str(v.shot_id),
                versionId=str(v.id),
                state="failed",
            )
            continue
        if not all(p.state == "succeeded" for p in parents):
            continue
        if bases and not v.parameters.get("attached"):
            first = v.parameters["baseCount"] + 1
            for index, (basis, parent) in enumerate(zip(bases, parents, strict=True), first):
                basis.asset_id = parent.output_asset_id
                s.db.add(version_input(s, v, as_reference(basis, index)))
            v.auto_prompt = compose(v.auto_prompt, bases, first)
            extra = v.parameters.get("promptAppend")
            v.final_prompt = v.auto_prompt + extra if extra else compose(v.final_prompt, bases, first)
            v.input_hash = effective(v.parameters["recipeHash"], bases, v.final_prompt)
            v.parameters = {
                **v.parameters,
                "attached": True,
                "baselines": [b.model_dump(mode="json") for b in bases],
            }
        v.state = "queued"
        if v.provider == "harness":
            await jobs.notify(
                s,
                run.task_id,
                "shot.updated",
                runId=str(run.id),
                groupId=str(v.group_id),
                shotId=str(v.shot_id),
                versionId=str(v.id),
                state="awaiting_upload",
            )
        else:
            await jobs.enqueue(s, run.id, v.id)
    await s.db.flush()
