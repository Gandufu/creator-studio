---
name: backend-fastapi-pg
description: 开发与维护 Creator Studio 的 Python 3.12 + FastAPI + SQLAlchemy 2 + Alembic + PostgreSQL 17 + 官方 MCP Python SDK 后端服务、流式 CAS 存储、PG 任务队列、6 端文档编译器与 FFmpeg 媒体管线。修改 apps/api/ 时必须加载。
---

# Backend FastAPI & PostgreSQL 17 Skill

## 权威事实源（动手前必读）

- 系统架构与 ADR：`specs/01-architecture/01-system-architecture.md`
- 目录结构与编码规范：`specs/01-architecture/02-monorepo-and-coding-standards.md`
- 图像首期数据模型与建表 SQL：`specs/01-architecture/03-database-schema.md`
- 首期 REST API / MCP / Drive / SSE / `.env` 契约：`specs/01-architecture/04-api-and-worker-contracts.md`
- 硬规则：`.agents/rules/03-security-boundaries.md`、`.agents/rules/05-frontend-backend-standards.md`

---

## 核心开发纪律

1. **垂直切片与强类型契约**：
   - 每个业务模块位于 `apps/api/app/modules/<domain>/`，固定拆为 `router.py`（入参出参 Pydantic 绑定与权限依赖）、`service.py`（业务规则、事务边界、跨模块编排）与 `repo.py`（SQLAlchemy 2 查询）。
   - 严禁跨模块 import 其他模块的 `repo.py`；严禁跳过 `workspace_id` 过滤。
   - 统一使用 `AppError(code, message, http_status, details)` 输出标准 `{ "error": { ... } }` 信封。
2. **双运行模式鉴权（`APP_MODE=local | server`）**：
   - `local`（仅绑 `127.0.0.1`）：自动加载默认 `Default Workspace` 与本机 Owner 上下文；
   - `server`（云服务器给 Muse 使用）：强制校验 `HttpOnly + Secure + SameSite=Lax` Cookie Session 或 `/mcp` 的 `Authorization: Bearer cs_pat_...`；未登录必须返回 `401`。
   - 永久人工边界（改版权、公开入馆、签发/撤销 MCP Token、开关 Drive 自动同步、断开 Drive）必须显式检查 `actor_type == "user"`，命中 `mcp_token` 直接返回 `403 HUMAN_CONFIRMATION_REQUIRED`。
3. **4 GiB 流式存储与零内存爆炸**：
   - 上传文件通过 `UploadFile` 逐 1 MiB 异步读入 `BlobStorage.put_stream()`，边写临时文件边更新 `hashlib.sha256()`，完成后原子 `os.replace` 入 CAS；严禁 `await file.read()`。
   - 预览流支持 HTTP `Range`（`206 Partial Content`）与 `ETag: "<sha256>"`；整包 `.zip` 导出使用 `zipstream-ng` 边读边压流式返回。
4. **PostgreSQL 17 `SKIP LOCKED` 队列与原子预算账本**：
   - 入队与资产/业务记录必须在同一数据库事务内提交，提交后 `NOTIFY studio_job_ready`。
   - 消费者严格使用 `SELECT ... FROM studio_jobs WHERE status IN ('queued','retrying') AND queue_lane = :lane AND run_after <= now() ORDER BY priority, created_at FOR UPDATE SKIP LOCKED LIMIT :batch`。
   - 图像付费运行按 `image_runs` 加锁，用 `model_attempts` 预留和核对实扣。未决调用不重派。
   - 首期 MCP Tier 2 付费执行先对 `mcp_tokens` 执行 `SELECT ... FOR UPDATE`，校验当日 `mcp_budget_ledger` 汇总金额与次数未超硬顶，再插入带唯一约束 `UNIQUE (workspace_id, token_id, idempotency_ref)` 的预算关联和 `model_attempts` 预留，保持单一计费来源。
5. **外部子进程与加解密安全**：
   - 调用 `ffmpeg` / `ffprobe` / `blender` 一律 `asyncio.create_subprocess_exec(...)`，严禁 `shell=True`。
   - 所有密文使用 `app/core/crypto.py` 的 `AESGCM`（`v1:<iv>:<tag>:<ciphertext>`）；`structlog` 自动脱敏敏感键。
6. **Mock 替身与必跑验收**：
   - 所有外部付费 Provider 与 Google Drive 均通过 `ProviderRegistry` 在 `ENABLE_MOCK_PROVIDERS=true` 下返回真实可读样例产物（PNG / MP4 / GLB / Drive 回执）。
   - 任何路由或 Schema 变更后必须执行：`make gen-types && cd apps/api && uv run ruff check . && uv run pyright && uv run pytest -q`。
