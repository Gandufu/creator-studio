# 01 · 系统总体技术架构与工程决策录（ADR · v5.0）

> **产品与技术形态（Figma + Figma MCP 经典 B/S 架构）**：
> - **浏览器前端（`apps/web`）**：`TypeScript + React 19 + Vite 6`，浏览器即开即用（本机或云服务器部署），统一承载四大自由创作台，以及全局查看**所有相关项目、跨模态任务进度看板与多模态资料空间资产**；
> - **后端服务与 MCP 统一层（`apps/api`）**：`Python 3.12 + FastAPI + SQLAlchemy 2 + Alembic + 官方 MCP Python SDK`，**整个服务端收敛为单一语言 Python**——同时提供 REST API、SSE 实时推送、标准 **MCP Streamable HTTP（`/mcp`）**（供 Muse / Antigravity / Codex / Claude Code / Cursor 直接调用）、6 端文档确定性编译、Google Drive 8MiB 分片同步与多模态媒体编排；
> - **数据与部署底座**：**PostgreSQL 17 单核心依赖**（业务数据 + `FOR UPDATE SKIP LOCKED` 异步任务队列 + 原子预算账本），**不上 Rust、不拆 Redis/K8s/微服务**，一台普通云服务器 `docker compose up` 即可服务整个团队（如 Muse），未来接入 GPU 节点时同一份 Python 代码直接启 `--role=gpu` 即可解锁 ComfyUI / Whisper / Blender。

---

## 1. 技术栈锁定表（严禁随意更换主栈）

| 层次 | 锁定技术栈 | 最低版本 | 选型依据（生态最优解） |
| :--- | :--- | :--- | :--- |
| **浏览器前端 (`apps/web`)** | `TypeScript 5.8` + `React 19` + `Vite 6` + `React Router 7` + `TanStack Query 5` + `Zustand 5` + `Lucide React` | Node 22 / pnpm 10 / React 19 | 画布、Three.js (`three`)、Tiptap 富文本与多轨时间轴生态最强；与 `specs/DESIGN.md` 纯 CSS Variables 零耦合 |
| **前后端类型桥** | FastAPI 自动导出 `/openapi.json` → `openapi-typescript` + `openapi-fetch` | 最新稳定版 | 一行命令同步 100% 强类型前端 API 客户端，编译期 `tsc --noEmit` 拦截字段漂移 |
| **后端 API 与业务 (`apps/api`)** | `Python 3.12+` + `uv` + `FastAPI` + `Pydantic v2` + `Uvicorn` + `httpx` | Python 3.12 / FastAPI 0.115+ | AI、多模态、音频、3D 生态绝对中心；GPT 生成 FastAPI + Pydantic v2 代码准确率天花板 |
| **数据库与迁移** | `PostgreSQL 17` + `SQLAlchemy 2 (asyncpg)` + `Alembic` | PG 17 / SQLAlchemy 2.0+ | 全新 `0001_initial` 起步；原生支持 `JSONB`、`GIN`、`FOR UPDATE SKIP LOCKED` 与 `LISTEN/NOTIFY` |
| **异步任务队列** | PostgreSQL `studio_jobs` 表（`FOR UPDATE SKIP LOCKED`）+ `LISTEN/NOTIFY` | 内置于 PG 17 | **零 Redis 运维成本**；资产入库与任务入队同 ACID 事务提交，永不丢消息 |
| **MCP v3 开放服务** | 官方 `mcp` Python SDK（`FastMCP`）挂载于 `/mcp`（Streamable HTTP）+ 轻量 Stdio 入口 | 官方最新稳定版 | 一等官方生态，天然直读后端 Service 与 PostgreSQL；外部 AI（Muse 等）1 行 HTTPS 配置即连 |
| **6 端文档确定性编译** | `python-docx` + `python-pptx` + `openpyxl` + `jinja2` + `css-inline` + `playwright` (Python) | 全部 Python 原生 | 零模型费用、零额外 Node 后端服务，直接编译 Word / PPT / 动态公式 Excel / HTML / 公众号内联富文本 / 小红书 3:4 套图 |
| **音视频与 3D 处理** | 系统 `FFmpeg 7+`（`asyncio.create_subprocess_exec` 无 shell 拼接）+ `Pillow` + `trimesh` + `zipstream-ng` | FFmpeg 7+ | CPU 云服务器即可跑通多轨 NLE 合成、4GiB 流式 `.zip`、3D `.glb` 元数据解析与 VFX 序列帧拼图 |
| **可选 GPU 重算力扩展** | 同一 Python 代码库可选依赖组 `uv sync --extra gpu`（`ComfyUI` 桥 / `faster-whisper` / `librosa` / `Blender bpy`） | 可选挂载 | **不引入第二种后端语言**；普通无 GPU 云服务器优雅降级走云端商业 API，有 GPU 节点即插即用 |
| **代码质量与测试** | 前端：`Biome` + `Vitest` + `Playwright`；后端：`Ruff` + `Pyright/Mypy` + `Pytest (pytest-asyncio)` | 最新稳定版 | 统一门禁：前后端类型检查 + Lint + 0 `<details>` 设计门禁 + 单元/集成测试 |

