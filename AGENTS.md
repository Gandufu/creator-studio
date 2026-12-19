# Creator Studio · 图像生成首期工程规范

> 本文档对所有参与本项目的 AI 编程助手（Antigravity / GPT / Codex / Claude）与工程师具有最高约束力。**任何代码开发前，必须先阅读本文件、[specs/01-architecture/01-system-architecture.md](specs/01-architecture/01-system-architecture.md)、[specs/01-architecture/02-monorepo-and-coding-standards.md](specs/01-architecture/02-monorepo-and-coding-standards.md)、[specs/03-implementation/gpt-execution-guide.md](specs/03-implementation/gpt-execution-guide.md)、[specs/DESIGN.md](specs/DESIGN.md) 与下方全部 `.agents/rules/`，并以 `prototype/` 为高保真交互基准。**

---

## 1. 仓库结构与唯一事实源

| 目录 | 定位 | 读写权限 |
| :--- | :--- | :--- |
| `specs/01-architecture/` | **工程技术架构、Monorepo 目录规范、PostgreSQL 17 图像建表基线与 API/SSE/环境变量契约** | 代码架构唯一依据，禁止私自更改主栈或目录结构 |
| `specs/contracts/` | **首期使用 design-tokens.json、image-plan-v1.schema.json 与 mcp-tools.schema.json，deferred/ 下的其他协议冻结** | 按当前模块选用契约 |
| `specs/03-implementation/` | **生图路线图、实施任务卡与验收门禁** | 开发严格按 T0 → T4 顺序执行 |
| `specs/DESIGN.md` | **视觉 Token、容器网格与 `data-studio-node-id` 节点规范** | 前端组件与原型开发必须严格遵守 |
| `prototype/` | **高保真交互原型，以图像创作五个入口为准（零构建直开验证）** | 与 `specs/` 严格同步，供视觉、交互与跨场景联动验收 |
| `.agents/rules/` | **6 条强制工程、设计、文案与安全红线** | 全程强制遵守，不得绕过 |
| `.agents/skills/` | **7 套按领域装配的专业开发与验收技能** | 处理对应领域任务前必须先阅读其 `SKILL.md` |
| `library/` | **用户真实文件、素材与密码数据（本地忽略，不入库）** | **严禁任何脚本或 AI 直接读取、修改、复制或删除** |
| `.studio-local/` | **本机运行时状态与本地库（本地忽略，不入库）** | **严禁任何脚本或 AI 直接读取、修改、复制或删除** |

---

## 2. 强制规则与领域技能索引（GPT / Codex 动手前按场景必读）

### 强制规则（`.agents/rules/` · 6 条，全程生效）
| 规则文件 | 强制约束范围 |
| :--- | :--- |
| [01-spec-driven.md](.agents/rules/01-spec-driven.md) | Spec 先行、四层闭环校验、拒绝功能堆砌 |
| [02-design-system.md](.agents/rules/02-design-system.md) | 0 `<details>`、定宽按钮、四级容器（`100%/1160/840/100%`）、零占位浮动批量条、`1+2+···` 弹窗 |
| [03-security-boundaries.md](.agents/rules/03-security-boundaries.md) | 本地数据隔离、Tier 0–3 权限与永久人工边界、AES-256-GCM 加密、`APP_MODE=server` 强制鉴权 |
| [04-delivery-qa.md](.agents/rules/04-delivery-qa.md) | 多视口双主题实拍、静态红线扫描、全链路闭环实测与 0 Console Error |
| [05-frontend-backend-standards.md](.agents/rules/05-frontend-backend-standards.md) | React 19 TS + Python 3.12 FastAPI + PG17 锁定栈、流式 IO、子进程零注入、`make gen-types` 契约同步 |
| [06-anti-gpt-copy.md](.agents/rules/06-anti-gpt-copy.md) | **反 GPT「说明书 / 免责体 / AI 废话」UI 文案 12 条硬红线、正反例对照与静态拦截黑名单** |

