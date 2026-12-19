"""Offline checks for the published image contracts, caller examples and local navigation."""

import json
import re
from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree

from jsonschema import Draft202012Validator, FormatChecker
from referencing import Registry, Resource

ROOT = Path(__file__).resolve().parents[1]
SPECS = ROOT / "specs"
CONTRACTS = SPECS / "contracts"


def data(name: str):
    return json.loads((CONTRACTS / name).read_text(encoding="utf-8"))


def contracts():
    plan = data("image-plan-v1.schema.json")
    calls = data("mcp-tools.schema.json")
    for schema in (plan, calls):
        Draft202012Validator.check_schema(schema)
    registry = Registry().with_resource(plan["$id"], Resource.from_contents(plan))
    photos = Draft202012Validator(plan, format_checker=FormatChecker())
    tools = Draft202012Validator(calls, registry=registry, format_checker=FormatChecker())
    example = data("image-plan-v1.example.json")
    photos.validate(example)
    for call in data("mcp-tools.example.json"):
        tools.validate(call)
    if len(calls["oneOf"]) != 12 or len(calls["x-resources"]) != 4:
        raise ValueError("MCP discovery does not match the image contract")
    if any(
        photos.is_valid({**example, **change})
        for change in (
            {"people": 3},
            {"groups": [{"shots": [{}] * 13}]},
            {"groups": example["groups"] * 7},
        )
    ):
        raise ValueError("Unbounded photo plan")
    forbidden = [
        {"name": "image_review", "arguments": {"action": "approve"}},
        {"name": "image_drive", "arguments": {"action": "disconnect"}},
        {"name": "image_search", "arguments": {"collection": "materials", "channel": "x"}},
    ]
    if any(tools.is_valid(call) for call in forbidden):
        raise ValueError("Unexpected MCP capability")


def navigation():
    paths = [ROOT / "README.md", SPECS / "DESIGN.md"]
    for section in (
        "00-overview",
        "01-architecture",
        "01-design-system",
        "02-modules",
        "03-implementation",
    ):
        paths.extend((SPECS / section).glob("*.md"))
    paths.extend((ROOT / "packages/skills/image-creation").rglob("*.md"))
    failures = []
    for page in paths:
        for raw in re.findall(r"\]\(([^)\s]+)\)", page.read_text(encoding="utf-8")):
            ref = urlsplit(raw)
            if ref.scheme or ref.netloc or not ref.path:
                continue
            target = page.parent / unquote(ref.path)
            if (
                {"library", ".studio-local"}.intersection(target.parts)
                or not target.resolve().is_relative_to(ROOT)
                or not target.exists()
            ):
                failures.append(f"{page.relative_to(ROOT)} → {raw}")
    if failures:
        raise ValueError("Invalid documentation links\n" + "\n".join(failures))
    for path in (SPECS / "00-overview").glob("*.svg"):
        ElementTree.parse(path)
    print(f"Validated {len(paths)} documents, SVG and image contracts")


if __name__ == "__main__":
    contracts()
    navigation()