---

## 2. B/S 系统部署拓扑（本机模式 vs 云服务器给 Muse 使用）

```mermaid
flowchart TB
  subgraph Client["客户端入口（Figma 形态）"]
    Browser["浏览器 Web App\n(TS + React 19 · 看项目/进度/资产/4大创作台)"]
    Agent["外部 AI Agent\n(Muse / Antigravity / Codex / Claude Code / Cursor)"]
  end

  subgraph Edge["云服务器反向代理（仅 APP_MODE=server）"]
    Proxy["Caddy / Nginx\nHTTPS TLS · 4GiB 上传体 · SSE 禁缓冲"]
  end

  subgraph Core["单机 / 云服务器 Docker Compose 核心栈（仅 2 个容器，零 Redis）"]
    App["creator-studio (Python 3.12 + Uvicorn + FFmpeg + Playwright)\n托管：React 静态前端 + /api/v1/* + /api/v1/events/stream SSE + /mcp Streamable HTTP\n内置：PG Job Runner · Drive 8MiB 分片同步 · 6 端文档编译 · FFmpeg NLE"]
    PG[("PostgreSQL 17\n业务数据 + studio_jobs 队列 + mcp_budget_ledger")]
    Blob[("BlobStorage\n默认本地/云盘卷 local-cas\n预留 S3 / R2 驱动")]
  end

  subgraph External["云端模型与网盘 API（CPU 云服务器即可 100% 跑通全闭环）"]
    CloudAI["Gemini / OpenAI / Flux / Veo 3.1 / Kling / Tripo / Meshy"]
    GDrive["Google Drive API v3\n(drive.file + Picker + 8MiB Resumable)"]
  end

  subgraph OptionalGPU["可选 GPU 节点（同份 Python 代码 --extra gpu）"]
    GpuWorker["creator-studio --role=gpu-worker\n消费 queue_lane='gpu'：ComfyUI · Faster-Whisper · Librosa · Headless Blender"]
  end

  Browser --> Proxy
  Agent -->|"标准 MCP Streamable HTTP /mcp\nAuthorization: Bearer"| Proxy
  Proxy --> App
  App <--> PG
  App <--> Blob
  App <--> CloudAI
  App <--> GDrive
  GpuWorker -.->|"拉取 PG queue_lane='gpu'\n可选挂载"| PG
```

---

## 3. 核心工程决策录（ADR）

### ADR-01：为什么选「React 19 (TS) 前端 + Python (FastAPI) 单语言后端」，不上 Rust / Java？
- **生态决定生产力**：本平台核心是 AI 多模态编排、MCP 服务、6 端办公/新媒体文档编译以及音视频/3D 管线。
  - **Python** 是 AI SDK、ComfyUI、Faster-Whisper、Librosa、Blender `bpy` 的原生主场，同时拥有官方一等 `mcp` SDK 与成熟的 `python-docx / python-pptx / openpyxl / css-inline / playwright` 文档生态——**整个后台彻底统一为 Python 1 种语言，零跨语言 Worker 胶水**；
  - **React 19 + TS** 在 Figma 式无限画布、Three.js 3D 视口、Tiptap 富文本与多轨时间轴上生态最强；通过 FastAPI 自动生成的 `/openapi.json` 自动生成 TS 客户端类型，实现 B/S 前后端强类型闭环；
  - **不选 Rust**：99% 耗时在外部 AI API、Drive 网络与 FFmpeg/Blender，接口 CPU 绝非瓶颈；Rust 缺 AI/文档/官方 MCP 一等生态且拖慢 GPT 开发节奏数倍；
  - **不选 Java**：JVM 常驻内存偏高、样板多，且做 AI/文档截图仍需外挂 Python 与 Playwright，沦为三语言混编。

