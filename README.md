# Creator Studio

首期交付 **图像创作、MCP 与图像 Skills、Google Drive 默认存储**。人工操作与外部 AI 共用同一套素材、生成记录和成品。创作者在 **AI创作台** 查看记录或新建照片，在 **人像颜值库、动作姿势库、服装穿搭库** 选材，在 **成品组图库** 管理通过的作品和导入的参考图。

[MCP 与 Skills](specs/02-modules/04-mcp-collaboration.md) · [Google Drive](specs/02-modules/05-google-drive-delivery.md) · [产品需求](specs/00-overview/01-product-vision.md) · [页面与原型](specs/00-overview/02-information-architecture.md) · [开发顺序](specs/03-implementation/roadmap.md) · [验收清单](specs/03-implementation/acceptance-checklist.md)

![首期图像创作架构](specs/00-overview/product-architecture.svg)

## 启动正式服务

依赖 Node 22、pnpm 10、Python 3.12、uv 和 PostgreSQL 17。在仓库根目录运行 `make install`。首次运行按 [.env.example](.env.example) 配置根目录 `.env`，也可由进程环境注入。

- `DATABASE_URL` 指向已创建的独立空库，采用 `postgresql://` 格式。`CAS_ROOT` 指向仓库外可写的绝对目录。云盘校验完成前保留缓存。
- `APP_ENCRYPTION_KEY` 和 `APP_SIGNING_SECRET` 各使用独立的 32 字节随机值，按 64 位十六进制保存。更换前安排凭据迁移。
- `ENABLE_MOCK_PROVIDERS=false` 启用 Harness、Studio 模型配置与真实 Google Drive。`true` 限隔离环境，提供 Harness、测试拼图和云盘替身。两种环境分库、分目录。测试拼图不能入库。

```sh
make migrate
make dev
```

`make dev` 构建网页，启动 FastAPI、MCP 和任务消费者。之后可用 `make serve` 运行已构建版本。开发前端时可另开 `pnpm dev`。服务器部署使用 `APP_MODE=server` 和 HTTPS 公开地址，先在 `apps/api` 下运行 `uv run --frozen python -m app.cli init-owner --email <邮箱> --workspace <名称>`，按提示设置密码。其他环境配置见[接口和运行参数](specs/01-architecture/04-api-and-worker-contracts.md)。

## 出图与审片

打开 [AI创作台](http://127.0.0.1:4390/studio/image)，从右上角「新增」选择人像、穿搭、动作和参考图。留空交给模型，组图可先试拍任一张。手动和外部 AI 生成的照片都在这里审片，按组通过后进入[成品组图库](http://127.0.0.1:4390/studio/image/gallery)。

- **Harness 出图**　在 [MCP 与设置](http://127.0.0.1:4390/settings/mcp) 下载 [Skill 安装包](http://127.0.0.1:4390/api/v1/mcp/skill)，按[客户端配置](packages/skills/image-creation/references/clients.md)接入。AI 直接通过 MCP 领取参考图和提示词，调用宿主的生图能力并回传。网页选「Harness 回传」后可复制交接指令。此路径无需 Studio 模型密钥。
- **Studio 出图**　Owner 在[图像模型](http://127.0.0.1:4390/settings/models)选择 OpenAI 或 Gemini，保存密钥、币种和单张上限。提交收费任务前核对张数、模型和金额。外部 AI 默认提交提案。
- **云盘**　在 [Google Drive](http://127.0.0.1:4390/admin/drive) 配置应用、授权账号、指定目录并开启自动保存。上传原图和成功版本随即进入同步队列。批准入库后追加成品清单。断线恢复只重传文件。

## 验收

使用与运行库分开的 `DATABASE_URL_TEST`，库名包含 `test`。向测试进程提供两条数据库地址及 `ENABLE_MOCK_PROVIDERS=true`。`make gen-types` 同步 API 和设计变量，`make check` 校验契约与静态规范，`make test` 执行工程门禁。安装 Google Chrome 后执行 `make build`、`make ui-test`，后台浏览器连接独立服务。截图默认输出到 `test-results/screens`。

测试环境可选用 `node scripts/demo.mjs` 初始化空素材库和示例相册。仅从原型内置样例读取，要求本机隔离库、测试模式且尚未连接云盘。详见[首期验收记录](specs/03-implementation/image-delivery.md)。

## 运行原型

```bash
python3 -m http.server 4409 --bind 127.0.0.1 --directory prototype
```

打开 [AI创作台](http://localhost:4409/?route=img-studio&work=recent&theme=dark) 或 [直接体验三组六张](http://localhost:4409/?route=img-studio&work=create&sample=three-sets&theme=dark)。[原型说明](prototype/README.md)列出示例、截图与本地保存范围。

静态原型的样片和浏览器状态与正式服务分开。其他原型页面不进入本期应用。

## 工程入口

技术框架沿用 TypeScript、React 19、Vite 6、Python 3.12、FastAPI、SQLAlchemy 2、Alembic 和 PostgreSQL 17。保留 `APP_MODE=local|server`、流式 CAS 和 PG 任务队列。FastAPI 内挂载官方 Python SDK 的 `/mcp`。云盘授权开启后，上传、试拍、回传和每张生成版本均自动进 Drive。审核决定是否进入成品组图库。

1. [仓库约定](AGENTS.md)与[架构决策](specs/01-architecture/01-system-architecture.md)
2. [素材](specs/02-modules/01-image-materials.md)、[照片创作](specs/02-modules/03-creative-studio.md)、[组图与提示词](specs/02-modules/03-image-series.md)、[记录与图库](specs/02-modules/02-image-review.md)
3. [表结构与验证](specs/01-architecture/03-database-schema.md)、[接口与队列](specs/01-architecture/04-api-and-worker-contracts.md)、[设计规范](specs/DESIGN.md)
4. [工程目录](specs/01-architecture/02-monorepo-and-coding-standards.md)、[实施任务](specs/03-implementation/gpt-execution-guide.md)、[延期范围](specs/03-implementation/deferred.md)