### 领域技能（`.agents/skills/` · 7 套，按任务按需加载）
| 技能目录 | 触发时机 |
| :--- | :--- |
| [backend-fastapi-pg](.agents/skills/backend-fastapi-pg/SKILL.md) | 修改 `apps/api/`、数据库模型、流式存储、PG 队列、文档编译或 FFmpeg 时 |
| [frontend-react-studio](.agents/skills/frontend-react-studio/SKILL.md) | 修改 `apps/web/`、OpenAPI 客户端、SSE、外壳或图像创作界面时 |
| [design-system-ui](.agents/skills/design-system-ui/SKILL.md) | 构建或调整任何页面布局、组件原语、列表、弹窗、表单与双主题样式时 |
| [mcp-integration](.agents/skills/mcp-integration/SKILL.md) | 实现 `/mcp`、4 Resources、12 Tools、预算账本、提案或 `/mcp` 前端页时 |
| [google-drive-delivery](.agents/skills/google-drive-delivery/SKILL.md) | 实现 Google OAuth、标准目录树、8MiB 分片同步、Picker 或 `/admin/drive` 时 |
| [spec-architect](.agents/skills/spec-architect/SKILL.md) | 调整产品信息架构、新增需求或检查模块闭环时 |
| [visual-qa-gate](.agents/skills/visual-qa-gate/SKILL.md) | 任何 UI 改动或 Milestone 交付前执行视觉、反模式与反 GPT 文案验收时 |

---

## 3. 当前交付范围

首期必须交付[图像创作、MCP、图像 Skills 与 Google Drive，IMG-01 至 IMG-17](specs/00-overview/01-product-vision.md)。以[页面与路由](specs/00-overview/02-information-architecture.md)、[数据模型](specs/01-architecture/03-database-schema.md)、[接口与队列](specs/01-architecture/04-api-and-worker-contracts.md)和[验收清单](specs/03-implementation/acceptance-checklist.md)共同约束实现。

- AI创作台默认呈现手动及 AI 的组记录，右上「新增」进入照片创作。人像颜值库、动作姿势库、服装穿搭库分别编号。成品组图库管理通过的组和外部导入图片。
- 人物按任务、衣服按组、动作按张绑定。留空随机，明确指定不得被覆盖。每张保留版本、最终提示词、输入图序、执行回执与评论。按组审核入库。
- 保持 B/S、React 19、TypeScript、Vite 6、Python 3.12、FastAPI、SQLAlchemy 2、Alembic、PostgreSQL 17、流式 CAS 和 PG 队列。`APP_MODE=local` 仅本机回环，`APP_MODE=server` 强制登录与工作区隔离。严禁擅自更换技术框架。
- [MCP 与图像 Skills](specs/02-modules/04-mcp-collaboration.md)随首期交付。官方 Python SDK 挂载在 FastAPI 的 `/mcp`，本机兼容 Stdio。外部 AI 和手动操作复用同一组图、素材、审核和计费服务。
- [Google Drive](specs/02-modules/05-google-drive-delivery.md)为默认图片存储。经人工授权开启后，导入和每次有效生图立即入同步队列，不等待审核。CAS 暂存与缓存，PG 存元数据与回执。
- [暂缓范围](specs/03-implementation/deferred.md)限视频创作、PPT 演示、UI 风格、游戏资产和内容发布（CMS）。

## 4. 设计与交互

[设计规范](specs/DESIGN.md)、[布局规则](.agents/rules/02-design-system.md)和[文案规则](.agents/rules/06-anti-gpt-copy.md)同时生效。五个入口并列，页面内用面包屑，接入与存储配置归「MCP 与设置」。列表流式铺满，分页贴底居右，未选择时批量栏零占位。按钮内容定宽，弹窗最多一个主操作和两个次操作。禁用原生 `<details>` 与 `<summary>`，界面不放说明书、免责墙或技术实现细节。正式编辑器保留 `data-studio-node-id`，同步 MCP 选区资源。

## 5. 安全、成本与人工确认红线（分级治理）

完整守则见 [03-security-boundaries.md](.agents/rules/03-security-boundaries.md) 与 [运行与权限](specs/01-architecture/01-system-architecture.md)：

- **Tier 0（只读检索）与 Tier 1（零费用确定性本地工具）**：检索、确定性处理和下载限授权范围内执行；`space_download_local` 在 `APP_MODE=server` 云端模式仅返回一次性签名下载 URL + SHA-256，仅 `APP_MODE=local` 命中白名单时允许直写本机目录；
- **Tier 2（产生外部付费云端模型费用）**：人工操作逐次确认运行与预算。外部 AI 默认走 **待审提案（`mode="propose"`）** 由创作者网页 1 键确认；仅当 Owner 为特定 Token 显式开启 `paid_exec` 且设置每日金额/次数硬顶后，方可在 `mcp_budget_ledger` 原子扣减下执行；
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
2. 图像端到端实测覆盖素材、试拍与续拍、版本、计费、审核、成品入库及复用。首期必须打通外部 AI 调用、权限和额度、Drive 自动保存、故障恢复和云端回读。
3. **真实 Google Chrome 大屏多视口双主题视觉巡检**：`2560×1440`（2K 宽屏）+ `1920×1080`（FHD）+ `1440×900` + `390×844` 移动，Dark + Light 双主题实拍核验（禁止仅凭窄分屏内置浏览器验收）。
