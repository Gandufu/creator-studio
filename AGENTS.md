# Creator Studio — AGENTS.md（v5.0 平行双模架构工程总宪章）

> 本文档对所有参与本项目的 AI 编程助手（Antigravity / GPT / Codex / Claude）与工程师具有最高约束力。**任何代码开发前，必须先阅读本文件、[specs/01-architecture/01-system-architecture.md](specs/01-architecture/01-system-architecture.md)、[specs/01-architecture/02-monorepo-and-coding-standards.md](specs/01-architecture/02-monorepo-and-coding-standards.md)、[specs/03-implementation/gpt-execution-guide.md](specs/03-implementation/gpt-execution-guide.md)、[specs/DESIGN.md](specs/DESIGN.md) 与下方全部 `.agents/rules/`，并以 `prototype/` 为高保真交互基准。**

---

## 1. 仓库结构与唯一事实源

| 目录 | 定位 | 读写权限 |
| :--- | :--- | :--- |
| `specs/01-architecture/` | **工程技术架构、Monorepo 目录规范、29 张 PG17 表 DDL 与 API/SSE/环境变量契约** | 代码架构唯一依据，禁止私自更改主栈或目录结构 |
| `specs/contracts/` | **机器可读 JSON Schemas（Design Tokens / ProjectSpec / DocAST / TimelineV2 / MCP v3 / CatalogManifest）** | 前后端与 MCP 契约事实源 |
| `specs/03-implementation/` | **6 阶段路线图、GPT/Codex 逐任务卡执行手册与交付验收门禁** | 开发严格按 Phase 0 → Phase 5 顺序执行 |
| `specs/DESIGN.md` | **视觉 Token、容器网格与 `data-studio-node-id` 节点规范** | 前端组件与原型开发必须严格遵守 |
| `prototype/` | **全功能联动高保真可交互原型（零构建直开验证）** | 与 `specs/` 严格同步，供视觉、交互与跨场景联动验收 |
| `.agents/rules/` | **6 条强制工程、设计、文案与安全红线** | 全程强制遵守，不得绕过 |
| `.agents/skills/` | **7 套按领域装配的专业开发与验收技能** | 处理对应领域任务前必须先阅读其 `SKILL.md` |
| `library/` | **用户真实项目、素材与密码数据（本地忽略，不入库）** | **严禁任何脚本或 AI 直接读取、修改、复制或删除** |
| `.studio-local/` | **本机运行时状态与本地库（本地忽略，不入库）** | **严禁任何脚本或 AI 直接读取、修改、复制或删除** |

---

## 2. 强制规则与领域技能索引（GPT / Codex 动手前按场景必读）

### 强制规则（`.agents/rules/` · 6 条，全程生效）
| 规则文件 | 强制约束范围 |
| :--- | :--- |
| [01-spec-driven.md](.agents/rules/01-spec-driven.md) | Spec 先行、四层闭环校验、拒绝功能堆砌 |
| [02-design-system.md](.agents/rules/02-design-system.md) | 0 `<details>`、定宽按钮、四级容器（`1600/1160/840/100%`）、零占位浮动批量条、`1+2+···` 弹窗 |
| [03-security-boundaries.md](.agents/rules/03-security-boundaries.md) | 本地数据隔离、Tier 0–3 权限与永久人工边界、AES-256-GCM 加密、`APP_MODE=server` 强制鉴权 |
| [04-delivery-qa.md](.agents/rules/04-delivery-qa.md) | 多视口双主题实拍、静态红线扫描、全链路闭环实测与 0 Console Error |
| [05-frontend-backend-standards.md](.agents/rules/05-frontend-backend-standards.md) | React 19 TS + Python 3.12 FastAPI + PG17 锁定栈、流式 IO、子进程零注入、`make gen-types` 契约同步 |
| [06-anti-gpt-copy.md](.agents/rules/06-anti-gpt-copy.md) | **反 GPT「说明书 / 免责体 / AI 废话」UI 文案 12 条硬红线、正反例对照与静态拦截黑名单** |

### 领域技能（`.agents/skills/` · 7 套，按任务按需加载）
| 技能目录 | 触发时机 |
| :--- | :--- |
| [backend-fastapi-pg](.agents/skills/backend-fastapi-pg/SKILL.md) | 修改 `apps/api/`、数据库模型、流式存储、PG 队列、文档编译或 FFmpeg 时 |
| [frontend-react-studio](.agents/skills/frontend-react-studio/SKILL.md) | 修改 `apps/web/`、OpenAPI 客户端、SSE、双模壳或四大创作台画布时 |
| [design-system-ui](.agents/skills/design-system-ui/SKILL.md) | 构建或调整任何页面布局、组件原语、列表、弹窗、表单与双主题样式时 |
| [mcp-integration](.agents/skills/mcp-integration/SKILL.md) | 实现 `/mcp`、4 Resources、12 Tools、预算账本、提案或 `/mcp` 前端页时 |
| [google-drive-delivery](.agents/skills/google-drive-delivery/SKILL.md) | 实现 Google OAuth、标准目录树、8MiB 分片同步、Picker 或 `/admin/drive` 时 |
| [spec-architect](.agents/skills/spec-architect/SKILL.md) | 调整产品信息架构、新增需求或检查模块闭环时 |
| [visual-qa-gate](.agents/skills/visual-qa-gate/SKILL.md) | 任何 UI 改动或 Milestone 交付前执行视觉、反模式与反 GPT 文案验收时 |

