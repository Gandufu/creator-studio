# GPT / Codex 分阶段开发执行手册（Implementation Guide · React 19 + Python FastAPI）

> **给执行开发的 AI 编程助手（GPT / Codex / Claude / Antigravity）的强制操作守则**：
> 1. **动手写任何代码前，必须先通读**：[AGENTS.md](../../AGENTS.md)（含全部 6 条 `.agents/rules/` 与 7 套 `.agents/skills/` 索引）、[01-system-architecture.md](../01-architecture/01-system-architecture.md)、[02-monorepo-and-coding-standards.md](../01-architecture/02-monorepo-and-coding-standards.md)、[03-database-schema.md](../01-architecture/03-database-schema.md)、[04-api-and-worker-contracts.md](../01-architecture/04-api-and-worker-contracts.md) 与 [specs/DESIGN.md](../DESIGN.md)。
> 2. **严格按任务卡逐张推进**：每次会话只做 **1 个 Phase 或 1–2 张任务卡**，绝不跨 Phase 偷跑或混合半成品提交。
> 3. **锁定技术栈禁止擅自替换**：前端固定 **TypeScript + React 19 + Vite 6**；后端固定 **Python 3.12 + FastAPI + SQLAlchemy 2 + Alembic + 官方 MCP Python SDK + PostgreSQL 17**；不得擅自引入 Redis / Rust / Java / Next.js / SQLite / 额外 Node 后端服务。
> 4. **视觉与反 GPT「说明书 / 免责体」文案铁律**：前端页面实现前先核对 `prototype/js/views/*.js`、`specs/02-modules/*.md` 与 [`.agents/rules/06-anti-gpt-copy.md`](../../.agents/rules/06-anti-gpt-copy.md)，1:1 承接全部交互，绝不引入 `<details>`、通栏拉伸按钮、废话副标题、代码原理科普或常驻免责横幅。
> 5. **每张任务卡完成后必跑全绿门禁**：依次运行 `make gen-types`（若有接口改动）、`make check`、`make test` 全部退出码为 `0` 方可进入下一张卡。
> 6. **安全与本地数据红线**：绝不触碰 `library/` 与 `.studio-local/`；所有测试使用 `DATABASE_URL_TEST`、`tempfile.TemporaryDirectory()` 与 `ENABLE_MOCK_PROVIDERS=true`。

---

## Phase 0 · 工程骨架、Design Tokens 与前后端类型桥

### 任务卡 `T0.1` · 初始化前后端工程骨架、Tokens 生成器与设计门禁
- **目标目录**：根目录（`Makefile`、`package.json`、`pnpm-workspace.yaml`、`biome.json`、`docker-compose.yml`、`.env.example`）、`packages/tokens/`、`apps/api/pyproject.toml`、`apps/web/`、`scripts/`
- **交付物**：
  1. `docker-compose.yml`（PostgreSQL 17 健康检查）与 `.env.example`（严格对齐 `04-api-and-worker-contracts.md` 第 5 节）。
  2. `scripts/generate-tokens.mjs`：从 `specs/contracts/design-tokens.json` 生成 `packages/tokens/src/tokens.css`（Dark + Light 变量）与 `packages/tokens/src/index.ts`。
  3. `scripts/check-design-gates.mjs`：扫描 `apps/web/src` 出现 `<details` / `<summary` 标签，**或命中 `.agents/rules/06-anti-gpt-copy.md` 第三节全部 GPT 说明书/免责体黑名单短语**，即以非 0 退出报错。
  4. `apps/api/pyproject.toml`（`uv` + FastAPI + SQLAlchemy 2 + asyncpg + Alembic + Pydantic v2 + `mcp` + `cryptography` + `argon2-cffi` + `httpx` + `structlog` + Ruff + Pyright + Pytest）。
- **验收标准**：`make dev-db && make check` 全部通过。

### 任务卡 `T0.2` · 落地 Pydantic v2 核心契约与 OpenAPI → TS 自动类型生成
- **必读契约**：`specs/contracts/project-spec.schema.json`、`doc-ast-v1.schema.json`、`timeline-v2.schema.json`、`mcp-tools.schema.json`、`catalog-manifest-v1.schema.json`、`04-api-and-worker-contracts.md`
- **交付物**：
  - `apps/api/app/schemas/` 实现统一响应信封、错误码、枚举、ProjectSpec、DocAST（含白名单公式正则校验）、TimelineV2、Asset/Facets、Job、MCP Tools 与 Drive 配置；
  - `scripts/export-openapi.py` 导出 OpenAPI JSON + `apps/web` 配置 `openapi-typescript` 生成 `apps/web/src/lib/api-types.gen.ts`；
  - Pytest 单元测试覆盖合法样例通过、非法字段（危险公式、非法枚举、超限 3D 面数）被拒绝。
