# Creator Studio v5.0 生产级全栈实施路线图（Spec-Driven Roadmap）

> **当前已完成阶段**：架构深度审计 + v5.0 全套 `specs/` 与 [specs/DESIGN.md](../DESIGN.md) 事实源统一 + [prototype/index.html](../../prototype/index.html) 平行双模全联动高保真原型。
> 后续全栈编码严格按以下 **6 个可验证交付阶段** 推进，严禁跳过验收门禁或触碰 `library/` 与 `.studio-local/`。

---

## Phase 0 · 事实源锁定与生产 Monorepo 骨架搭建
- 确认 v5.0 `specs/` 与高保真 `prototype/` 评审定稿；
- 建立根工作区：`apps/api`（Java 25 + Spring Boot 4.2 + PostgreSQL + Flyway 核心服务端）、`apps/web`（React 19 + TS + Vite + `packages/tokens` 基础组件库）、`apps/mcp`、`packages/schemas`、`packages/skills`、`workers/`；
- **验收**：隔离 PG 库跑通基础表结构与单测；`apps/web` 基础原语（0 `<details>`、按钮防拉伸、Light/Dark 双主题）构建全绿。

## Phase 1 · Flyway `V29`–`V33` 数据总线 + 4GiB 流式 CAS + Google Drive 标准目录树 + 双通道下载
- 落地数据库增量迁移：`V29`（统一 Space + `00_Global_Assets` / `01_Quick_Drafts` + `project.spec`）、`V30`（多模态 MIME / 版本堆叠 `stack_id` / `derivatives` / `lineage` / 跨空间引用）、`V31`（跨模态任务看板 `project_task`）、`V32`（`drive_folder_map` 目录树映射与断点续传）、`V33`（MCP 分级权限与 `mcp_budget_ledger` 原子账本）；
- 重构 `MediaStore.java` 为 `4 GiB` 流式落盘与零拷贝读取；
- 落地 `workers/drive-sync/`（替换 base64 OOM 路径为 8MiB 分片 Resumable Upload、自动建树、5s 防抖 `.project_manifest.json`、Google Picker 导入）；
- 落地单文件多格式直下端点与 Java `ZipOutputStream` 流式整包 `.zip` 导出。

## Phase 2 · 平行双模壳、项目管理看板、多模态资料空间与灵感库
- 落地 `apps/web` 平行主侧栏 + 顶栏双模上下文切换器（`⚡ 自由草稿箱 ⇄ 📁 项目空间`）+ Drive 目录树弹窗 + 全局资料空间滑出抽屉 + `⌘K`；
- 落地项目管理（Linear 跨模态看板 + Frame.io 审阅态 + 项目设定锁 + 渠道复盘）；
- 落地多模态资料空间（Playbook 网格 + 版本堆叠 + Frame Set 分面 + 版权状态机 + 在线多模态 Inspector [图/视频/文档/Three.js 3D/VFX 序列帧] + 双通道本地下载 + 推入场景）与灵感/纯提示词/公开灵感馆。

## Phase 3 · 场景 1 图像合成双路由 + 场景 3 `DocAST v1` 6 端编译实机闭环
- 图像合成：4 卡槽 + 无限画布/卷帘对比/蒙版 + `ImageGateway` 多图商业 API（Gemini/OpenAI/Flux）与 `workers/comfy-router`（ControlNet/FaceID/VTON/抠图/T-Pose 三视图模板）；
- 文档与排版：Tiptap/BlockNote 块编辑器 + 零费用确定性微服务 `workers/doc-compiler`（`docx` / `pptxgenjs` / `exceljs` 动态公式 / 单文件 HTML / `juice` 公众号白名单内联富文本 / `playwright-core` 小红书 3:4 PNG 套图包）。

## Phase 4 · 场景 2 视频 NLE + 场景 4 游戏 3D / VFX / 2D 像素实机闭环
- 视频剪辑：首尾帧/延展 Video Provider（Veo/Kling/Wan）+ `workers/media-analysis`（Faster-Whisper 词级时间戳 + Beat-Snap 节拍检测）+ 升级 `Clips.java` 多轨 FFmpeg 滤镜渲染；
- 游戏 3D 与特效：3D Provider（Tripo/Meshy/Hunyuan3D）+ 升级 `BlockoutExport.java` 为 `workers/blender-pipeline`（QuadriFlow 5k–50k 重拓扑 + 4K PBR 烘焙 + Humanoid 自动绑骨导出 `.glb/.fbx`）+ `workers/vfx-packer`（Alpha 序列帧拼图 + Shader 导出）+ 承接 2D 像素与 3D 预演。

## Phase 5 · MCP v3、画布实时选区桥、4 套 `SKILL.md` 与全链路 QA 交付
- 交付 `apps/mcp`（Stdio + Streamable HTTP、3 类 Resources、Tier 0–3 分级 10+ Tools、`mcp_budget_ledger` 原子锁扣）；
- 全画布埋入 `data-studio-node-id` 对接后端 `ActiveSelectionRegistry`；
- 交付 `packages/skills/` 4 套官方 `SKILL.md` 与 CLI 安装器，执行外部 Agent 端到端闭环实测与 [acceptance-checklist.md](acceptance-checklist.md) 终审。
