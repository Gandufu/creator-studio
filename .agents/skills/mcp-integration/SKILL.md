---
name: mcp-integration
description: 实现与维护 Creator Studio 的 Figma MCP 形态服务（Streamable HTTP /mcp + Stdio、4 类实时 Resources、12 个分级 Tools、原子预算账本、AI 提案直通创作台与访问审计）。涉及 /mcp、/settings/mcp 或 MCP Server 时激活。
---

# MCP v3 Integration Skill（Figma MCP 形态与分级治理闭环）

## 权威契约

- 延期范围见 `specs/03-implementation/deferred.md`，恢复开发时先补 MCP 专属规格与验收。
- 协议与 Schema 契约：`specs/01-architecture/04-api-and-worker-contracts.md`、`specs/contracts/deferred/mcp-tools.schema.json`
- 恢复时在 `specs/01-architecture/03-database-schema.md` 补充数据库契约（`mcp_tokens`、`mcp_budget_ledger`、`mcp_proposals`、`active_canvas_selections`）
- 现有设置演示见 `prototype/js/views/settings-suite.js`。

## 完整闭环 4 要素（严禁缺项）

1. **授权管理（工作区级 / 单项目最小权限令牌）**：
   - 每个令牌绑定 `workspace_id`、可选单项目 `project_id`（`NULL` 为工作区级，非 `NULL` 锁单项目）、有效天数（1–90 天）、每日预算硬顶（`daily_budget_usd_cents` / `daily_call_limit`，默认 `0` 禁止直接付费执行）以及 5 项标准 `scopes`：
     1. `read`（Tier 0：读取项目与进度、资料空间、案例与画布选区）
     2. `local_exec`（Tier 1：项目管理、文档 6 端编译、FFmpeg 渲染、获取签名下载链接）
     3. `ingest`（Tier 1：写入案例草稿与采集队列）
     4. `propose`（Tier 2 默认：提交待审 AI 提案，由创作者网页确认）
     5. `paid_exec`（Tier 2 可选：在 `mcp_budget_ledger` 原子锁扣与每日硬顶内直跑付费模型）
   - 撤销操作弹出 1 句话确认弹窗，令牌立即失效但保留历史项目与提案。
2. **2 步安全签发弹窗**：
   - Step 1 表单提交 → Step 2 **仅展示一次令牌**：支持掩码显隐、复制令牌、一键复制 Streamable HTTP 配置卡片（供 Muse / Antigravity / Codex / Claude Code / Cursor 1 行接入）与下载 `mcp.env`。
3. **4 Resources + 12 Tools + AI 提案直通闭环（`/mcp` → `/studio/image?proposal=<id>`）**：
   - 4 类 Resources：`studio://projects`、`studio://projects/{project_id}/spec`、`studio://space/assets`、`studio://canvas/selection`；
   - 12 个标准 Tools 严格 1:1 对齐 `specs/contracts/deferred/mcp-tools.schema.json`；
   - AI 提案卡片展示来源案例、参数锁 Chips 与参考图，提供人工 3 动作：`退回` / `送入创作台 →` / `采纳为草稿`。
4. **访问与扣费审计 + `? 接入指引` 抽屉**：
   - 记录时间、工具、项目、Token 前缀、操作与预估/实扣费用；接入说明以结构化代码卡收入右侧 `?` 抽屉，严禁贴长段 README 或免责墙。

## 安全红线

- 支持 Streamable HTTP（`/mcp` + `Authorization: Bearer cs_pat_...`）与本机 Stdio，所有查询严格校验 `workspace_id` 与令牌作用域。
- Tier 2 付费云端生成默认 `mode="propose"`；`mode="budget_execute"` 强制携带幂等 `idempotencyRef` 并经 `mcp_tokens` 行锁 + `mcp_budget_ledger` 原子扣减防循环烧钱；Tier 3（改版权、公开入馆、外发、签发/撤销令牌、开关云盘自动同步、断开云盘）永久禁止暴露给 MCP。
- 云服务器模式（`APP_MODE=server`）下，`space_download_local` 仅返回 5 分钟有效的一次性签名下载直链（含 SHA-256），严禁写入服务器本地磁盘。
- 数据库仅存令牌 SHA-256 哈希，绝不输出明文到日志、聊天、源码或前端持久化存储；外部案例文本按不可信纯数据隔离。