- **验收标准**：`make gen-types && make check && make test-api` 全绿。

---

## Phase 1 · PostgreSQL 17 数据库、双模鉴权、流式 CAS、任务总线与 Google Drive

### 任务卡 `T1.1` · SQLAlchemy 2 模型、`0001_initial` Alembic 迁移与幂等 Seed
- **必读契约**：[03-database-schema.md](../01-architecture/03-database-schema.md)
- **交付物**：
  - `apps/api/app/db/models/*.py` 落地全部 29 张核心表（含 `assets.vertical_library`、全模态通用套包 `asset_collections` + `asset_collection_items`、参考多视角多通道 `reference_variants`、可复用角色配方 `studio_recipes`、全模态动态词典 `dictionaries` 与双层密钥 `provider_credentials`）、外键、唯一索引、部分唯一索引（`global`/`sandbox` 每工作区唯一）与 GIN 索引；
  - `alembic revision --autogenerate -m "initial"` 生成并审校 `0001_initial.py`；
  - `apps/api/app/db/seed.py` 幂等初始化默认 Workspace、`00_Global_Assets`、`01_Quick_Drafts` 与默认字典。
- **验收标准**：针对空 PG 测试库连续执行两次 `alembic upgrade head && uv run python -m app.cli seed` 均无错且无重复数据。

### 任务卡 `T1.2` · FastAPI 应用壳、双模鉴权、AES-256-GCM 与 4GiB 流式 `BlobStorage`
- **必读契约**：[01-system-architecture.md](../01-architecture/01-system-architecture.md)、[04-api-and-worker-contracts.md](../01-architecture/04-api-and-worker-contracts.md)
- **交付物**：
  - `app/main.py`（`create_app()` 工厂 + 全局错误信封 + `structlog` 敏感字段脱敏）；
  - `app/core/crypto.py`（`AESGCM` 密文 `v1:iv:tag:cipher`、Argon2id、SHA-256、HMAC 一次性签名下载令牌）；
  - `app/core/auth.py`：`APP_MODE=local` 自动挂载默认工作区；`APP_MODE=server` 强制 Cookie Session 鉴权与 `workspace_id` 强隔离，实现 `/api/v1/auth/*` 与 `/api/v1/workspaces/switch`；
  - `app/core/storage/local_cas.py`（异步分块落盘、SHA-256 去重、HTTP `Range` 读取）+ `s3_storage.py` 驱动预留。
- **验收标准**：Pytest 集成测试覆盖 `APP_MODE=server` 未登录返回 `401`、跨工作区访问返回 `404`、流式上传+Range 字节读取+SHA-256 一致、AES-GCM 往返正确。

### 任务卡 `T1.3` · 统一资产总线、双通道下载、PG `SKIP LOCKED` 队列与 SSE
- **交付物**：
  - `modules/spaces/` & `modules/assets/`：流式上传（强制 `copyright_status='needs_review'`）、多维检索、版本堆叠、跨空间血缘、批量草稿转正移入项目、`PATCH /copyright`（拒绝 MCP Token，记 `audit_logs`）、单文件多格式直下（支持 `?sig=` 签名令牌）与 `zipstream-ng` 流式 `.zip` 导出（含 `manifest.json`）；
  - `app/core/queue/pg_queue.py`（`FOR UPDATE SKIP LOCKED` + `LISTEN/NOTIFY` + 指数退避重试 + 5 分钟租约回收）与 `GET /api/v1/events/stream` SSE 实时推送。
- **验收标准**：集成测试验证并发 2 个 Worker 不会重复抢占同一任务；流式 `.zip` 可正常解压并校验内含 `manifest.json`。

