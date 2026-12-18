# 01 · 产品全景、源码级底座盘点与四层架构闭环（v5.0）

> 当前可运行范围见[图像原型指南](../../prototype/README.md)。下文描述正式产品目标。

> **核心定位**：面向真实长期生产的**平行双模跨模态 AI 创作与资产平台**——既支持从「项目管理」发起规范化跨模态任务与品牌/角色锁定，也支持随时单开四大自由创作场景即兴生产；全部产物以本机流式 CAS 为权威热库并默认镜像至 Google Drive 标准目录树，在「资料空间」内实现多模态在线检视、跨场景一键复用与双通道本地下载，并通过标准化 MCP v3 与 `SKILL.md` 生态暴露给外部 AI Agent 协同接管。

---

## 1. 四层产品架构锚点

![Creator Studio 四层产品架构](product-architecture.svg)

---

## 2. 平行双模工作流闭环总览

```mermaid
flowchart LR
  subgraph Entry["双模入口（无强绑定摩擦）"]
    M1["模式 A · 自由创作\n默认挂载 ⚡ 01_Quick_Drafts"]
    M2["模式 B · 项目驱动\n顶栏切换 📁 具体项目 / 看板直达"]
  end

  subgraph Studios["四大自由创作场景（可随时单开与互推）"]
    S1["01 图像合成\n肖像/白模/服装/蒙版 → 定妆与三视图"]
    S2["02 视频剪辑\n首尾帧/延展/文本剪辑/多轨 NLE"]
    S3["03 文档与排版\nDocAST 一键编译 6 端 + 公众号/小红书"]
    S4["04 游戏 3D 与特效\n3D 重拓扑绑骨 / VFX / 2D 像素 / 预演"]
  end

  subgraph Hub["资产总线与外部 Agent 生态"]
    SP["资料空间 (Asset Space)\n全局复用库 · 草稿箱 · 项目资料\n多模态在线 Inspector · 双通道本地下载"]
    INSP["灵感与提示词\n多图拆解 · 纯提示词 · X 采集 · 公开灵感馆"]
    GD["Google Drive 标准目录树\n本机 CAS 权威 + 8MiB 分片同步 + SHA-256"]
    MCP["MCP v3 & Skills 中心\n3 Resources · 实时选区 · 分级预算 · 4 SKILL.md"]
  end

  Entry --> Studios
  INSP -->|"原词配方 / 参考入槽"| Studios
  Studios -->|"10ms 入库 + 版本堆叠 + 血缘"| SP
  SP -->|"一键推入 4 大场景复用"| Studios
  SP <-->|"标准目录树镜像 & Picker"| GD
  SP -->|"单文件多格式 / 批量流式 .zip"| Local["本地磁盘 / Unity·UE5 工程"]
  MCP <-->|"Resources + 分级 Tools"| SP
  MCP <-->|"data-studio-node-id 选区桥"| Studios
```

---

## 3. 核心生产级底座重构要点

本架构直接面向真实生产级全栈实现，围绕以下 4 项核心底座设计：

| 层次 | 目标生产技术底座 | 关键架构设计 |
| :--- | :--- | :--- |
| **数据与空间** | PostgreSQL 17 + SQLAlchemy 2 / Alembic 迁移（`0001_initial` 起步）、多工作区隔离（`workspace_id`）、不可变版本堆叠与跨空间血缘 | 统一 `spaces` 容器内置 `00_Global_Assets`（全局公共库）与 `01_Quick_Drafts`（自由草稿箱），解除同项目引用死锁并支持多版本堆叠 `stack_id`；单机到云服务器（团队模式）零表结构返工 |
| **存储与云盘** | `BlobStorage` 抽象层（默认流式 4GiB `local-cas` 卷，可平滑切 S3/R2）+ Google Drive `drive.file` 最小权限 + Google Picker | 8MiB 分片 Resumable Upload、自动维护标准项目目录树、5s 防抖 `.project_manifest.json` 与单文件多格式/流式 `.zip` 本地直下 |
| **四大创作台** | React 19 (TS) 前端 + Python 3.12 (FastAPI) 单语言后端 + `studio_jobs` PG 队列/SSE + 可选 `--extra gpu` 扩展 | 服务端全统一 Python：内置 6 端文档编译器（`python-docx`/`python-pptx`/`openpyxl`/`css-inline`/`playwright`）、`FFmpeg` NLE 与 `trimesh`；商业 API 保障无 GPU 云服务器全闭环；有显卡节点同一代码直接解锁 ComfyUI/Whisper/Blender |
| **MCP 与安全** | 官方 Python `mcp` SDK（Streamable HTTP `/mcp` + Stdio）+ 4 套官方 `SKILL.md` + `AES-256-GCM` 凭据库 | Figma MCP 形态：暴露 4 类实时 Resources（项目列表/项目设定进度/资料空间/画布选区 `data-studio-node-id`）、Tier 0–3 分级权限、`mcp_budget_ledger` 原子防烧钱账本与云端签名直链下载 |

---

## 4. CS-01 至 CS-17 需求覆盖追踪（100% 闭环，零遗漏）

| 需求编号 | 核心要求 | v5.0 UI 与模块归属 | 对应 Spec |
| :--- | :--- | :--- | :--- |
| CS-01, CS-10 | 跨平台本机运行、数据程序分离、旧库只读迁移与校验 | 系统设置 → 数据核验 / 原工作台资料 | [06-settings-and-governance.md](../02-modules/06-settings-and-governance.md) |
| CS-02, CS-06 | 全局搜索 `⌘K`、跨模态任务看板与统一 SSE 异步队列 | 顶栏总线 + 项目管理 | [01-home-and-projects.md](../02-modules/01-home-and-projects.md) |
| CS-03, CS-05 | 自由草稿/项目双模、不可变版本堆叠、血缘与局部派生 | 顶栏切换器 + 项目管理 + 资料空间 | [01-home-and-projects.md](../02-modules/01-home-and-projects.md) |
| CS-04, CS-08 | 多模态资产库、人像/服装/白模分面参考、版权状态机、引用追溯 | 资料空间 + 灵感与提示词 + 公开灵感馆 | [02-assets-and-inspiration.md](../02-modules/02-assets-and-inspiration.md) |
| CS-07 | 模型与本机引擎连接、MCP v3 Resources/分级 Tools/预算账本/Skills | MCP & Skills 中心 + 设置 → 模型连接 | [04-mcp-collaboration.md](../02-modules/04-mcp-collaboration.md) |
| CS-09 | Google Drive OAuth/标准目录树/SHA-256 核验 + 单文件/整包本地直下 | 顶栏 Drive 胶囊 + 资料空间 + 设置 → 云盘 | [05-google-drive-delivery.md](../02-modules/05-google-drive-delivery.md) |
| CS-11, CS-17 | 统一 `DocAST v1` 编译 6 端（Word/PPT/Excel/HTML/公众号/小红书）+ 渠道发布与复盘 | 文档与排版 + 项目管理 → 渠道复盘 | [03-creative-studio.md](../02-modules/03-creative-studio.md) |
| CS-12, CS-13 | 图像连线与快捷创作、三视图、成品画板、版本与审片 + 视频首尾帧/延展/文本剪辑/多轨 NLE | 图像合成 + 视频剪辑 | [03-creative-studio.md](../02-modules/03-creative-studio.md) |
| CS-14, CS-15, CS-16 | 游戏 3D 重拓扑绑骨 + Alpha VFX 序列帧 + 2D 像素骨骼 + 3D 构图布光预演 | 游戏 3D 与特效（4 分段子模式） | [03-creative-studio.md](../02-modules/03-creative-studio.md) |
