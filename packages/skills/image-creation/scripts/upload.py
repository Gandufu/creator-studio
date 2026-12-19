# /// script
# requires-python = ">=3.12"
# dependencies = ["mcp==1.30.0", "httpx>=0.28,<1"]
# ///
"""Import one authorized image into Studio. The signed PUT URL stays in this process."""

import argparse
import asyncio
import json
import logging
from pathlib import Path
from uuid import UUID

import httpx
from studio_client import connect


async def upload(options: argparse.Namespace) -> dict:
    tags = {
        k: v
        for k, v in {
            "sourceUrl": options.source_url,
            "attribution": options.attribution,
            "kind": options.kind,
        }.items()
        if v
    }
    use = {"purpose": options.purpose}
    if options.task:
        use.update(taskId=str(options.task), taskOnly=options.task_only)
    if options.version:
        use.update(returnVersionId=str(options.version))
    async with connect() as api:
        return await api.upload(options.photo, use, tags)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "--purpose",
        required=True,
        choices=["temporary", "reference", "material", "external", "return"],
    )
    p.add_argument("--kind", choices=["person", "pose", "wear", "template"])
    p.add_argument("--task", type=UUID)
    p.add_argument("--version", type=UUID)
    p.add_argument("--task-only", action="store_true")
    p.add_argument("--source-url")
    p.add_argument("--attribution")
    p.add_argument("photo", type=Path)
    args = p.parse_args()
    if (args.purpose == "temporary") != bool(args.task) or args.task_only and not args.task:
        p.error("临时人像必须指定任务，其他用途不传任务")
    logging.disable(logging.CRITICAL)
    try:
        result = asyncio.run(upload(args))
    except (
        ExceptionGroup,
        httpx.HTTPError,
        OSError,
        KeyError,
        TypeError,
        ValueError,
        RuntimeError,
    ) as error:
        cause: BaseException = error
        while isinstance(cause, BaseExceptionGroup):
            cause = cause.exceptions[0]
        label = type(cause).__name__
        if isinstance(cause, httpx.HTTPStatusError):
            label += f" {cause.response.status_code}"
        raise SystemExit(f"上传未完成，请核对本机文件、服务地址和访问令牌（{label}）") from None
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
