# /// script
# requires-python = ">=3.12"
# dependencies = ["mcp==1.30.0", "httpx>=0.28,<1"]
# ///
"""Retrieve ordered inputs or return one result to an existing Studio run."""

import argparse
import asyncio
import json
import logging
from pathlib import Path
from uuid import UUID

from studio_client import checked_path, connect


async def run(args):
    async with connect() as api:
        if args.action == "pull":
            return await api.pull(str(args.run), args.group, args.shot, args.folder)
        return await api.deliver(
            str(args.version),
            checked_path(args.prompt).read_bytes().decode("utf-8"),
            args.image,
            args.engine,
        )


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    pull = commands.add_parser("pull")
    pull.add_argument("--run", type=UUID, required=True)
    pull.add_argument("--group", type=int, required=True)
    pull.add_argument("--shot", type=int, required=True)
    pull.add_argument("--folder", type=Path, required=True)
    deliver = commands.add_parser("deliver")
    deliver.add_argument("--version", type=UUID, required=True)
    deliver.add_argument("--prompt", type=Path, required=True)
    deliver.add_argument("--engine", required=True)
    deliver.add_argument("image", type=Path)
    logging.disable(logging.CRITICAL)
    args = cli.parse_args()
    try:
        output = asyncio.run(run(args))
    except Exception as error:
        while isinstance(error, BaseExceptionGroup):
            error = error.exceptions[0]
        code = (
            str(error)
            if isinstance(error, ValueError) and str(error).isupper() and len(str(error)) < 60
            else type(error).__name__
        )
        raise SystemExit(f"Studio 操作失败（{code}）") from None
    print(json.dumps(output, ensure_ascii=False))


if __name__ == "__main__":
    main()