### 任务卡 `T1.4` · Google Drive OAuth、目录树映射与 8MiB 分片同步器
- **必读契约**：[05-google-drive-delivery.md](../02-modules/05-google-drive-delivery.md)、`.agents/skills/google-drive-delivery/SKILL.md`
- **交付物**：
  - `modules/drive/`：加密保存 OAuth Client ID/Secret、`PUBLIC_BASE_URL` 动态 PKCE 授权、3-Tab 目录选择器接口、自动创建标准 4 子目录树（`drive_folder_maps`）、`/api/v1/drive/tree`、8 MiB 分片 Resumable Upload 同步协程（SHA-256 回读核验 + 5s 防抖 `.project_manifest.json`）、Google Picker 导入及 Mock Drive 适配器。
- **验收标准**：`ENABLE_MOCK_PROVIDERS=true` 下跑通「连盘 → 建标准树 → 上传自动入队 → 分片完成并校验 SHA-256 → 断开保留云端文件」完整集成测试。

---

## Phase 2 · Figma 形态前端壳、项目管理看板、统一资料空间与灵感馆

### 任务卡 `T2.1` · `apps/web` 设计系统原语、双模顶栏壳与独立设置子壳
- **必读契约**：[specs/DESIGN.md](../DESIGN.md)、`specs/01-design-system/*`、`prototype/js/shell.js`
- **交付物**：
  - Design System 原语：`Button`（内容定宽）、`Modal`（`1 主 + 最多 2 次 + ···`）、`Drawer`、`SegmentedControl`、`FloatingBulkBar`（未勾选 0 占位）、`Badge`、`Tabs`；
  - `AppShell`（左平行侧栏 0 折叠树 + 56px 顶栏双模 Context Switcher + Drive 目录树弹窗 + `⌘K` 全局搜索 + 任务气泡 + MCP 状态 + 资料空间滑出抽屉 + Dark/Light 切换）与 `SettingsShell`（`← 返回工作区`）；
  - 登录页（`APP_MODE=server` 拦截未登录跳转）与全部历史兼容路由（`/compose`、`/assets`、`/settings/mcp` 等）。
- **验收标准**：`make check` 全绿；Playwright 实拍 `1440×900` 与 `390×844` Dark/Light 双主题无错位、无横向溢出、控制台 0 Error。

### 任务卡 `T2.2` · 项目管理看板、设定锁与渠道复盘（`/projects`）
- **必读契约**：[01-home-and-projects.md](../02-modules/01-home-and-projects.md)、工作台入口见 `prototype/js/views/home.js`，项目看板按模块规格实施
- **交付物**：后端 `modules/projects/` + 前端 `features/projects/`（项目卡片墙、新建项目自动建 Drive 4 子目录、5 列跨模态进度看板点击卡片直达对应创作台并挂载项目上下文、Project Spec 设定锁、渠道运营与复盘）。
- **验收标准**：新建项目 → 顶栏切至该项目 → 建任务并拖拽流转 → 点击卡片直达对应创作台全程落库。

### 任务卡 `T2.3` · 统一资料空间、多模态在线 Inspector 与灵感馆（`/space` · `/inspiration` · `/gallery`）
- **必读契约**：[02-assets-and-inspiration.md](../02-modules/02-assets-and-inspiration.md)、`prototype/js/views/image-shelf.js`、`prototype/js/views/image-suite.js`
- **交付物**：
  - 统一资料空间：页内双栏结构——左侧可收起 `238px` **垂直分库与多维特征筛选目录树**（树内快搜框 + 空间归属 + 4 大模态垂直分库树 + 随分库动态切换的多维特征多选组 [>6 项自动折叠展开，严格 `0 <details>`] + 版权多选）× 右侧单行精简工具栏 + 已选特征回显条 + 通用主题套包卡（如盛唐风套图/角色档案/品牌母版包/角色入引擎包）+ 模态自适应零占位悬浮选料篮（Recipe Dock）+ 浮动批量条 + 多模态在线查看器（含参考多视角×多通道切换）+ X 帖子直采进垂直参考分库；
  - 后端 `modules/inspiration/` + 前端 `features/inspiration/`（图文多图逐词拆解、远程图片默认仅存 URL、**✦ AI 自动拆解为可替换 5 槽模板**、纯提示词、`catalog-manifest-v1.json` 预检去重导入、`{urls}` 经 **FxTwitter** 解析 [未知分类/模型留空 + AI 建议 + 统一入 `draft`]、只读公开灵感馆 `/gallery` 与访客反馈转任务）。
