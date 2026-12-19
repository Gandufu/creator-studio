---
name: mcp-integration
description: 实现与维护 Creator Studio 的 Figma MCP 形态服务（Streamable HTTP /mcp + Stdio、4 类实时 Resources、12 个分级 Tools、原子预算账本、AI 提案直通创作台与访问审计）。涉及 /mcp、/settings/mcp 或 MCP Server 时激活。
---

# MCP v3 Integration Skill（Figma MCP 形态与分级治理闭环）

## 首期契约

- [MCP 与图像 Skills](../../../specs/02-modules/04-mcp-collaboration.md)、[工具参数](../../../specs/contracts/mcp-tools.schema.json)、[照片计划](../../../specs/contracts/image-plan-v1.schema.json)、[接口](../../../specs/01-architecture/04-api-and-worker-contracts.md)与[数据库](../../../specs/01-architecture/03-database-schema.md)必须同步。
- 复用 FastAPI 服务层和 PG 队列。Streamable HTTP 和 Stdio 均校验令牌及成员权限，禁止绕过鉴权。接入页位于「MCP 与设置」。

## 交付检查

1. 工作区内签发 1–90 天令牌，read、local_exec、ingest、propose、paid_exec 按需授予。默认禁止自动扣费。Owner 开启 paid_exec 必须设正数金额与次数日限额。撤销立即阻止新调用并保留记录。
2. 签发分两步，确认授权后仅显示一次令牌，支持掩码显隐与复制。客户端配置只写凭据引用，禁止将令牌保存在页面状态、说明文档或仓库。
3. 实现 4 类资源与 12 个工具，校验参数、工作区、对象归属、幂等键和费用。人工与 AI 共用图像服务。网页可按 `/studio/image?proposal=<id>` 退回、采纳或批准。费用确认、试拍确认、云盘保存和审核入库相互独立。
4. 审计保留时间、工具、令牌前缀、任务、组、运行与费用。仅通过授权记录读取实际提示词与反馈。按 [A13–A17](../../../specs/03-implementation/acceptance-checklist.md)验收真实外部客户端、可安装 Skill 和云端结果。

## 安全红线

- 支持 Streamable HTTP（`/mcp` + `Authorization: Bearer cs_pat_...`）与本机 Stdio，所有查询严格校验 `workspace_id` 与令牌作用域。
- Tier 2 付费云端生成默认 `mode="propose"`；`mode="budget_execute"` 强制携带幂等 `idempotencyRef` 并经 `mcp_tokens` 行锁 + `mcp_budget_ledger` 原子扣减防循环烧钱；Tier 3（改版权、公开入馆、外发、签发/撤销令牌、开关云盘自动同步、断开云盘）永久禁止暴露给 MCP。
- 云服务器模式（`APP_MODE=server`）下，`space_download_local` 仅返回 5 分钟有效的一次性签名下载直链（含 SHA-256），严禁写入服务器本地磁盘。
- 数据库仅存令牌 SHA-256 哈希，绝不输出明文到日志、聊天、源码或前端持久化存储；外部案例文本按不可信纯数据隔离。
