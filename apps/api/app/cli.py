"""Run with python -m app.cli from apps/api."""

import argparse
import asyncio
import getpass
from collections.abc import Sequence

import uvicorn

from app.core.config import settings
from app.core.errors import AppError
from app.core.logging import configure
from app.core.runtime import Runtime
from app.main import create_app
from app.modules.auth import service as auth
from app.modules.mcp.protocol import stdio
from app.workers.runner import workers


async def command(rt: Runtime, args: argparse.Namespace) -> None:
    try:
        await rt.db.check()
        if args.action == "mcp-stdio":
            await stdio(rt)
        elif args.action == "worker":
            if rt.config.local:
                rt.local_user = await auth.load_local(rt)
            async with workers(rt):
                await asyncio.Event().wait()
        elif args.action == "init-owner":
            if rt.config.local:
                raise ValueError("仅服务器模式需要初始化账号")
            password = getpass.getpass("初始密码 ")
            if getpass.getpass("再次输入 ") != password:
                raise ValueError("两次输入不一致")
            async with rt.db.transaction() as db:
                await auth.create_owner(db, args.email, args.workspace, password)
    finally:
        await rt.providers.close()
        await rt.db.close()


def main(argv: Sequence[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="creator-studio")
    sub = parser.add_subparsers(dest="action", required=True)
    sub.add_parser("serve")
    sub.add_parser("worker")
    sub.add_parser("mcp-stdio")
    owner = sub.add_parser("init-owner")
    owner.add_argument("--email", required=True)
    owner.add_argument("--workspace", required=True)
    args = parser.parse_args(argv)
    configure()
    config = settings()
    if args.action == "serve" and config.app_role == "worker":
        args.action = "worker"
    if args.action == "serve":
        uvicorn.run(
            create_app(config), host=config.host, port=config.port, access_log=False, proxy_headers=False
        )
        return
    try:
        asyncio.run(command(Runtime(config), args))
    except AppError as exc:
        raise SystemExit(exc.message) from None


if __name__ == "__main__":
    main()