### ADR-02：为什么用「模块化单体 + PostgreSQL 17 单核心依赖」，不做 Redis / K8s？
- 一台 4C8G / 8C16G 普通云服务器执行 `docker compose up` 即可稳定服务团队（如 Muse），仅 2 个容器（`postgres:17` + `creator-studio`）；
- PostgreSQL `studio_jobs` 配合 `SELECT ... FOR UPDATE SKIP LOCKED` 与 `LISTEN/NOTIFY` 实现持久化任务队列，资产落库与任务入队在**同一 ACID 事务**提交，省去 Redis 运维与双写不一致风险；
- 未来并发增大只需水平多起一个进程专跑队列消费（`APP_ROLE=worker`）或挂 GPU 节点跑 `APP_ROLE=gpu-worker`，业务代码零重写。

### ADR-03：为什么 `0001_initial` 第一天就带 `workspace_id` + 双运行模式（`APP_MODE=local | server`）？
- 所有业务表从首份 Alembic 迁移起即带 `workspace_id` 字段与联合索引，配套 `workspaces`、`users`、`workspace_members (owner|admin|editor|viewer)`、`sessions`；
- **`APP_MODE=local`**（仅监听 `127.0.0.1`）：自动初始化默认 `Default Workspace` 与本机 Owner，免配登录即可单机开箱；
- **`APP_MODE=server`**（云服务器/Muse 团队生产模式）：**强制登录鉴权**（Email+Argon2id 或 Google OAuth，`HttpOnly + Secure + SameSite=Lax` Cookie Session），所有接口与 MCP 严格按 `workspace_id` 隔离；公开灵感馆 `/gallery` 仅暴露已公开工作区内 `status='published'` 的只读内容。

### ADR-04：存储抽象层 `BlobStorage`（`local-cas` ↔ `s3`）与 4GiB 零内存爆炸流式 IO
- 统一在 `apps/api/app/lib/storage/base.py` 抽象 `BlobStorage` Protocol：
  - `put_stream(async_iter)`：按 1 MiB 分块异步落盘临时文件并同步计算 SHA-256，原子 `os.replace` 入 `<CAS_ROOT>/<h[0:2]>/<h[2:4]>/<sha256>`；
  - `iter_range(key, start, end)`：支持 HTTP `Range` 视频逐帧拖拽与 4GiB 零拷贝流式下载；
  - `S3BlobStorage`（`STORAGE_DRIVER=s3`）：支持平滑切 Cloudflare R2 / AWS S3 / 阿里云 OSS / MinIO 并开启预签名直链。
- 严禁读取、修改、复制或删除本地遗留目录 `library/` 与 `.studio-local/`；开发和测试一律使用独立临时目录。

### ADR-05：云端安全、Figma MCP 远程接入与零费用 Mock 门禁
- **凭据加密**：模型 API Key（`provider_credentials`）与 Google OAuth `client_secret` / `refresh_token`（`drive_connections`）统一经 `cryptography` `AESGCM`（`APP_ENCRYPTION_KEY` 32 字节密钥）加密存储（格式 `v1:<iv>:<tag>:<ciphertext>`），API 永远只返回掩码；
- **Google OAuth 动态回调**：回调地址为 `${PUBLIC_BASE_URL}/api/v1/drive/oauth/callback`，自动适配本机回环与云服务器 HTTPS；
- **Figma MCP 模式远程接入与 `space_download_local` 防穿透**：
  - 外部 AI（如 Muse / Antigravity / Codex / Claude Code / Cursor）只需配置 1 段远程 **Streamable HTTP (`https://<host>/mcp` + Bearer Token)** 即可读取项目列表与进度、资产空间、画布选区并调用分级 Tools；
  - `APP_MODE=server` 下**严禁写服务器本地磁盘**，`space_download_local` 统一返回 **5 分钟有效的一次性 HMAC 签名下载直链 + SHA-256 + 建议相对路径**；仅在 `APP_MODE=local` 且通过 `realpath` 命中 `ALLOWED_DOWNLOAD_ROOTS` 白名单时允许本机直写；
- **零费用开发测试（`ENABLE_MOCK_PROVIDERS=true`）**：所有付费模型与 Drive API 均内置确定性 Mock 替身（返回真实可读 PNG / 短 MP4 / 样例 GLB / 模拟 Drive 回执），保障 GPT 开发与 CI 零费用跑通 100% E2E 闭环。
