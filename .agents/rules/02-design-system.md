# Rule 02 · Design System & Anti-Pattern Guardrails（设计系统红线）

对标 **Frame Set (`Mayday4671/frame-set`) × Figma × OpenAI Platform (OpenDesign) × Linear × Frame.io**，以下为不可妥协的工程红线：

1. **严禁原生 `<details>` / `<summary>` 与杂散假滚动条**：全仓源码 `<details` 命中数必须为 `0`。高频参数用创作台左侧宽裕配方栏（`clamp(420px, 30vw, 560px)`）或右侧 `288px` Inspector 分区面板，低频日志与技术文档用右侧 Drawer 抽屉（`468px`），次级列表用 Tab；横向 Tab 条必须 `overflow: visible`，横向胶囊条必须显式 `overflow-y: hidden; scrollbar-width: none;`，严禁出现 1px 纵向溢出导致的杂散竖向滚动滑块。
2. **严禁按钮被布局拉伸**：所有表单、卡片、弹窗内的按钮必须 `width: fit-content; justify-self: start;`（仅独立登录页 `.full` 与创作台左侧参数面板底部的核心生成按钮允许通栏）。绝不出现 600px–800px 宽的巨型空洞按钮。
3. **严格执行四级容器宽屏纪律（适配 1440 / 1920 / 2560 真实 Chrome 桌面大屏）**：
   - `.page-wide`：**`100%` 全宽流式（`max-width: none; margin: 0`）** + `auto-fill` 网格（项目管理看板、统一资料空间、灵感与提示词、公开灵感馆），**严禁 `margin: 0 auto` 在 2K/4K 屏产生侧栏右侧黑洞留白**
   - `.page-medium`：`max-width: 1160px; margin: 0`（贴左对齐：全局配置 4 列行、MCP & Skills 中心、Google 云盘同步队列）
   - `.page-narrow`：`max-width: 840px; margin: 0`（贴左对齐：原工作台资料、模型连接、账号、反馈、字典、核验）
   - `.page-canvas`：`100%`（四大全视口自由创作台：图像合成 / 视频生成与剪辑 / 文档与排版 / 游戏 3D 与特效）
4. **统一 4 段列表、贴底居右分页与零占位浮动批量条**：分页器必须通过 `margin-top: auto; justify-content: flex-end;` 始终紧凑收拢在页面最底部右侧，严禁左右撕裂或悬浮在画面中部；未勾选任何项时，DOM 禁止渲染占位批量操作条或“请先勾选”教学废话；勾选 ≥1 项后底部居中浮现深色胶囊条。工具栏在 `1440px` 桌面视口必须严格单行不折行。
5. **弹窗与详情操作层级 `1 + 2 + ···`**：底部永远最多展示 `1 个主按钮 + 2 个次按钮 + ··· 更多菜单`，危险操作与低频操作（交付云盘/归档/删除）收入 `···`。
6. **去 GPT 说明书化**：禁止在页面正文解释代码如何运行、禁止贴常驻免责墙、禁止把环境变量 README 贴成页面或 Tab（统一收入 `?` 帮助抽屉）。高影响操作的提醒只在点击触发后的确认弹窗里用 1 句话写清。
7. **单一来源 Design Tokens**：所有颜色（Light 纯白 `#FFFFFF` + 侧栏 `#F6F7FA` + 钴蓝 `#2857EB`；Dark `#181B22` + `#6D94FF`）、字号、圆角、阴影、控件高度（`36px` / `32px`）必须引用 `specs/contracts/design-tokens.json` 定义的 CSS Variables，禁止写死散落色值或高饱和彩虹装饰底色。