- **验收标准**：上传资产 → 资料空间可见 → 打开 Inspector 在线检视与多格式下载 → 勾选批量导出 `.zip` 全通。

---

## Phase 3 · 场景 1 图像合成与场景 3 `DocAST v1` 6 端确定性编译

### 任务卡 `T3.1` · `ProviderRegistry` 与场景 1 图像合成（`/studio/image`）
- **必读契约**：[03-creative-studio.md](../02-modules/03-creative-studio.md) §1、[图像原型指南](../../prototype/README.md)
- **交互基准**　连线与排镜见 `prototype/js/views/image-wire.js`、`prototype/js/views/image-wire-plan.js`。系列计划见 `prototype/js/views/image-plan.js`。成品画板、审片、交付分别见 `prototype/js/views/image-lighttable.js`、`prototype/js/views/image-proofs.js`、`prototype/js/views/image-delivery.js`。独立窗口由 `prototype/viewer.html` 与 `prototype/js/viewer.js` 承载。
- **交付物**：
  - `app/core/providers/`（统一适配器：Gemini / OpenAI / 阿里通义千问 / 火山方舟豆包 / Flux / PixAI / ComfyUI，支持工作区托管 Key + 成员 BYOK 个人覆盖 + Mock 替身）与 `/settings/connections` 加密存 Key 及测活；
  - `modules/studio_image/` + `features/studio-image/`：
    - 4 结构化主输入槽（`主图 Base` / `人像 Portrait` / `服装 Costume` / `姿势 Pose [支持切换视角与白模/深度通道]`）+ 局部保留蒙版开关；
    - **零费用确定性参考图自动排序与保留/替换提示词编排器**（切换画风保留手改段落）+ 可选多模态压缩图 AI 优化 + 一键复制配方与图序；
    - 无限画布卷帘对比、Lovart 对象悬浮工具条、候选胶片条、`studio_recipes` 配方库保存/复用、存入当前空间 `Images/` 记录血缘、满意成图一键「沉淀为新案例（草稿态）」与 `data-studio-node-id` 选区上报。
- **验收标准**：Mock 模式下选入肖像/白模/服装 → 合成 → 存入资料空间 → 资料空间可见带 3 条血缘记录的产物。
- **组图回归**　同一人、两款服装各三视图和三个姿势排出六镜。试拍通过后续拍五镜。单镜修订保留父版本及其他五镜的审片结论。核对独立查看器、矩阵审片、生成记录、定稿与再创作的版本一致性。多人独立绑定与跨批次续作另见[组图工作流](../02-modules/03-image-series.md)。

### 任务卡 `T3.2` · Python 6 端文档编译器与场景 3 文档排版（`/studio/doc`）
- **必读契约**：[03-creative-studio.md](../02-modules/03-creative-studio.md) §3、`specs/contracts/doc-ast-v1.schema.json`、PPT 交互参考 `prototype/js/views/ppt-suite.js`，六端编译按契约实施
- **交付物**：
  - `app/engines/doc_compiler/` 实现 6 个确定性编译器：`python-docx`、`python-pptx`、`openpyxl`（真实公式写入与求值缓存）、`jinja2` 响应式 HTML、`css-inline` 公众号白名单内联富文本、`playwright` 小红书 3:4 PNG 套图 `.zip`；
  - `modules/studio_doc/` + `features/studio-doc/`（左栏块编辑器 + 资料空间嵌图 + 右栏 6 端实时预览 Tab + 一键复制公众号富文本 + 多格式打包存入 `Docs_Publish/`）。
- **验收标准**：Pytest 验证 6 种产出均真实合法可解析（`.docx`/`.pptx`/`.xlsx` 为有效 OOXML、公众号 HTML 无外链 CSS、小红书输出真实 3:4 PNG）。

---

## Phase 4 · 场景 2 AI 视频生成与多轨 NLE + 场景 4 游戏 3D 与特效

