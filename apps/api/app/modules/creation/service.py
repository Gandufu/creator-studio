from uuid import UUID

from app.core.errors import not_found
from app.core.runtime import Scope
from app.core.schemas import Page

from . import execution, planning, repo
from .models import ImageGroup, ImageShot, ImageTask, ShotVersion
from .schemas import RunView, TaskCreate, TaskDetail, TaskSummary, TaskUpdate


async def node_task(s: Scope, kind: str, ident: UUID) -> UUID:
    if kind == "draft":
        item = await s.db.get(ImageTask, (s.ws, ident))
        if not item or item.archived_at:
            not_found()
        return item.id
    model = {"wear": ImageGroup, "pose": ImageShot, "output": ShotVersion, "prompt": ShotVersion}.get(
        kind
    )
    if not model:
        not_found()
    entity = await s.db.get(model, (s.ws, ident))
    if not entity:
        not_found()
    return entity.task_id


delivery_scope = repo.delivery_scope
submit = execution.submit
resolve = planning.resolve
inspect = planning.inspect
stop = execution.stop


async def create(s: Scope, data: TaskCreate, *, source_ref: str | None = None) -> TaskDetail:
    return await planning.detail(s, await planning.create(s, data, source_ref=source_ref))


async def get(s: Scope, task_id: UUID) -> TaskDetail:
    return await planning.detail(s, await repo.task(s, task_id))


async def recent(s: Scope, page: Page, q: str, purpose: str) -> tuple[list[TaskSummary], int]:
    rows, total = await repo.recent(s, page, q, purpose)
    result = []
    for t in rows:
        layout = await planning.Layout.read(s, t.id)
        previews = [
            layout.versions[shot.selected_id].output_asset_id
            for _, shot in sorted(layout.shots.items())
            if shot.selected_id
        ]
        result.append(planning.summary(t, [item for item in previews[:3] if item]))
    return result, total


async def update(s: Scope, task_id: UUID, revision: int, data: TaskUpdate) -> TaskDetail:
    task = await repo.task(s, task_id, lock=True)
    await planning.save(s, task, data, revision)
    return await planning.detail(s, task)


async def get_run(s: Scope, run_id: UUID) -> RunView:
    return await execution.view_run(s, await repo.run(s, run_id))


async def execution_context(rt, db, workspace: UUID, run_id: UUID) -> Scope:
    from app.core.runtime import Actor

    from .models import ImageRun

    row = await db.get(ImageRun, (workspace, run_id))
    if not row:
        not_found()
    return Scope(rt, db, Actor(workspace, row.requested_by, "editor", system=True))


async def run_info(s: Scope, ident: UUID):
    return await repo.run(s, ident)


async def lock_job(s: Scope, run_id: UUID, version_id: UUID):
    run = await repo.run(s, run_id)
    task = await repo.task(s, run.task_id, lock=True)
    run = await repo.run(s, run_id, lock=True)
    version = await s.db.get(
        ShotVersion, (s.ws, version_id), with_for_update=True, populate_existing=True
    )
    if not version or version.run_id != run.id:
        not_found()
    return task, run, version


async def input_files(s: Scope, version_id: UUID, task_id: UUID):
    from app.modules.assets import service as assets
    from app.providers.image import Picture

    result: list[Picture] = []
    for entry in await repo.inputs(s, [version_id]):
        image, blob = await assets.access(s, entry.asset_id, task_id=task_id)
        crop = entry.input_spec.get("crop")
        bounds = (crop[0], crop[1], crop[2], crop[3]) if crop else None
        result.append(Picture(await assets.local_path(s, image, blob), bounds))
    return result


async def task_update(
    s: Scope,
    run_id: UUID,
    version_id: UUID,
    *,
    state: str,
    error_code: str | None = None,
    output: UUID | None = None,
) -> None:
    from app.core.db import utcnow
    from app.modules.jobs import service as jobs

    t, run, v = await lock_job(s, run_id, version_id)
    if v.state in {"succeeded", "failed", "cancelled"}:
        return
    v.state = state
    if error_code:
        v.parameters = {**v.parameters, "errorCode": error_code}
    if state == "running":
        t.state = "running"
    if state in {"succeeded", "failed", "cancelled"}:
        v.finished_at = utcnow()
    if output:
        v.output_asset_id = output
        shot = await s.db.get(ImageShot, (s.ws, v.shot_id), with_for_update=True)
        group = await s.db.get(ImageGroup, (s.ws, v.group_id), with_for_update=True)
        if (
            shot
            and group
            and group.review_state != "approved"
            and shot.target_id == v.id
            and not v.parameters.get("stopRequested")
        ):
            shot.selected_id = v.id
            group.revision += 1
            group.updated_at = utcnow()
    await jobs.notify(
        s,
        t.id,
        "shot.updated",
        runId=str(run_id),
        groupId=str(v.group_id),
        shotId=str(v.shot_id),
        versionId=str(v.id),
        state=state,
    )
    if state != "running":
        await execution.refresh_task(s, t, run)


async def quote(s: Scope, task_id: UUID, request):
    task = await repo.task(s, task_id, lock=True)
    planning.assert_revision(task, request.revision)
    plan, model = await planning.compile_plan(s, task)
    selected = planning.choose(plan, request)
    return task, model, selected, len(selected) * plan.unit_minor


async def notify_delivery(s: Scope, asset_id: UUID | None, state: str) -> None:
    from app.modules.jobs import service as jobs

    if not asset_id:
        return
    for task_id, version_id in await repo.outputs(s, asset_id):
        await jobs.notify(
            s, task_id, "drive.updated", assetId=str(asset_id), versionId=str(version_id), state=state
        )


async def return_folder(s: Scope, version_id: UUID) -> str:
    from app.modules.assets.service import FOLDERS

    version = await s.db.get(ShotVersion, (s.ws, version_id))
    if not version:
        not_found()
    task = await repo.task(s, version.task_id)
    if task.purpose != "photo":
        return FOLDERS[task.purpose]
    group = await s.db.get(ImageGroup, (s.ws, version.group_id))
    if not group:
        not_found()
    return f"Generations/{task.id}/{group.group_no:02}"


async def deliver(s: Scope, version_id: UUID, data):
    from . import harness

    return await harness.deliver(s, version_id, data)


async def input_picture(s: Scope, version_id: UUID, position: int) -> tuple[bytes, str]:
    from . import harness

    return await harness.input_picture(s, version_id, position)


async def save_snapshot(s: Scope, v: ShotVersion, frame: planning.Preview) -> None:
    await execution.save_references(s, v, frame.bindings, frame.inputs)


async def photo_progress(s: Scope, t: ImageTask) -> None:
    if await repo.active_run(s, t.id):
        return
    rows = await repo.shots(s, t.id)
    ready = sum(1 for row in rows if row.selected_id and row.selected_id == row.target_id)
    if ready:
        t.state = "succeeded" if ready == len(rows) else "partial"
