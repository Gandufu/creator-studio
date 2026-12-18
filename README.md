# Creator Studio v5.0（Figma 形态跨模态 AI 创作与资产平台）

当前可运行的是[浏览器交互原型](prototype/README.md)。图像创作台按作品组织画布、生成记录、选片与定稿。图库可按风格汇集外部帖子、导入图组和成品。角色卡、白模与服装独立管理。每张成图按人物保存三类档案 ID，支持按搭配续作。AI 任务包可只打包指定的变更。正式应用、服务端存储、模型调用、Google Drive 与 MCP 接入按[实施路线图](specs/03-implementation/roadmap.md)推进。

## 快速体验

在仓库根目录执行以下命令，然后用 Chrome 打开[创作台作品示例](http://localhost:4409/?route=img-studio&work=recent&sample=archive&theme=dark)、[组图编排](http://localhost:4409/?route=img-studio&work=series&theme=dark)、[成品画板](http://localhost:4409/?route=img-studio&work=board&theme=dark)或[连线画布](http://localhost:4409/?route=img-studio&work=wire&theme=dark)。

```bash
python3 -m http.server 4409 --bind 127.0.0.1 --directory prototype
```

[用「花间纪」体验组图编排](prototype/README.md) · [图像创作规格](specs/02-modules/03-creative-studio.md) · [组图创作与风格复用](specs/02-modules/03-image-series.md) · [验收清单](specs/03-implementation/acceptance-checklist.md)

## 正式产品目标与技术栈（B/S 架构）

- **产品形态（对标 Figma + Figma MCP）**：
  - 浏览器打开即用（支持本机自用 `APP_MODE=local` 与单台云服务器团队部署 `APP_MODE=server`，如供 Muse 使用），在网页内一站式完成四大场景创作，并全局查看**所有相关项目、跨模态任务进度看板与资料空间资产**；
  - 给外部 AI（Muse / Antigravity / Codex / Claude Code / Cursor）使用时，统一通过标准 **MCP v3 服务（Streamable HTTP `/mcp` + Stdio）** 接入，读取项目列表/进度、资料空间与画布实时选区（`data-studio-node-id`）并按 Tier 0–3 分级权限调用能力。
- **锁定生产技术栈（生态最优、单语言后端）**：
  - **浏览器前端（`apps/web`）**：`TypeScript 5.8 + React 19 + Vite 6 + React Router 7 + TanStack Query + Zustand + Three.js + Tiptap`（由 FastAPI `/openapi.json` 自动生成强类型客户端）；
  - **统一后端（`apps/api`）**：`Python 3.12 + uv + FastAPI + SQLAlchemy 2 + Alembic + 官方 MCP Python SDK`（单语言覆盖 REST API、SSE、`/mcp`、6 端文档确定性编译、Google Drive 8MiB 分片同步、`FFmpeg` 剪辑与可选 `--extra gpu` 节点）；
  - **核心底座**：`PostgreSQL 17`（业务数据 + `FOR UPDATE SKIP LOCKED` 持久化任务队列 + 原子预算账本，零 Redis / 零 K8s）+ `BlobStorage`（默认 4GiB 流式 `local-cas`，预留 S3/R2）。

## 仓库目录结构

```text
creator-studio/
├── AGENTS.md                           # v5.0 工程与安全总宪章（所有开发必读第一文件）
├── .agents/                            # 6 条强制规则（含前后端规范 + 反 GPT 说明书文案红线）与 7 套领域技能（skills/）
├── specs/                              # 唯一产品、工程架构、设计系统与契约事实源
│   ├── DESIGN.md                       # 双主题 Design Tokens、四级容器与 data-studio-node-id 规范
│   ├── 00-overview/                    # 产品全景、平行双模 IA 与四层架构图
│   ├── 01-architecture/                # 工程架构总览与 ADR / Monorepo 目录规范 / PG17 29 表 DDL / API·SSE·MCP·.env 契约
│   ├── 01-design-system/               # 视觉基础、布局网格、组件与反模式清零规范
│   ├── 02-modules/                     # 项目管理 / 资料空间 / 4 大创作台 / MCP v3 / Drive / 系统治理
│   ├── 03-implementation/              # 6 阶段实施路线图、GPT/Codex 分阶段开发手册与交付验收总门禁
│   └── contracts/                      # 机器可读 JSON Schemas（design-tokens / project-spec / doc-ast-v1 / timeline-v2 / mcp-tools / catalog-manifest-v1）
└── prototype/                          # 零构建浏览器交互原型（Dark + Light 双主题）
```

## 给 GPT / Codex 开始开发的标准入口

开发前请按以下顺序阅读并严格按任务卡推进（每次会话执行 1–2 张任务卡，跑通 `make check && make test` 再继续）：
1. 总宪章与架构选型：[AGENTS.md](AGENTS.md) → [specs/01-architecture/01-system-architecture.md](specs/01-architecture/01-system-architecture.md)
2. 目录规范与编码门禁：[specs/01-architecture/02-monorepo-and-coding-standards.md](specs/01-architecture/02-monorepo-and-coding-standards.md)
3. 数据库与接口契约：[specs/01-architecture/03-database-schema.md](specs/01-architecture/03-database-schema.md) · [specs/01-architecture/04-api-and-worker-contracts.md](specs/01-architecture/04-api-and-worker-contracts.md) · `specs/contracts/*.json`
4. 逐阶段任务卡：[specs/03-implementation/gpt-execution-guide.md](specs/03-implementation/gpt-execution-guide.md)（从 `T0.1` 开始）
