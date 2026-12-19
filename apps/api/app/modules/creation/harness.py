"""Client-side rendering. A frozen shot can be completed once by the initiating actor."""

import hashlib
from uuid import UUID

from anyio import to_thread

from app.core.errors import conflict, forbidden, invalid, not_found
from app.core.runtime import Scope
from app.modules.auth import service as auth
from app.providers.image import Picture, normalized

from . import repo
from .models import ImageShot, ShotVersion, VersionInput
from .schemas import Delivery, RunView


async def pending(s: Scope, ident: UUID, *, lock: bool = False):
    from .service import lock_job

    s.actor.require_write()
    if s.actor.token_id:
        s.actor.require_scope("local_exec")
    version = await s.db.get(ShotVersion, (s.ws, ident))
    if not version or version.provider != "harness":
        not_found()
    if lock:
        _, run, version = await lock_job(s, version.run_id, ident)
    else:
        run = await repo.run(s, version.run_id)
    origin = run.plan.get("originToken")
    if s.user != run.requested_by or origin and str(s.actor.token_id) != origin:
        forbidden()
    shot = await s.db.get(ImageShot, (s.ws, version.shot_id))
    if not shot or shot.target_id != version.id or version.state != "queued":
        conflict("这张照片当前不接受回传")
    return run, version


async def input_picture(s: Scope, ident: UUID, position: int) -> tuple[bytes, str]:
    from app.modules.assets import service as assets

    run, _ = await pending(s, ident)
    item = await s.db.get(VersionInput, (s.ws, ident, position))
    if not item:
        not_found()
    asset, blob = await assets.access(s, item.asset_id, task_id=run.task_id)
    crop = item.input_spec.get("crop")
    bounds = (crop[0], crop[1], crop[2], crop[3]) if crop else None
    return await to_thread.run_sync(normalized, Picture(await assets.local_path(s, asset, blob), bounds))


async def deliver(s: Scope, ident: UUID, data: Delivery) -> RunView:
    from app.modules.assets import service as assets

    from .execution import view_run
    from .service import task_update

    if s.actor.token_id:
        s.actor.require_scope("ingest")
    run, v = await pending(s, ident, lock=True)
    if hashlib.sha256(v.final_prompt.encode()).hexdigest() != data.prompt_hash:
        invalid("提示词与本次任务不符")
    asset = await assets.returned(s, data.asset_id, ident)
    v.parameters = {**v.parameters, "engine": data.engine, "promptHash": data.prompt_hash}
    await s.db.flush()
    await task_update(s, run.id, ident, state="succeeded", output=asset.id)
    auth.audit(s, "harness.delivered", "version", v.id, runId=str(run.id), assetId=str(asset.id))
    return await view_run(s, run)