---

## 3. 核心产品范式与锁定 B/S 工程技术栈

1. **平行双模（自由创作 + 项目归档并存）**：
   - 彻底取消“必须先建项目才能进工具”的强绑定。
   - **模式 A（自由草稿模式 · Quick Sandbox）**：随时单开四大自由创作场景（图像合成 / 视频生成与剪辑 / 文档与排版 / 游戏 3D 与特效），产物默认归入系统草稿空间 `01_Quick_Drafts`，满意后一键下载本地或转正移入正式项目。
   - **模式 B（项目驱动模式 · Project Mode）**：顶栏上下文切换器选定具体项目（或从项目管理看板任务直达），所有产物默认存入该项目目录及对应的 Google Drive 项目子树，右侧资料空间抽屉自动加载该项目的锁定角色、Brand Kit、白模与母稿资产。
2. **本机/云盘流式 CAS 权威存储 + Google Drive 标准目录树镜像 + 双通道本地下载**：
   - 写路径始终先原子写入流式 CAS（`BlobStorage`，支持最大 `4 GiB` 与 `.glb/.fbx/.mp4/.docx/.zip`）与 PostgreSQL 事务，保证 10ms 跨场景复用；
   - 后台采用 `drive.file` 最小权限 + 8 MiB 流式分片 Resumable Upload + Google Picker 导入外部文件，自动维护 `/CreatorStudio_Workspace/{00_Global_Assets, 01_Quick_Drafts, Projects/<slug>/{Images,Videos,Docs_Publish,Game_3D_VFX}}` 及 `.project_manifest.json` 与 SHA-256 校验；
   - 资料空间内置多模态在线查看器（图/视频/6 端文档/Three.js 3D/VFX 透明序列帧）与双通道本地直下（单文件多格式 / 多选与整项目流式 `.zip`）。
3. **锁定 B/S 工程技术栈与 Figma MCP 形态**：
   - **前端（`apps/web`）**：`TypeScript + React 19 + Vite 6`（经 FastAPI `/openapi.json` 自动生成强类型客户端）；
   - **后端（`apps/api`）**：`Python 3.12 + FastAPI + SQLAlchemy 2 + Alembic + 官方 MCP Python SDK + PostgreSQL 17`，整个服务端收敛为单一语言 Python，原生覆盖 REST API、Streamable HTTP `/mcp`、6 端文档确定性编译、`FFmpeg` 剪辑与可选 `--extra gpu` 重算力节点；
   - **运行模式**：同一套代码支持 `APP_MODE=local`（本机单人）与 `APP_MODE=server`（云服务器团队部署，如给 Muse 使用，强制登录鉴权与 `workspace_id` 隔离，禁用服务器本地磁盘写入）；所有架构变更须同步至 [specs/01-architecture/01-system-architecture.md](specs/01-architecture/01-system-architecture.md)。

---

## 4. 设计、UI 与反 GPT「说明书 / 免责体」铁律

完整规范见 [specs/DESIGN.md](specs/DESIGN.md)、[02-design-system.md](.agents/rules/02-design-system.md) 与 [06-anti-gpt-copy.md](.agents/rules/06-anti-gpt-copy.md)，不可违背的红线：

1. **统一平行导航（零折叠树）**：
   - **管理与资产**：`项目管理` · `资料空间`（合并原素材库与参考图库分面） · `灵感与提示词`
   - **四大自由创作台**：`图像合成` · `视频生成与剪辑` · `文档与排版` · `游戏 3D 与特效`
   - **底部固定**：`MCP & Skills 中心` · `公开灵感馆 ↗` · `系统设置 ⚙`（独立后台治理子壳）
2. **顶栏全局上下文总线（`56px`）**：
   - 左：`侧栏折叠 + 上下文切换器 [⚡ 自由草稿箱 ⇄ 📁 具体项目] + Google Drive 同步树胶囊`
   - 右：`全局搜索 ⌘K + 异步任务气泡 + [🔌 MCP 状态] + [📦 资料空间抽屉] + 深浅主题切换`
