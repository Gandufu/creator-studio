import asyncio
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from uuid import UUID

import structlog

from app.core.runtime import Runtime
from app.modules.auth import service as auth
from app.modules.drive import service as drive
from app.modules.jobs import service as jobs

log = structlog.get_logger()

type Consumer = Callable[[Runtime, UUID], Awaitable[bool]]


async def _listen(rt: Runtime, wake: asyncio.Event) -> None:
    """LISTEN is only a latency optimization. An idle consumer also wakes on timeout."""
    while True:
        try:
            async with rt.db.engine.connect() as conn:
                raw = (await conn.get_raw_connection()).driver_connection
                if raw is None:
                    raise RuntimeError("Listener disconnected")

                def signal(*_: object) -> None:
                    wake.set()

                await raw.add_listener("studio_job_ready", signal)
                try:
                    while not raw.is_closed():
                        await asyncio.sleep(30)
                        await conn.exec_driver_sql("SELECT 1")
                        await conn.commit()
                finally:
                    if not raw.is_closed():
                        await raw.remove_listener("studio_job_ready", signal)
        except Exception as exc:
            log.warning("queue.listen", error=type(exc).__name__)
            await asyncio.sleep(5)


async def _consume(rt: Runtime, lane: str, consume: Consumer, wake: asyncio.Event) -> None:
    while True:
        wake.clear()
        busy = False
        try:
            for ws in await auth.workspace_ids(rt):
                try:
                    busy = await consume(rt, ws) or busy
                except Exception as exc:
                    log.error("queue.error", lane=lane, error=type(exc).__name__)
        except Exception as exc:
            log.error("queue.unavailable", lane=lane, error=type(exc).__name__)
        if not busy:
            try:
                await asyncio.wait_for(wake.wait(), timeout=2.0)
            except TimeoutError:
                pass


@asynccontextmanager
async def workers(rt: Runtime, enabled: bool = True) -> AsyncIterator[None]:
    tasks: list[asyncio.Task[None]] = []
    if enabled:
        wake = asyncio.Event()
        tasks.append(asyncio.create_task(_listen(rt, wake), name="studio-listen"))
        for lane, consumer in (("image", jobs.run_one), ("drive", drive.run_one)):
            tasks.append(asyncio.create_task(_consume(rt, lane, consumer, wake), name=f"studio-{lane}"))
    try:
        yield
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
