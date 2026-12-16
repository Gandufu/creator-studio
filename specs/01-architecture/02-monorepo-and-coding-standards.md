# 02 · Monorepo 目录结构、模块边界与编码规范（v5.0 · React 19 + Python FastAPI）

> 本文档是所有参与开发的工程师与 AI 编码助手（GPT / Codex / Antigravity / Claude）的**强制代码组织规范**。前端用 `pnpm`（TypeScript + React 19），后端用 `uv`（Python 3.12 + FastAPI），双方通过 OpenAPI 自动生成类型与 `specs/contracts/*.schema.json` 保持 100% 契约同步。

---

## 1. 标准仓库目录树（从 Phase 0 起严格落地）

```text
creator-studio/
├── AGENTS.md                           # 最高工程宪章与红线
├── README.md                           # 仓库总览与快速启动
├── Makefile                            # 顶层统一开发/校验/测试命令入口（串联 pnpm + uv）
├── package.json                        # 前端与工具链 pnpm scripts（web / tokens / gate:design / gen:api-types）
├── pnpm-workspace.yaml                 # apps/web · packages/tokens · packages/skills
├── biome.json                          # 前端统一格式化与静态检查规则
├── docker-compose.yml                  # 一键启动本地 PostgreSQL 17
├── .env.example                        # 完整环境变量模板（严禁提交真实 .env）
│
├── .agents/                            # 代理治理规则（rules/）与领域技能（skills/）
├── specs/                              # 唯一产品、架构、设计与契约事实源
│   ├── DESIGN.md
│   ├── 00-overview/
│   ├── 01-architecture/                # 总体架构 / Monorepo / DB DDL / API & Worker 契约
│   ├── 01-design-system/
│   ├── 02-modules/
│   ├── 03-implementation/              # roadmap.md + gpt-execution-guide.md + acceptance-checklist.md
│   └── contracts/                      # 机器可读 JSON Schemas（design-tokens / project-spec / doc-ast / timeline / mcp-tools / catalog-manifest）
├── prototype/                          # 零构建高保真交互原型（验收视觉与交互的活基准）
│
├── packages/
│   ├── tokens/                         # 从 specs/contracts/design-tokens.json 生成的 CSS Variables 与 TS 常量
│   │   ├── package.json
│   │   └── src/
│   │       ├── tokens.css              # Dark + Light 双主题变量
│   │       └── index.ts
│   └── skills/                         # 4 套官方标准化 SKILL.md 技能包 + 一键安装脚本
│       ├── package.json
│       ├── bin/install.mjs
│       └── skills/
│           ├── skill-asset-reuse-orchestrator/SKILL.md
│           ├── skill-mannequin-fashion-workflow/SKILL.md
│           ├── skill-omnichannel-publisher/SKILL.md
│           └── skill-game-asset-vfx-pipeline/SKILL.md
│
├── apps/
│   ├── api/                            # 【全统一 Python 3.12 后端】FastAPI + SQLAlchemy 2 + Alembic + MCP v3 + 6 端文档 + 媒体管线
│   │   ├── pyproject.toml              # uv 管理依赖；含 [project.optional-dependencies] gpu = [...] 与 Ruff/Pyright/Pytest 配置
│   │   ├── alembic.ini
│   │   ├── alembic/
│   │   │   ├── env.py
│   │   │   └── versions/
│   │   │       └── 0001_initial.py     # 全新起步 27 张核心表迁移
│   │   ├── tests/                      # Pytest 单元与 FastAPI AsyncClient 集成测试
│   │   └── app/
│   │       ├── main.py                 # create_app() 工厂（挂载 /api/v1/* + /mcp + 生产静态前端 + lifespan 队列协程）
│   │       ├── cli.py                  # 启动模式入口：api（全功能默认）| worker | gpu-worker | mcp-stdio | seed
│   │       ├── config.py               # pydantic-settings 强校验环境变量加载器
│   │       ├── db/
│   │       │   ├── session.py          # AsyncEngine + async_sessionmaker
│   │       │   ├── base.py             # DeclarativeBase + UUIDv7 / Timestamp Mixins
│   │       │   ├── models/             # 按领域拆分的 SQLAlchemy 2 模型（auth / spaces / assets / inspiration / studio / drive / mcp / settings）
│   │       │   └── seed.py             # 幂等种子（Default Workspace + 00_Global_Assets + 01_Quick_Drafts + 字典）
│   │       ├── schemas/                # Pydantic v2 统一契约（对应 specs/contracts/*.schema.json：common / project_spec / doc_ast / timeline / mcp）
│   │       ├── core/
│   │       │   ├── crypto.py           # AES-256-GCM 加解密 + Argon2id + SHA-256 + HMAC 一次性签名链接
│   │       │   ├── errors.py           # AppError 与 FastAPI 全局统一错误信封处理器
│   │       │   ├── auth.py             # APP_MODE=local|server 双模鉴权依赖与 workspace_id 强隔离上下文
│   │       │   ├── logging.py          # structlog JSON 日志 + 自动脱敏 Authorization/Cookie/Secret/Token
│   │       │   ├── storage/            # base.py (BlobStorage Protocol) + local_cas.py + s3_storage.py
│   │       │   ├── queue/              # pg_queue.py（FOR UPDATE SKIP LOCKED + LISTEN/NOTIFY + 退避重试 + 租约回收）
│   │       │   ├── sse/                # event_bus.py（按 workspace_id 广播 SSE 实时事件）
│   │       │   └── providers/          # ProviderRegistry + Mock 替身 + Gemini/OpenAI/Veo/Kling/Tripo/Meshy 适配器
│   │       ├── engines/                # 纯确定性本地引擎（零业务耦合，可单测）
│   │       │   ├── doc_compiler/       # docx.py / pptx.py / xlsx.py / html.py / wechat.py (css-inline) / xhs_cards.py (playwright)
│   │       │   ├── video_ffmpeg.py     # asyncio.create_subprocess_exec 安全调用 ffmpeg/ffprobe 多轨渲染与抽帧
│   │       │   ├── vfx_packer.py       # Pillow Alpha 序列帧拼图 + Unity URP / UE5 / Godot 4 Shader 模板生成
│   │       │   ├── glb_inspector.py    # trimesh 解析 .glb 面数/包围盒/材质校验
│   │       │   └── gpu_optional/       # 可选 GPU 引擎（仅安装 --extra gpu 时加载，未安装优雅降级）：comfy_router.py / audio_whisper.py / blender_retopo.py
│   │       └── modules/                # 严格垂直业务切片（每模块：router.py / service.py / repo.py）
│   │           ├── auth/               # 登录 / 注册 / Session / Workspace 切换 / 成员管理 / 全局搜索 ⌘K
│   │           ├── projects/           # 项目 CRUD / Project Spec 锁 / 跨模态看板 / 渠道复盘
│   │           ├── spaces/             # 空间列表 / zipstream-ng 流式整包 .zip 导出
│   │           ├── assets/             # 流式上传 / 多模态检索 / 版本堆叠 / 血缘 / 版权状态机 / 多格式下载 / 批注
│   │           ├── inspiration/        # 图文案例 / 纯提示词 / 采集批次 / 公开灵感馆 /gallery + 访客反馈
│   │           ├── studio_image/       # 图像 4 槽合成 / T-Pose 三视图 / 智能抠图
│   │           ├── studio_video/       # AI 视频生成 (Flow) / 分镜池 / TimelineProjectV2 存取 / FFmpeg NLE 渲染
│   │           ├── studio_doc/         # DocAST v1 存取 + 调用 engines/doc_compiler 产出 6 端派生
│   │           ├── studio_game3d/      # 3D 建模绑骨 / VFX 序列帧 / 2D 像素 / 3D 预演
│   │           ├── drive/              # Google OAuth + PKCE / 目录树映射 / 8MiB 分片同步器 / Picker 导入
│   │           ├── mcp/                # FastMCP Streamable HTTP /mcp + 4 Resources + 12 Tools + 原子预算账本 + AI 提案 + 画布选区桥
│   │           ├── jobs/               # studio_jobs 查询 / 取消 / 重试 / SSE 流端点
│   │           └── settings/           # 全局配置 / 模型连接测活 / 字典 / CAS 数据核验 / 旧库只读导入
│   │
│   └── web/                            # 【TS + React 19 前端】100% 对齐 specs/DESIGN.md 与 prototype/
│       ├── package.json
│       ├── tsconfig.json               # strict: true, noUncheckedIndexedAccess: true
│       ├── vite.config.ts              # 开发态 proxy /api 与 /mcp 至 127.0.0.1:4390
│       └── src/
│           ├── main.tsx
│           ├── app/                    # router.tsx / providers.tsx / AppShell.tsx / SettingsShell.tsx
│           ├── styles/                 # 引入 @creator-studio/tokens + reset + shell + components
│           ├── components/ui/          # Design System 原语（Button / Modal / Drawer / Table / BulkBar / Tabs / SegmentedControl / Badge）
│           ├── components/shared/      # ContextSwitcher / DriveTreeModal / AssetDrawer / CommandPalette / MultiModalInspector
│           ├── lib/
│           │   ├── api-types.gen.ts    # 由 openapi-typescript 从 FastAPI /openapi.json 自动生成（严禁手改）
│           │   ├── api-client.ts       # 基于 openapi-fetch 的强类型客户端
│           │   ├── sse-client.ts       # SSE 订阅器（自动重连 + 驱动 TanStack Query 缓存刷新）
│           │   └── selection-bridge.ts # data-studio-node-id 200ms 防抖同步至 PUT /api/v1/mcp/selection
│           ├── stores/                 # context-store.ts（自由草稿 vs 项目模式）/ theme-store.ts / selection-store.ts
│           └── features/               # 与业务模块 1:1 映射
│               ├── auth/
│               ├── projects/
│               ├── space/
│               ├── inspiration/
│               ├── studio-image/
│               ├── studio-video/
│               ├── studio-doc/
│               ├── studio-game3d/
│               ├── mcp/
│               └── settings/
│
├── deploy/                             # 云服务器一键部署清单（供部署给 Muse 团队使用）
│   ├── Dockerfile                      # 2 阶段构建单镜像（Node 构建 React dist → Python 3.12 + FFmpeg + Playwright Chromium 运行）
│   ├── docker-compose.server.yml       # PostgreSQL 17 + creator-studio + Caddy HTTPS
│   └── Caddyfile.example               # 反代配置（4GiB 请求体 + SSE flush_interval -1 + HTTPS）
│
└── scripts/
    ├── check-design-gates.mjs          # 静态扫描：0 <details>、检查禁用反模式
    ├── generate-tokens.mjs             # 从 specs/contracts/design-tokens.json 生成 packages/tokens/src/tokens.css
    └── export-openapi.py               # 离线导出 apps/api OpenAPI JSON 供前端生成 api-types.gen.ts
```

