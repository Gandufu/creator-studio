# Rule 05 · Frontend & Backend Engineering Standards（前后端硬编码规范）

> 本规则强制约束 `apps/web`（React 19 + TypeScript）与 `apps/api`（Python 3.12 + FastAPI + PostgreSQL 17）的实现质量，配合 `specs/01-architecture/02-monorepo-and-coding-standards.md` 执行。

---

## 一、主技术栈锁定（严禁私自替换）

- **前端**：`TypeScript 5.8 + React 19 + Vite 6 + React Router 7 + TanStack Query 5 + Zustand 5 + Lucide React`（Three.js / Tiptap 按路由懒加载）。
- **后端**：`Python 3.12 + uv + FastAPI + Pydantic v2 + SQLAlchemy 2 (asyncpg) + Alembic + PostgreSQL 17（后续 MCP 沿用官方 Python SDK）`。
- **禁止擅自引入**：Next.js、Vue、Nuxt、Node 独立业务后端、Rust、Java、Redis、Celery、Kafka、SQLite、Prisma/Drizzle 等非锁定栈组件。

---

## 二、后端硬红线（`apps/api`）

1. **垂直切片边界**：`app/modules/<A>` 只能调用 `app/modules/<B>/service.py`，严禁跨模块直引 `repo.py` 或绕过权限校验直查敏感表（`provider_credentials` / `drive_connections` / `mcp_tokens`）。
2. **多工作区强隔离**：所有业务表查询与写入必须显式带 `workspace_id` 条件；跨工作区访问统一返回 `404 NOT_FOUND` 防止 ID 枚举；`APP_MODE=server` 下严禁跳过登录鉴权。
3. **4 GiB 全程流式 IO（严禁 `await file.read()` 全量进内存）**：上传、在线预览（支持 `Range` 字节头）、Google Drive 8 MiB 分片同步与 `zipstream-ng` 整包 `.zip` 导出必须全程异步分块流式处理。
4. **子进程零注入**：调用 `ffmpeg`、`ffprobe`、`blender` 一律使用 `asyncio.create_subprocess_exec(bin_path, *args)`，**严禁** `shell=True`、`os.system` 或字符串拼接命令。
5. **凭据加密与日志脱敏**：外部 API Key 与 Google OAuth Secret/Refresh Token 统一经 `AES-256-GCM` 密文落库，MCP Token 仅存 SHA-256 哈希；`structlog` 全局脱敏 `authorization / cookie / token / secret / api_key / password`。
6. **契约同步**：修改任何 FastAPI 路由或 Pydantic Schema 后，必须运行 `make gen-types` 同步更新前端 `apps/web/src/lib/api-types.gen.ts`，严禁前后端字段漂移。
7. **门禁全绿**：提交前必须通过 `ruff check .`、`pyright` 与隔离 `pytest`（使用 `DATABASE_URL_TEST` + 临时目录 + `ENABLE_MOCK_PROVIDERS=true`）。

---

## 三、前端硬红线（`apps/web`）

1. **严格 TypeScript**：`strict: true` + `noUncheckedIndexedAccess: true`，禁止使用 `any` 和 `@ts-ignore`；未知外部数据用运行时守卫收窄。
2. **统一强类型 API 层**：业务组件严禁手写裸 `fetch("/api/...")` 或手工拷贝后端类型，必须经 `src/lib/api-client.ts`（`openapi-fetch`）+ TanStack Query 消费；实时任务/同步事件统一经 `src/lib/sse-client.ts` 驱动缓存失效或增量更新。
3. **Design Tokens 唯一来源**：样式必须引用 `@creator-studio/tokens` 的 CSS Variables（`var(--bg-*)` / `var(--text-*)` / `var(--border-*)` / `var(--accent)`），严禁在组件样式里写死大量裸 Hex 色值破坏 Dark/Light 双主题。
4. **画布节点可寻址**：图像创作所有可交互核心元素必须绑定 `data-studio-node-id="<studio>:<entityId>:<nodeType>-<key>"`，首期保留本地选区，MCP 模块启用后通过 `selection-bridge.ts` 200ms 防抖上报至 `PUT /api/v1/mcp/selection`。
5. **反模式清零**：严格遵守 `02-design-system.md`（0 `<details>`、按钮内容定宽、零占位批量条、弹窗 `1+2+···`）与 `06-anti-gpt-copy.md`（零说明书/免责体废话）。
6. **门禁全绿**：提交前必须通过 `pnpm run typecheck`、`pnpm run lint`（Biome）与 `node scripts/check-design-gates.mjs`。
