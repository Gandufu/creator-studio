# 02 · 信息架构与导航收敛规范（v5.0 平行双模架构）

下文的路径表示正式应用目标。当前静态原型使用查询参数，打开方法见[原型指南](../../prototype/README.md)。

### 图像创作入口对照

静态原型取消跨业务项目切换。作品、图片和生成记录统一显示。浏览器已有记录按画布和作品标识恢复，保留版本、收藏和排镜关系。下文双模架构属于正式产品规划。

| 原型页面 | 查询参数 | 用途 |
| --- | --- | --- |
| AI创作台 | `?route=img-studio&work=recent` | 人工和 AI 共用创作记录。查看逐张提示词、评论、取消、恢复和通过入库。右上角「新增」进入手动创作 |
| 照片创作 | `?route=img-studio&work=create` | 选人像、动作和穿搭。参考图可上传或从成品组图库选取。单人和双人均可生成单张或多组。旧示例链接仍可直接打开对应搭配 |
| 历史记录 | `?route=img-studio&work=records` | 查看以前的批次与版本 |
| 连线画布 | `?route=img-studio&work=wire` | 从空白画布搭建或继续上次创作。在结果节点核对试拍和续拍 |
| 组图编排 | `?route=img-studio&work=series` | 连线画布内的组图模式，支持多角色绑定、跨案例风格、续作与审片 |
| 成品画板 | `?route=img-studio&work=board` | 查看当前镜头及版本。独立窗口由画板或矩阵打开 |
| 组图审片 | `?route=img-studio&work=review` | 从画板点「矩阵审片」可带入当前镜头。快捷创作的审片支持单张、并排和全组 |
| 人像颜值库 | `?route=img-chars` | 人物分组与特征检索。点头像直接打开 32 格，左侧为整组共用的主肖像与辅助角度，图库选图按需打开。旧链接 `?route=img-studio&work=character` 打开当前角色。 |
| 动作姿势库 | `?route=img-poses` | 按动作、道具和机位找白模，切换白模、骨架和深度通道，可直接创建、导入或从照片提取姿势。旧链接 `work=pose` 可用 |
| 服装穿搭库 | `?route=img-wardrobes` | 按风格、形制、面料、颜色和视图检索。生成穿搭、导入多视图、从照片提取衣物。旧链接 `work=wardrobe` 可用 |
| 风格实验 | `?route=img-studio&work=style` | 风格配方 |
| 成品组图库 | `?route=img-library` | 默认按角色、风格、组号浏览组图，打开后逐张查看。`&view=images` 查看全部图片，`&view=styles` 按风格聚合。角色档案由角色卡管理 |
| 选片与定稿、图文管理 | `?route=img-works`、`?route=img-cases` | 分别归入AI创作台和成品组图库，旧链接保留。图像侧栏依次为AI创作台、人像颜值库、动作姿势库、服装穿搭库、成品组图库 |

编辑页通过顶栏面包屑返回所属列表。服装由侧栏进入，风格工具随图库分类显示。画板、审片和独立查看器共享图片。独立查看器只读，不单独建立项目、批次或版本。

---

## 1. 全局双模上下文机制（核心解耦）

顶栏（固定 `56px`）左侧常驻唯一 **工作上下文切换器（Context Switcher）**：

| 工作模式 | 顶栏显示 | 默认落盘与 Google Drive 路径 | 右侧资料空间抽屉行为 |
| :--- | :--- | :--- | :--- |
| **模式 A · 自由创作模式（Quick Sandbox）** | `⚡ 自由草稿箱` | `/CreatorStudio_Workspace/01_Quick_Drafts/` | 展示自由草稿箱 + 全局公共复用库（御用模特/白模/母版）；满意后可一键「转正移入项目」或下载本地 |
| **模式 B · 项目驱动模式（Project Mode）** | `📁 <项目名>`（如 `赛博女武神新游宣发`） | `/CreatorStudio_Workspace/Projects/<项目名>/{Images,Videos,Docs_Publish,Game_3D_VFX}/` | 自动加载本项目专属资产 + 全局公共复用库，创作台自动载入项目设定锁（锁定角色/Brand Kit/3D 面数规范） |

顶栏其余元素严格克制：
- **左侧**：`侧栏折叠` · `上下文切换器` · `Google Drive 同步状态胶囊（点击展开实时目录树弹窗）`
- **右侧**：`全局搜索 ⌘K` · `异步任务/渲染队列气泡` · `[🔌 MCP 状态（含活跃 Agent 数与当前选区快捷入口）]` · `[📦 资料空间抽屉开关]` · `Dark / Light 主题切换`

