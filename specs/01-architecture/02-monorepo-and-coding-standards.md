# 02 · Monorepo 与工程规范

## 当前与目标目录

正式工程按 [T0 至 T4](../03-implementation/gpt-execution-guide.md) 分层实现。`specs/` 定义行为契约，`.agents/` 保存工程规则。`prototype/` 保留零构建交互基准。

| 目标路径 | 职责 |
|---|---|
| `apps/web/src/app/` | 路由、登录态、主题、工作区、统一外壳 |
| `apps/web/src/features/{records,creation,materials,gallery}/` | AI创作记录、手动创作、三库选材、成品与复用 |
| `apps/web/src/lib/` | `api-client.ts`、`api-types.gen.ts`、`sse-client.ts` 与选区桥 |
| `apps/api/app/core/` | 配置、日志脱敏、认证、数据库、加密、错误信封 |
| `apps/api/app/modules/{auth,assets,materials,creation,jobs,review,gallery,mcp,drive}/` | 按领域划分路由、业务事务、数据库访问与模型 |
| `apps/api/app/{storage,providers,workers}/` | 流式 CAS、真实与替身模型适配、PG 队列、回执核对 |
| `apps/api/alembic/versions/` | 迁移按序提交，首个迁移须与[空库基线](0001_initial.sql)等价，含组合外键、部分索引、函数和触发器 |
| `packages/skills/image-creation/` | 可安装图像 Skill、示例、规则版本、客户端配置模板和回归样本 |
| `packages/tokens/`、`scripts/` | 生成 CSS 变量与 TS 常量、契约检查、设计门禁与浏览器验收 |

## 开发约定

- Node 22、pnpm 10、Biome、Vitest 和 Playwright。TypeScript 开启 `strict` 和 `noUncheckedIndexedAccess`，禁止 `any` 和 `@ts-ignore`。路由承载可分享状态，TanStack Query 管理服务数据，Zustand 仅保存编辑态、选择和查看位置。
- Python 3.12、uv、FastAPI 0.115+、Uvicorn、Pydantic 2、SQLAlchemy 2 async、asyncpg、Alembic、官方 MCP Python SDK、httpx、Pillow、zipstream-ng、structlog。检查使用 Ruff、Pyright、pytest。禁止额外服务端语言或更换数据库、队列栈。
- 领域目录拆分 `router.py`、`service.py`、`repo.py`、`schemas.py` 和 `models.py`。路由验证用户和输入，服务定义事务与授权，仓储显式传入工作区。跨领域仅调用对方服务。统一 `AppError`，密钥、Cookie 和临时下载地址不进日志。
- OpenAPI 由 FastAPI 导出。`make gen-types` 通过 openapi-typescript 生成类型，组件只经 openapi-fetch 客户端和 Query 使用。REST 或 Pydantic 变化必须同步生成与检查差异。照片计划以[机器契约](../contracts/image-plan-v1.schema.json)验证跨端数据。[MCP 调用参数](../contracts/mcp-tools.schema.json)与照片计划共同验证，外部客户端与网页共用领域服务。仅首期契约参与生成。
- 文件使用异步分块传输。调用外部程序使用 `asyncio.create_subprocess_exec` 和独立参数，禁止拼接 shell。测试替身通过提供商注册表替换，不得依赖个人文件或云端凭据。
- [视觉规范](../DESIGN.md)和[设计变量](../contracts/design-tokens.json)约束页面。共用按钮、弹窗、列表、分页、图片查看器和选图器，核心节点可寻址。原型代码只提供交互基准。

## 校验入口

T0 建立 `Makefile`、pnpm 工作区、Python 依赖锁、PostgreSQL 17 隔离测试环境与无密钥的 `.env.example`。工程变更执行 `make gen-types`、`make check`、`make test`。仅更新规格时验证 Markdown 路径、JSON Schema、SVG 和 [SQL 用例](verify-image-schema.sql)。具体完成条件见[验收清单](../03-implementation/acceptance-checklist.md)。
