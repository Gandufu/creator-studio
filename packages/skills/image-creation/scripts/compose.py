"""Build a plan only. This command never uploads media or schedules work."""

import argparse
import json
from uuid import UUID


def number(value: str) -> int:
    n = int(value)
    if n < 1:
        raise argparse.ArgumentTypeError("编号须为正整数")
    return n


def library(n: int) -> dict:
    return {"mode": "library", "number": n}


def compose(args: argparse.Namespace) -> dict:
    plan = {"version": 1, "people": 1, "instruction": args.instruction, "groups": []}
    if args.person:
        plan["portraits"] = {"A": library(args.person)}
    elif args.asset:
        plan["portraits"] = {"A": {"mode": "temporary", "assetId": str(args.asset)}}
    for i in range(args.groups):
        shots = [{} for _ in range(args.shots)]
        if i == 0 and args.pose:
            shots[0]["poses"] = {"A": library(args.pose)}
        group = {"shots": shots}
        if args.outfit:
            group["outfits"] = {"A": library(args.outfit[0 if len(args.outfit) == 1 else i])}
        plan["groups"].append(group)
    return plan


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    identity = parser.add_mutually_exclusive_group()
    identity.add_argument("--person", type=number)
    identity.add_argument("--asset", type=UUID)
    parser.add_argument("--outfit", nargs="+", type=number)
    parser.add_argument("--pose", type=number)
    parser.add_argument("--groups", type=int, choices=range(1, 7), default=1)
    parser.add_argument("--shots", type=int, choices=range(1, 13), default=1)
    parser.add_argument("--instruction", default="")
    args = parser.parse_args()
    if args.outfit and len(args.outfit) not in (1, args.groups):
        parser.error("穿搭须指定一套或每组各一套")
    print(json.dumps(compose(args), ensure_ascii=False))


if __name__ == "__main__":
    main()