---

## 2. 左侧一级平行导航（零折叠树，清晰分区）

侧栏固定 `224px`（折叠态 `64px`），分为 3 个轻视觉分区，彻底消灭「项目」与「创作台」两张皮，以及「素材库 / 参考图库 / 资料空间」三张皮：

| 分区 | 一级入口 | 路由 | 对标标杆 | 核心职责 |
| :--- | :--- | :--- | :--- | :--- |
| **工作与资产** | **01. 项目管理** | `/projects` | Linear + Frame.io | 项目卡片墙、跨模态任务看板（待生图/剪辑/排版/3D 验收）、项目设定锁、新建项目自动建 Drive 目录、渠道复盘 |
| | **02. 资料空间** | `/space` | Playbook + Google Drive + Frame Set | **统一承载全局复用库 / 自由草稿箱 / 项目资料 + 人像/服装/白模分面筛选 + 版权状态机**；卡片支持版本堆叠、Drive 绿标、多模态在线 Inspector、单文件多格式/打包 `.zip` 本地下载、一键推入 4 大场景复用 |
| | **03. 灵感与提示词** | `/inspiration` | Frame Set | 图文案例 5 列画廊（多图逐词拆解）、纯提示词 5 列文字卡、清单预检与 X/Twitter 批量去重采集、审核入馆 |
| **四大自由创作台** | **04. 图像合成** | `/studio/image` | Lovart AI + WeShop AI | 连线画布、快捷创作、角色与素材制作、成品画板、版本比较和组图审片 |
| | **05. 视频生成与剪辑** | `/studio/video` | Google Flow + Veo/Omni + 剪映 Web | 双子模式无缝串联：`AI 视频生成`（文生/首尾帧/Ingredients 多参考锁/镜头延展/运镜/原生音频/分镜池）⇄ `多轨剪辑 NLE`（Descript 文本删气口/Beat-Snap/Whisper 字幕） |
| | **06. 文档与排版** | `/studio/doc` | Gamma + 秀米 / 壹伴 | 统一块编辑器 `DocAST v1` + 右侧 6 端实时切换预览（Word/PPT/Excel 公式/HTML/公众号内联手机预览/小红书 3:4 套图切片） |
| | **07. 游戏 3D 与特效** | `/studio/game3d` | Tripo + Meshy + PixelLab | 顶部 4 分段子模式清晰隔离：`3D 建模与绑骨` · `游戏 VFX 序列帧/Shader` · `2D 像素与骨骼` · `3D 构图布光预演` |
| **底部固定** | **08. MCP & Skills 中心** | `/mcp`（兼容 `/settings/mcp`） | OpenDesign + Figma Dev Mode | MCP Server 配置（Streamable HTTP / Stdio）、Token 与分级预算、4 Resources & 12 Tools 调试、`data-studio-node-id` 实时选区 JSON、AI 提案、4 套官方 `SKILL.md` |
| | **公开灵感馆 ↗** | `/gallery` | Frame Set | 独立只读前台展示视角（热门标签、图文/纯提示词、角色配方试配、读者 Google 登录） |
| | **系统设置 ⚙** | `/settings/*` | OpenAI Platform | 切换为独立后台治理子壳（Google OAuth 与 Drive 队列、模型与本机引擎连接、全局配置、账号、字典、数据核验、旧库只读迁移） |

---

## 3. 历史路由与深链 100% 兼容映射

| 旧路由 / MCP 深链 | v5.0 落点 |
| :--- | :--- |
| `/`、`/workbench` | `/projects`（项目管理总览与跨模态看板） |
| `/assets`、`/references/portrait\|costume\|pose` | `/space`（自动定位至对应分库与分面标签） |
| `/compose`、`/compose?proposal=<id>` | `/studio/image`（自动载入提案参数锁与参考槽） |
| `/studio/canvas`、`/studio/previs` | `/studio/image`（画板）/ `/studio/game3d?sub=previs` |
| `/studio/video`、`/studio/writing`、`/studio/slides`、`/studio/game` | 分别直达 `/studio/video`、`/studio/doc`、`/studio/game3d` 对应子模式 |
| `/settings/mcp`、`/settings/mcp?proposals=1` | `/mcp`（直达授权/提案 Tab） |
| `/admin/drive`、`/admin/legacy`、`/settings/connections` | 独立 Settings 子壳对应治理页 |