---

## 2. 模块边界与契约同步红线

1. **前后端强类型同步流**：
   - 任何后端 Pydantic Schema 或路由改动后，必须执行 `make gen-types`（离线跑 `scripts/export-openapi.py` → `openapi-typescript` 生成 `apps/web/src/lib/api-types.gen.ts`）；
   - 前端禁止直接手写 `fetch()` 或手动复制接口返回类型，统一通过 `api-client.ts` 与生成类型消费。
2. **后端垂直切片纪律**：
   - `app/modules/<A>` 只能调用 `app/modules/<B>/service.py`，**严禁**跨模块直接导入 `repo.py` 或绕过权限校验直查 `drive_connections` / `provider_credentials` / `mcp_tokens`。
   - 所有外部子进程（`ffmpeg`、`ffprobe`、`blender`）一律使用 `asyncio.create_subprocess_exec(bin, *args)`，**绝对禁止** `shell=True` 或字符串拼接命令。
3. **前端视觉、交互与反 GPT 说明书文案门禁（同步 `specs/DESIGN.md` & `.agents/rules/06-anti-gpt-copy.md`）**：
   - **0 原生 `<details>` / `<summary>`** 与 **0 GPT 说明书/免责体黑名单话术**（`scripts/check-design-gates.mjs` 静态扫描强制拦截）；
   - 全部样式色值/间距/圆角引用 `@creator-studio/tokens` 的 `var(--...)`；
   - 表单与设置页按钮必须 `width: fit-content`，严禁拉伸成通栏横条；
   - 按钮中文 ≤ 5 字、状态徽标 2–4 字、空态 1 短句 + 1 主动作、高影响确认仅在弹窗用 1 句话说明；
   - 四大创作台核心画布节点统一挂 `data-studio-node-id="<domain>:<entityId>:<nodeId>"`。