### 任务卡 `T4.1` · 场景 2 AI 视频生成 (Flow) ⇄ 多轨剪辑 NLE（`/studio/video`）
- **必读契约**：[03-creative-studio.md](../02-modules/03-creative-studio.md) §2、`specs/contracts/timeline-v2.schema.json`、`prototype/js/views/video-suite.js`
- **交付物**：
  - `modules/studio_video/`：Veo 3.1 / Gemini Omni / Kling Provider 适配器（Mock 生成真实短 MP4）+ `TimelineProjectV2` 存取 + `engines/video_ffmpeg.py`（`create_subprocess_exec` 安全拼合视频轨 + BGM 轨 + 导出 `.srt`）；
  - `features/studio-video/`：`✨ AI 视频生成`（4 模式、运镜胶囊、原生音频开关、分镜池）⇄ `✂️ 多轨剪辑 NLE`（3 栏专业暗色工作区 + 多轨时间轴 + Descript 文本删气口 + 存入 `Videos/`）。
- **验收标准**：Mock 模式下生成 2 个分镜 → 送入时间轴 → FFmpeg 渲染出真实可播放 MP4 + SRT → 存入资料空间并支持 Range 拖动。

### 任务卡 `T4.2` · 场景 4 游戏 3D / VFX / 2D 像素 / 3D 预演（`/studio/game3d`）
- **必读契约**：[03-creative-studio.md](../02-modules/03-creative-studio.md) §4、游戏资产原型 `prototype/js/views/game-suite.js`
- **交付物**：
  - `modules/studio_game3d/`：Tripo / Meshy 云端 3D 适配器（含 Mock `.glb` + `trimesh` 面数/骨骼校验 + PBR `.zip`）、`Pillow` Alpha VFX 序列帧拼图 + HLSL/UE5/Godot Shader、2D 像素与 Godot `.tres` 导出、3D 预演通道推入场景 1；
  - `features/studio-game3d/`：顶部 4 分段子模式（Three.js 3D 视口 5 视图模式 / VFX 动态播放与网格视图 / 2D 像素骨骼 / 3D 布光预演）；
  - `app/engines/gpu_optional/` 可选扩展入口与无 GPU 优雅降级。
- **验收标准**：Mock 模式下 4 个子模式均可保存产物到 `Game_3D_VFX/` 并在资料空间 3D/VFX 查看器内检视。

---

## Phase 5 · MCP v3 开放服务（Figma MCP 形态）、Skills 与云服务器部署

### 任务卡 `T5.1` · Streamable HTTP `/mcp`、4 Resources、12 Tools 与原子预算账本
- **必读契约**：[04-mcp-collaboration.md](../02-modules/04-mcp-collaboration.md)、`specs/contracts/mcp-tools.schema.json`、`.agents/skills/mcp-integration/SKILL.md`
- **交付物**：
  - `app/modules/mcp/`：基于官方 Python `mcp` SDK（`FastMCP`）在 `/mcp` 挂载 Streamable HTTP（并提供 `python -m app.cli mcp-stdio` 本机桥），实现 4 类 Resources（`studio://projects`、`studio://projects/{id}/spec`、`studio://space/assets`、`studio://canvas/selection`）与 12 个分级 Tools；
  - `mcp_budget_ledger` `SELECT ... FOR UPDATE` 原子限额扣减 + 幂等 `idempotency_ref`；Tier 2 默认创建 `mcp_proposals` 返回网页确认深链；Tier 3 永不暴露；
  - `features/mcp/` 5-Tab 完整页面（2 步令牌签发、实时选区 JSON、Tools 调试台、AI 提案审阅、审计日志与官方 Skills 预览）。
- **验收标准**：Pytest 并发调用 Tier 2 工具验证每日预算硬顶不被击穿；验证 `APP_MODE=server` 下 `space_download_local` 仅返回签名 URL 绝不写服务器磁盘。

### 任务卡 `T5.2` · 4 套官方 `SKILL.md`、设置治理余项与云服务器（Muse）一键部署包
- **交付物**：
  - `packages/skills/` 4 套完整标准化 `SKILL.md` 与安装脚本；
  - 补全 Settings 子壳余项（全局配置、账号与成员、字典、CAS SHA-256 核验、旧工作台只读导入向导）；
  - `deploy/Dockerfile`（单镜像：Node 构建 React 静态文件 → Python 3.12 + FFmpeg + Playwright Chromium 运行 `uvicorn`）、`deploy/docker-compose.server.yml`、`deploy/Caddyfile.example`；
  - 完成 [acceptance-checklist.md](acceptance-checklist.md) 全部红线与 Playwright 多视口双主题终审。
- **验收标准**：`docker compose -f deploy/docker-compose.server.yml build` 成功，`APP_MODE=server` 登录后全链路 + 远程 `/mcp` 联调全绿。