3. **四级宽屏容器 + 专业画布主角（适配 1440 / 1920 / 2560 真实 Chrome 大屏）**：
   - `.page-wide`：**`100%` 全宽流式（`max-width: none; margin: 0` + `auto-fill` 自适应网格）**（项目管理、资料空间含 238px 左侧特征树、灵感与提示词），严禁 2K/4K 屏居中漂浮产生左侧黑洞留白
   - `.page-medium`：`max-width: 1160px; margin: 0`（贴左对齐：MCP & Skills 中心、Google 云盘交付队列、全局配置）
   - `.page-narrow`：`max-width: 840px; margin: 0`（贴左对齐：账号、模型与引擎连接、数据核验、旧库迁移）
   - `.page-canvas`：`100%`（四大全视口创作台——画布绝对主角，AI 副驾驶与资料空间抽屉按需展开，禁止强制左侧钉死静态聊天条）
4. **反模式与反 GPT「说明书 / 免责体」文案清零**（黑名单与正反例见 [06-anti-gpt-copy.md](.agents/rules/06-anti-gpt-copy.md)）：
   - 全站 **0 原生 `<details>` / `<summary>`**；
   - 表单/卡片按钮必须内容定宽（`width: fit-content; justify-self: start`），严禁通栏拉伸；
   - 列表统一 4 段式结构，**未勾选时批量条 0 占位**（禁写“请先勾选”教学句），勾选后底部居中浮现；
   - 弹窗底部严格遵守 `1 主按钮 + 最多 2 次按钮 + ··· 更多菜单`；
   - **严禁 GPT 说明书与免责墙**：禁止正文解释代码实现（如“以只读方式核对哈希并跳过重复”）、禁止页面常驻免责横幅/温馨提示墙、禁止“欢迎使用 / 您可以在这里 / 本模块用于”废话副标题、禁止把环境变量 README 贴成页面（统一收入 `?` 抽屉）；按钮中文 ≤ 5 字，高风险边界仅在点击触发后的确认弹窗用 1 句话写清，并通过 `scripts/check-design-gates.mjs` 自动扫描拦截。
5. **可寻址画布节点（`data-studio-node-id`）**：
   - 四大创作台所有核心画布对象、时间轴片段、文档块与 3D 网格均绑定标准 `data-studio-node-id`，选中态实时同步至 MCP Resource `studio://canvas/selection`。

---

## 5. 安全、成本与人工确认红线（分级治理）

完整守则见 [03-security-boundaries.md](.agents/rules/03-security-boundaries.md) 与 [specs/02-modules/04-mcp-collaboration.md](specs/02-modules/04-mcp-collaboration.md)：

- **Tier 0（只读检索）与 Tier 1（零费用确定性本地工具）**：文档 6 端编译、服务端 FFmpeg 渲染、项目与看板进度管理在令牌授权后可直接执行；`space_download_local` 在 `APP_MODE=server` 云端模式仅返回一次性签名下载 URL + SHA-256，仅 `APP_MODE=local` 命中白名单时允许直写本机目录；
- **Tier 2（产生外部付费云端模型费用）**：默认走 **待审提案（`mode="propose"`）** 由创作者网页 1 键确认；仅当 Owner 为特定 Token 显式开启 `paid_exec` 且设置每日金额/次数硬顶后，方可在 `mcp_budget_ledger` 原子扣减下执行；
- **Tier 3（永久网页人工确认边界，严禁 MCP 直写）**：
  1. 素材版权/使用范围升级（`待核对` → `自有` / `已获许可`）；
  2. 案例或作品对外公开入馆（`draft` → `published`）；
  3. 外部自媒体平台发布；
  4. 签发/撤销 MCP 令牌、开启云盘自动同步或断开云盘连接。
- **凭据隔离与云端加密**：模型 API Key 与 Google OAuth 密钥统一经 `AES-256-GCM` 加密落库，MCP 令牌仅存 SHA-256 哈希；严禁把密钥、令牌、Cookie 或密码写入聊天、源码、文档、日志或提示词；测试一律使用 `ENABLE_MOCK_PROVIDERS=true` 与临时隔离目录，绝不触碰 `library/` 与 `.studio-local/`。

---

## 6. 交付前必过门禁

任何 UI 或业务改动交付前必须通过 [04-delivery-qa.md](.agents/rules/04-delivery-qa.md) 与 [specs/03-implementation/acceptance-checklist.md](specs/03-implementation/acceptance-checklist.md)：
1. `make check && make test` 全绿（静态扫描 `0 <details>`、`0 GPT 说明书/免责体黑名单命中`、无拉伸按钮、无双份上下文下拉框、控制台 `0 Error`）；
2. 跨模块端到端联动实测（4 大场景存入资料空间 → 资料空间立即可见/在线多模态查看/多格式下载/推入场景复用 + MCP 选中态联动 + Google Drive 目录树联动）；
3. **真实 Google Chrome 大屏多视口双主题视觉巡检**：`2560×1440`（2K 宽屏）+ `1920×1080`（FHD）+ `1440×900` + `390×844` 移动，Dark + Light 双主题实拍核验（禁止仅凭窄分屏内置浏览器验收）。
