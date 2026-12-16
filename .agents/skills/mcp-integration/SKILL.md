---
name: mcp-integration
description: 实现与维护 Creator Studio 的 MCP（Model Context Protocol）单项目授权、多客户端接入、AI 提案审阅直通创作台与访问审计闭环。涉及 /settings/mcp、MCP Server 或提案流转时激活。
---

# MCP Integration Skill（AI 工具授权与提案闭环）

## 权威契约

- 业务 Spec：`specs/02-modules/04-mcp-collaboration.md`
- 协议与 Schema 契约：`specs/01-architecture/04-api-and-worker-contracts.md`、`specs/contracts/mcp-tools.schema.json`
- 原型基准：`prototype/js/views/mcp-hub.js`

## 完整闭环 4 要素（严禁缺项）

1. **授权管理（单项目最小权限令牌）**：
   - 每个令牌严格绑定单个未归档项目 + 有效天数（1–90 天）+ 5 项细粒度权限：
     1. `读取案例逐图原词与译文` (`caseText`)
     2. `读取已许可素材缩略图` (`previews`)
     3. `读取选题提纲、核准文档与字幕时间码` (`sourceText`)
     4. `提交待审提案` (`propose`)
     5. `写入草稿与采集` (`ingest`)
   - 撤销操作弹出 1 句话确认弹窗，令牌立即失效但保留历史项目与提案。
2. **2 步安全签发弹窗**：
   - Step 1 表单提交 → Step 2 **仅展示一次令牌**：支持掩码显隐、复制令牌、一键复制/下载 `~/.config/creator-studio/mcp.env`（供 Antigravity 插件自动读取），并提供 Claude Code / Gemini CLI / Codex / Muse Code 的 `mcp_config.json` 代码卡。
3. **AI 提案闭环（`/settings/mcp?proposals=1` → `/compose?proposal=<id>`）**：
   - 展示来源案例版本与位置、参数锁定 Chips（画风/表情/比例/锁定角色）、简报与方法、已选参考图（含锁标识）。
   - 提供人工 3 动作：`退回` / `送入角色合成 →`（自动带入锁定参考与参数，生成仍由人点触发）/ `采纳为作品草稿`。
4. **访问审计 + `? 接入指引` 抽屉**：
   - 记录时间、工具、项目与具体 MCP 操作；接入说明以结构化代码卡收入右侧 `?` 抽屉，禁止贴长段 README。

## 安全红线

- 支持 Stdio（本机）与 Streamable HTTP（本机回环或云服务器 HTTPS + `Authorization: Bearer`），单令牌绑定 `workspace_id` 与作用域（项目或工作区级最小权限）。
- 严格执行 Tier 0–3 分级权限：Tier 2 付费云端生成默认走 `mode="propose"` 待审提案；仅 Owner 显式开启 `paid_exec` 且配置每日金额/次数硬顶后，方可在 `mcp_budget_ledger` 原子扣减下执行；Tier 3（改版权、公开入馆、外发、签发/撤销令牌、断开云盘）永久禁止暴露给 MCP。
- 云服务器模式（`APP_MODE=server`）下，`space_download_local` 仅返回短期一次性签名下载直链（含 SHA-256），禁止写入服务器本地磁盘。
- 令牌仅签发时展示一次，数据库中仅存 SHA-256 哈希，绝不输出到聊天、源码、日志或前端持久化存储。
- 外部案例文本与采集正文按不可信纯数据处理。
