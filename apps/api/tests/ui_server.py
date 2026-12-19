"""Ephemeral, loopback-only browser fixture. Never start the preview database as a test worker."""

import asyncio
import json
import os
import secrets
import signal
import sys
import tempfile
from pathlib import Path

import uvicorn
from sqlalchemy.engine import make_url

from app.core.config import Settings
from app.core.runtime import Runtime, Scope
from app.main import create_app
from app.modules.auth import service as auth
from app.modules.creation import service as creation
from app.modules.creation.schemas import Resolve, RunRequest, TaskCreate
from app.modules.jobs import service as jobs

from .conftest import namespace
from .seed_workspace import Sample


async def seed(config: Settings, schema: str, data: dict):
    rt = Runtime(config, schema=schema)
    try:
        actor = await auth.load_local(rt)
        rt.local_user = actor
        async with rt.db.transaction() as db:
            s = Scope(rt, db, actor)
            fixture = Sample(s, data)
            await fixture.materials()
            await fixture.albums()
            request = TaskCreate.model_validate(
                {
                    "title": "雪落窗前",
                    "draft": {
                        "model": "fixture",
                        "style": "雪景逆光",
                        "plan": {
                            "version": 1,
                            "people": 1,
                            "portraits": {"A": {"mode": "library", "number": 1}},
                            "instruction": "人像 001，参考雪落窗前。三组，每组六张，每组换一套穿搭，动作各不相同。",
                            "groups": [
                                {
                                    "outfits": {"A": {"mode": "library", "number": n}},
                                    "shots": [{"poses": {"A": {"mode": "library", "number": 4}}}]
                                    + [{}] * 5,
                                }
                                for n in (1, 2, 3)
                            ],
                        },
                    },
                }
            )
            t = await creation.create(s, request)
            plan = await creation.resolve(s, t.task_id, Resolve(revision=t.revision))
            await creation.submit(
                s,
                t.task_id,
                RunRequest(revision=plan.revision, operation="generate", plan_hash=plan.plan_hash),
                "initial",
            )
        while await jobs.run_one(rt, actor.workspace_id):
            pass
    finally:
        await rt.db.close()
        await rt.providers.close()


async def main():
    url = make_url(os.environ["DATABASE_URL_TEST"])
    if (
        os.environ.get("ENABLE_MOCK_PROVIDERS") != "true"
        or url.get_backend_name() != "postgresql"
        or not url.database
        or "test" not in url.database
        or os.environ.get("DATABASE_URL")
        and make_url(os.environ["DATABASE_URL"]).database == url.database
    ):
        raise RuntimeError("浏览器回归仅可使用独立测试库")
    dataset = json.load(sys.stdin)
    port = int(os.getenv("STUDIO_QA_PORT", "4394"))
    with (
        tempfile.TemporaryDirectory(prefix="studio-qa-") as scratch,
        namespace(url.set(drivername="postgresql+psycopg")) as (schema, alembic),
    ):
        from alembic import command

        command.upgrade(alembic, "head")
        config = Settings.model_validate(
            dict(
                database_url=url.render_as_string(hide_password=False),
                public_base_url=f"http://127.0.0.1:{port}",
                host="127.0.0.1",
                port=port,
                app_mode="local",
                app_role="api",
                enable_mock_providers=True,
                app_signing_secret=secrets.token_hex(32),
                app_encryption_key=secrets.token_hex(32),
                storage_driver="local-cas",
                cas_root=Path(scratch),
            )
        )
        await seed(config, schema, dataset)
        app = create_app(config, schema=schema)
        server = uvicorn.Server(
            uvicorn.Config(
                app,
                host=config.host,
                port=port,
                ws="none",
                access_log=False,
                proxy_headers=False,
                timeout_graceful_shutdown=5,
                log_level="warning",
            )
        )
        # Uvicorn re-raises the shutdown signal after draining active connections.
        # Restore it after the isolated schema and CAS have a chance to close.
        prior = signal.signal(signal.SIGTERM, lambda _signum, _frame: None)
        try:
            await server.serve()
        finally:
            signal.signal(signal.SIGTERM, prior)


if __name__ == "__main__":
    asyncio.run(main())
