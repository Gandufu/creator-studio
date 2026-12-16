# Creator Studio v5.0 · 平行双模高保真交互原型

本目录是 `specs/` 与 [specs/DESIGN.md](../specs/DESIGN.md) 的高保真可交互实现基准（对标 **Linear × Figma × Playbook × Frame Set × OpenDesign**），零外部构建依赖，全局数据与跨场景状态真实联动。

## 核心交互闭环（全部可真实点击验证）

1. **顶栏全局双模上下文总线**：
   - 上下文切换器随时切换 `⚡ 自由草稿模式 (Drive/01_Quick_Drafts)` ⇄ `📁 具体项目空间`；
   - 点击 `Drive 已同步` 胶囊展开实时 Google Drive 映射物理目录树；
   - 点击 `MCP (2 Agents)` 查看当前 `data-studio-node-id` 选中态；
   - 点击 `📦 资料空间` 在任意场景呼出滑出抽屉直接选入复用。
2. **项目管理 (`js/views/projects-board.js`)**：项目卡片墙、Linear × Frame.io 跨模态 5 列任务看板（点任务直达对应场景并挂载项目上下文）、项目设定锁、新建项目自动初始化 Drive 4 子目录。
3. **资料空间 (`js/views/asset-space.js`)**：全部项目 / 自由草稿箱 / 全局公共复用库切换、Frame Set 分面标签、版权过滤、Playbook 版本堆叠卡、**多模态在线 Inspector（图像卷帘对比 / 视频逐帧 / 6 端文档 / 360° 可拖拽 3D 模型 / Alpha 透明 VFX 序列帧 + 血缘图）**、单文件多格式本地直下、批量 `.zip` 打包与推入 4 大场景复用。
4. **四大自由创作场景**（点击「存入资料空间」均实时写入资料空间并更新 Google Drive 目录树计数）：
   - `js/views/studio-image.js`：WeShop 4 卡槽 + Lovart 无限画布/卷帘对比/蒙版 + T-Pose 三视图；
   - `js/views/studio-video.js`：Google Flow 首尾帧生视频 + `+延展镜头` + Descript 文本删气口 + BGM 节拍吸附 + 右侧资料空间直选入轨；
   - `js/views/studio-doc.js`：左侧 `DocAST v1` 块编辑器实时驱动右侧 6 端编译预览（Word / PPT / 动态公式 Excel / 响应式 HTML / 微信公众号手机壳+一键复制富文本 / 小红书 3:4 切片）；
   - `js/views/studio-game3d.js`：3D 建模与 Blender 重拓扑/绑骨（360° 交互视口 + 5k–50k 面数滑块 + 5 种着色/骨骼模式）+ Alpha VFX 序列帧与 Shader + 2D 像素骨骼 + 3D 布光预演。
5. **MCP & Skills 中心 (`js/views/mcp-hub.js`)**：Stdio/HTTP 配置、分级权限与日预算令牌签发、10 个核心 MCP Tools 实时联调、`studio://canvas/selection` 实时 JSON 监视、AI 提案审阅、4 套完整官方 `SKILL.md` 浏览与下载。

## 打开方式

- **方式一（推荐）**：直接在 Chrome / Safari 打开 `prototype/index.html`（零构建依赖，无 CORS 报错）。
- **方式二（本地静态服务）**：运行 `python3 -m http.server 4399 -d prototype` 后访问 `http://127.0.0.1:4399/`。
