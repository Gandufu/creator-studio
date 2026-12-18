# Creator Studio v5.0 生产级全栈实施路线图（Spec-Driven Roadmap）

> 当前可运行范围见[交互原型指南](../../prototype/README.md)。以下阶段为正式实施计划，验收记录见[检查清单](acceptance-checklist.md)。
> **最终锁定 B/S 技术栈（Figma + Figma MCP 形态）**：
> - **浏览器前端**：`TypeScript + React 19 + Vite 6`（通过 FastAPI OpenAPI 自动生成强类型客户端）；
> - **统一后端 + MCP + 文档/媒体管线**：`Python 3.12 + FastAPI + SQLAlchemy 2 + Alembic + 官方 MCP Python SDK + PostgreSQL 17`；
> - **双模部署**：同一套代码同时支持本机自用（`APP_MODE=local`）与单台云服务器团队部署（`APP_MODE=server`，Docker Compose 仅 2 个容器，无 Redis/K8s）。
> 详细任务拆解与每步验收命令见 [gpt-execution-guide.md](gpt-execution-guide.md)。

---

## Phase 0 · Monorepo 工程骨架、Design Tokens 与前后端契约基线
- 初始化前端工作区（`apps/web`、`packages/tokens`、`packages/skills`、`biome.json`）与后端 Python 工程（`apps/api/pyproject.toml`、`uv`、`Ruff`、`Pyright`、`Pytest`）；
- 配置根 `Makefile`、`docker-compose.yml`（PostgreSQL 17）、`.env.example`、`scripts/generate-tokens.mjs`、`scripts/check-design-gates.mjs` 与 `scripts/export-openapi.py`；
- 将 `specs/contracts/*.schema.json` 完整落地为 `apps/api/app/schemas/` Pydantic v2 强类型契约，并跑通 `make gen-types` 生成前端 `api-types.gen.ts`；
- **验收**：`make check && make test` 全绿；`make dev-db` PG 17 健康就绪。

## Phase 1 · PostgreSQL 17 `0001_initial` + 双模认证 + 4GiB 流式 CAS + Google Drive 目录树 + 双通道下载
- 使用 SQLAlchemy 2 + Alembic 落地 [03-database-schema.md](../01-architecture/03-database-schema.md) 全部 29 张核心表（含全模态垂直分库 `vertical_library`、通用主题套包 `asset_collections`、多视角多通道 `reference_variants` 与可复用配方库 `studio_recipes`）与幂等 `seed.py`（默认 Workspace、`00_Global_Assets`、`01_Quick_Drafts` 与全模态分面词典）；
- 实现 `APP_MODE=local | server` 双模鉴权、`AES-256-GCM` 凭据加密、`BlobStorage`（默认 `4 GiB` 异步流式 `LocalCasStorage`，预留 `S3BlobStorage`）、HTTP `Range` 在线预览、单文件多格式直下与 `zipstream-ng` 流式 `.zip` 整包导出；
- 实现 PostgreSQL `studio_jobs`（`FOR UPDATE SKIP LOCKED` + `LISTEN/NOTIFY`）异步任务队列与 `GET /api/v1/events/stream` SSE 实时总线；
- 实现 Google OAuth 2.0 + PKCE + `drive.file` 动态回调、`drive_folder_maps` 自动建树、8 MiB 分片 Resumable Upload 同步器（SHA-256 核验 + 5s 防抖 `.project_manifest.json`）及 Google Picker 导入。

## Phase 2 · Figma 形态前端壳、项目管理看板、统一资料空间与灵感馆
- 落地 `apps/web` 设计系统原语（0 `<details>`、定宽按钮、Dark/Light 双主题、4 级容器定宽）、平行主侧栏、独立 `SettingsShell`、顶栏双模上下文切换器（`⚡ 自由草稿箱 ⇄ 📁 项目空间`）、Drive 目录树弹窗、全局资料空间滑出抽屉与 `⌘K`；
- 落地 **项目管理**（项目卡片墙、Linear 5 列跨模态看板与进度、Frame.io 审阅态、Project Spec 设定锁、新建项目联动初始化 Drive 目录、CS-17 渠道运营与复盘）；
- 落地 **统一资料空间**（全模态 4 大类垂直分库 + 动态特征分面词典 + 通用风格/角色/母版/引擎套包卡 + 模态自适应悬浮选料篮 Recipe Dock + 版权状态机 + 在线多模态 Inspector [图/视频/6 端文档/Three.js 3D/Alpha VFX] + 双通道本地下载与 X 帖子直采参考分库）；
- 落地 **灵感与提示词**（图文案例逐词拆解、纯提示词、清单/X 采集批次、只读公开灵感馆 `/gallery` 与访客反馈）。

