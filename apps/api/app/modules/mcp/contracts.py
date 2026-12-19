"""Render the checked-in call contract as standalone MCP input schemas."""

import json
from typing import Any

from jsonschema import Draft202012Validator, FormatChecker
from mcp import types

from app.core.config import CONTRACTS
from app.core.errors import AppError

_PLAN = json.loads((CONTRACTS / "image-plan-v1.schema.json").read_text())
_SPEC = json.loads((CONTRACTS / "mcp-tools.schema.json").read_text())
RESOURCES: tuple[str, ...] = tuple(_SPEC["x-resources"])

_DESCRIPTIONS = {
    "image_capabilities": "查询可用模型、费用上限、参考图容量、云盘和本令牌权限。",
    "image_search": "检索素材、成品、组记录、版本和评论。metrics 返回按首轮模型及提示词版本筛选的通过率、重试与费用。",
    "image_asset_import": "申请上传地址，或用上传 / Picker 回执导入。临时人像需绑定本次任务。",
    "image_material_save": "新建、修订或归档人像、动作、穿搭或模板。用户明确建卡时用 promote 转存临时人像。",
    "image_plan": "新建草稿或解析照片及素材计划，返回逐张提示词、图序、执行差异与费用上限。",
    "image_generate": "按已解析的计划生成。默认仅提案，试拍只接受一个坐标，客户端生图选 harness，Studio 免费执行选 free。",
    "image_run": "查询执行进度、预览、费用和错误，或停止剩余工作。",
    "image_proposal": "查询或撤回本令牌的付费提案。批准由网页操作者完成。",
    "image_review": "查看一组的输入、输出、版本，追加反馈或回传成图。",
    "image_gallery": "按单张、风格、构图或整组复用，导入外部图片或保存模板。",
    "image_drive": "查看原件同步进度，重试已获授权的云盘传输。",
    "space_download_local": "生成授权单图或整组下载凭证。禁止传入服务器路径。",
}


def inline(value: Any, root: dict[str, Any]) -> Any:
    if isinstance(value, list):
        return [inline(i, root) for i in value]
    if not isinstance(value, dict):
        return value
    if "$ref" in value:
        ref = value["$ref"]
        if ref == _PLAN["$id"]:
            return inline(_PLAN, _PLAN)
        if not ref.startswith("#/$defs/"):
            raise ValueError("Unregistered schema reference")
        return inline(root["$defs"][ref.split("/")[-1]], root)
    return {k: inline(v, root) for k, v in value.items() if k not in {"$defs", "$id", "$schema"}}


def tool_spec(branch: dict[str, Any]) -> types.Tool:
    p = branch["properties"]
    name = p["name"]["const"]
    schema = inline(p["arguments"], _SPEC)
    if "oneOf" in schema:
        schema["type"] = "object"
    Draft202012Validator.check_schema(schema)
    return types.Tool(name=name, inputSchema=schema, description=_DESCRIPTIONS[name])


TOOLS = [tool_spec(branch) for branch in _SPEC["oneOf"]]
VALIDATORS = {t.name: Draft202012Validator(t.inputSchema, format_checker=FormatChecker()) for t in TOOLS}


def validate(tool: str, args: dict[str, Any]) -> None:
    validator = VALIDATORS.get(tool)
    if not validator:
        raise AppError("UNKNOWN_TOOL", "工具不存在", 404)
    error = next(validator.iter_errors(args), None)
    if error:
        raise AppError("INVALID_INPUT", "请核对工具参数", 422, path=list(error.absolute_path))
    if len(args.get("idempotencyRef", "")) > 160:
        raise AppError("INVALID_INPUT", "请求键过长", 422)


def required_scope(tool: str, args: dict[str, Any]) -> str:
    if tool in {"image_capabilities", "image_search"} or args.get("action") in {"get", "status"}:
        return "read"
    if tool in {"image_asset_import", "image_material_save"} or args.get("action") in {
        "import",
        "template",
        "upload",
    }:
        return "ingest"
    if tool == "image_generate":
        return {
            "propose": "propose",
            "budget_execute": "paid_exec",
            "free": "local_exec",
            "harness": "local_exec",
        }[args.get("mode", "propose")]
    if tool == "image_proposal":
        return "propose"
    return "local_exec"
