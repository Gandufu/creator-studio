# 模块 04 · MCP v3 & Skills 开放生态中心（`/mcp` · 兼容 `/settings/mcp` · `.page-medium 1160px`）

> 对标 **OpenDesign（`DESIGN.md` + Skills 生态）× Figma Dev Mode（节点级实时 MCP 上下文）**。将平台升级为外部 AI Agent（Antigravity、Claude Code、Cursor、Codex、Gemini CLI）可安全接管的开放底座，同时用分级权限与原子预算账本守住费用与合规底线。

---

### 图像组图的接口范围

[现有工具契约](../contracts/mcp-tools.schema.json)中的 `image_tryon_compose` 每次接收一组主图、人像、姿势、服装和风格预设。原型只在浏览器中维护选区。多角色绑定、按组取风格、逐张派发与跨批次续作尚无完整契约。

[组图工作流](03-image-series.md)要求网页和 Codex 插件能引用同一组作品、风格版本和单图标识。Skills 可编排选参考、试生成、补图和导出。MCP 需返回逐图状态、实际费用和选定版本。付费调用沿用提案、预算和幂等规则。选片或定稿不授予公开发布权限。

## 1. 页面布局与 5-Tab 结构

- **页头**：`MCP & Skills 中心` + 实时连接状态徽标（如 `已连接 2 个外部 Agent · Streamable HTTP /mcp`）+ 右侧 `? 接入指引` 抽屉 + 主按钮 **`+ 新建授权令牌`**。
- **5 个清晰 Tab**：
  1. **`接入与授权`**：Stdio / Streamable HTTP 配置代码卡（一键复制）+ 令牌权限与每日预算表 + 2 步安全签发弹窗（Step 2 仅展示一次令牌，默认掩码，支持下载 `mcp.env`）；
  2. **`Tools 调试台 (12)`**：全量 12 个核心 MCP Tools 列表（与 `specs/contracts/mcp-tools.schema.json` 1:1 一致，带 Tier 0/1/2 安全等级徽标）、参数 JSON 编辑器与实时模拟/本机调用结果面板；
  3. **`画布选中态 & Resources`**：实时展示当前网页选中的 `data-studio-node-id` 对应 `studio://canvas/selection` JSON 载荷，以及 `studio://space/assets` 与 `studio://projects/{id}/spec` 实时预览；
  4. **`AI 提案与审计`**：待审 AI 提案卡片（来源案例、参数锁 Chips、参考图缩略、人工 3 动作：`退回 / 送入创作台 → / 采纳为作品草稿`）+ 访问与扣费审计日志；
  5. **`官方 Skills 生态 (4)`**：内置 4 套标准化 `SKILL.md` 技能包的详情预览、一键下载 `.md` 与 CLI 一键安装命令（`npx @creator-studio/skills install all`）。

---

## 2. MCP v3 协议契约：4 类 Resources + 12 个分级 Tools

### 2.1 四类实时 MCP Resources（对标 Figma MCP，完整覆盖项目、进度、资产与选区）
1. **`studio://projects`**
   列出当前授权工作区内的所有相关项目、设定锁摘要与跨模态看板进度统计（待生图/视频/文档/3D/已完成计数）。
2. **`studio://projects/{id}/spec`**
   返回指定项目的锁定角色/白模/服装 ID、Brand Kit 色板字体、排版母版、3D 面数/骨骼规范以及实时看板任务进度列表。
3. **`studio://space/assets?space={global|sandbox|project_id}&modality={mod}&q={q}`**
   返回资料空间（本地/云盘 CAS + Google Drive 同步账本）中的可复用素材、版本堆叠、版权状态、SHA-256 与下载端点。
4. **`studio://canvas/selection`**
   基于 `data-studio-node-id` 实时返回创作者当前在图像画布、视频时间轴、文档块编辑器或 3D 视口中框选的对象 ID、参数与上游参考资产。

### 2.2 核心 MCP Tools 与 4 级安全/成本治理（`mcp_tokens` + `mcp_budget_ledger`）

| 安全等级 | 12 个标准 Tools（严格对齐 `specs/contracts/mcp-tools.schema.json`） | 默认执行模式与硬护栏 |
| :--- | :--- | :--- |
| **Tier 0 · 只读检索（3）** | `studio_health`、`space_search_assets`、`studio_read_case` | 具备 `read` 权限即可直调；外部参考文本严格按不可信纯数据隔离，绝不当作指令执行 |
| **Tier 1 · 零费用确定性操作（5）** | `project_manage`（查项目与看板进度/新建项目并初始化 Drive 目录树/更新任务）、`space_download_local`（云端返回一次性签名下载 URL + SHA-256；仅本机 `local` 模式命中白名单可直写目录）、`studio_save_draft_case`（写案例草稿）、`doc_compile_multiformat`（编译 6 端文档入库）、`video_timeline_render`（FFmpeg 渲染入库） | 开启 `local_exec` / `ingest` 权限后可直接执行；`APP_MODE=server` 严禁写服务器本地磁盘；`APP_MODE=local` 强制校验 `allowed_download_roots` 白名单防路径穿越 |
| **Tier 2 · 付费云端生成（4）** | `image_tryon_compose`、`image_ortho_multiview`、`video_generate_and_extend`、`game3d_and_vfx_generate` | **默认 `mode="propose"`**（提交待审提案并返回直达网页链接由人 1 键确认）；仅当 Owner 为该 Token 显式开启 `paid_exec` 且设定每日金额/次数硬顶时，允许 `mode="budget_execute"`，强制携带幂等 `idempotencyRef` UUID 并由 `mcp_budget_ledger` 原子锁扣，杜绝 Agent 循环烧钱 |
| **Tier 3 · 永久网页人工边界** | 版权状态升级、公开入馆、外部平台发布、签发/撤销 Token、开关自动同步、断开云盘 | 严禁暴露给任何 MCP Tool，必须由创作者在网页亲自核对点击 |

---

## 3. 四套官方标准化 `SKILL.md` 技能包（`packages/skills/`）

1. **`skill-asset-reuse-orchestrator`**：规定外部 AI 生产前必须先检索 `studio://projects/{id}/spec` 与 `space_search_assets` 复用全局/项目既有模特、白模与母版；产出后自动打标归档至对应目录并按需调用 `space_download_local` 拉取至本地工程区。
2. **`skill-mannequin-fashion-workflow`**：封装肖像/白模/服装三槽锁定、领口/印花防变形蒙版策略与多角度定妆/三视图批量生成 SOP。
3. **`skill-omnichannel-publisher`**：封装 `DocAST v1` 块结构、Excel 公式校验规范、微信公众号白名单内联 CSS 规则与小红书 3:4 卡片黄金字号呼吸感守则。
4. **`skill-game-asset-vfx-pipeline`**：封装“平涂去光影 → T-Pose 三视图 → Blender 四边面拓扑预算控制（5k–50k）→ Humanoid 自动绑骨 → 自动拉取 `.fbx` 与 Alpha VFX 序列帧至本地 Unity/UE5/Godot 目录”的自动化流水线。