## Phase 3 · 场景 1 图像合成 + 场景 3 `DocAST v1` 6 端确定性编译闭环
- 实现 `ProviderRegistry`（统一管理 Gemini / OpenAI / 阿里通义千问 / 火山豆包 / Flux / PixAI / Veo / Kling / Tripo / Meshy 工作区托管与成员 BYOK 加密凭据 + `ENABLE_MOCK_PROVIDERS=true` 零费用替身）；
- **场景 1 图像合成**：4 结构化主槽（主图/人像/服装/姿势[视角+通道]）+ 局部蒙版 + 零费用确定性参考图排序与提示词编排器 + 可选 AI 优化 + 复制配方/存为配方/沉淀新案例 + 无限画布/卷帘对比/T-Pose 三视图/智能抠图 → 写入当前空间 `Images/`；
- **图像工作流**　对齐统一素材库、连线和系列计划，按批次冻结输入，支持试拍、续拍、成品画板、独立查看器、版本派生、矩阵审片与定稿复用。多人身份绑定、跨批次续作和多组交付见[组图工作流](../02-modules/03-image-series.md)，相关契约待评审。
- **场景 3 文档与排版**：Tiptap 块编辑器驱动 `DocAST v1` + Python `engines/doc_compiler`（`python-docx` / `python-pptx` / `openpyxl` 动态公式 / `jinja2` 单文件 HTML / `css-inline` 公众号内联富文本 / `playwright` 小红书 3:4 PNG 套图 `.zip`）→ 实时 6 端预览与多格式派生入库 `Docs_Publish/`。

## Phase 4 · 场景 2 AI 视频生成与多轨剪辑 NLE + 场景 4 游戏 3D / VFX / 2D 像素 / 预演
- **场景 2 视频生成与剪辑**：双子模式无缝切换——`✨ AI 视频生成`（首尾帧 / Ingredients 3 槽主体锁 / 文生 / 延展编辑、运镜控制、原生音频开关、分镜候选池）⇄ `✂️ 多轨剪辑 NLE`（`TimelineProjectV2`、Descript 文本删气口、Beat-Snap、云端字幕转写 + 服务器 `FFmpeg` `create_subprocess_exec` 多轨渲染输出 MP4 + SRT 至 `Videos/`）；
- **场景 4 游戏 3D 与特效**：顶部 4 分段子模式（3D 建模/重拓扑/4K PBR/Humanoid 自动绑骨 [云端 Tripo/Meshy API 优先 + `trimesh` 校验]、`Pillow` Alpha VFX 序列帧拼图 + Unity/UE5/Godot Shader、2D 像素骨骼、3D 布光预演推送场景 1）；
- 在同一 Python 工程下配置可选 `[extra.gpu]` 扩展钩子（ComfyUI / Faster-Whisper / Librosa / Blender `bpy`），无 GPU 云服务器优雅降级。

## Phase 5 · MCP v3 开放服务（Figma MCP 形态）、4 套 `SKILL.md` 与云服务器（Muse）部署交付
- 在 `apps/api` 挂载官方 Python `mcp` SDK **Streamable HTTP `/mcp`**（及本机 `python -m app.cli mcp-stdio` 入口），外部 AI 1 行配置即可直连；
- 落地 4 类实时 Resources（`studio://projects`、`studio://projects/{id}/spec`、`studio://space/assets`、`studio://canvas/selection`）、12 个 Tier 0–2 分级 Tools、`mcp_budget_ledger` 原子锁扣防烧钱、AI 提案审阅直通创作台与审计日志；
- 交付 `packages/skills/` 4 套官方 `SKILL.md` 技能包；
- 交付 `deploy/Dockerfile`（单镜像含 React 静态产物 + Python 3.12 + FFmpeg + Playwright Chromium）、`deploy/docker-compose.server.yml`、`deploy/Caddyfile.example` 并完成 [acceptance-checklist.md](acceptance-checklist.md) 终审。
