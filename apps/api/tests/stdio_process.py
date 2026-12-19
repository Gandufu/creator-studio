"""Launch the real transport in the disposable test schema."""

import asyncio
import os

from app.core.config import settings
from app.core.logging import configure
from app.core.runtime import Runtime
from app.modules.mcp.protocol import stdio


async def main() -> None:
    configure()
    rt = Runtime(settings(), schema=os.environ["TEST_SCHEMA"])
    try:
        await stdio(rt)
    finally:
        await rt.db.close()


if __name__ == "__main__":
    asyncio.run(main())