---

## 3. 顶层统一开发与门禁命令（`Makefile`）

GPT 每完成一张任务卡或一个 Phase，必须执行 `make check` 全绿方可提交：

```makefile
.PHONY: dev-db dev-api dev-web gen-types check test-api test-web gate-design

dev-db:
	docker compose up -d postgres

dev-api:
	cd apps/api && uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 4390

dev-web:
	pnpm --filter @creator-studio/web dev

gen-types:
	cd apps/api && uv run python ../../scripts/export-openapi.py > ../../apps/web/openapi.json
	pnpm --filter @creator-studio/web run gen:api-types

gate-design:
	node scripts/check-design-gates.mjs

check: gate-design
	cd apps/api && uv run ruff check . && uv run pyright
	pnpm --filter @creator-studio/web run typecheck && pnpm run lint

test-api:
	cd apps/api && uv run pytest -q

test-web:
	pnpm --filter @creator-studio/web test

test: test-api test-web
```

---

## 4. 安全与测试隔离约定

- 严禁触碰 `library/` 与 `.studio-local/`；
- 后端 Pytest 集成测试使用 `DATABASE_URL_TEST` + `tempfile.TemporaryDirectory()` 临时 CAS + `ENABLE_MOCK_PROVIDERS=true`；
- `structlog` 日志处理器必须全局脱敏 `authorization`、`cookie`、`token`、`secret`、`api_key`、`password` 字段。
