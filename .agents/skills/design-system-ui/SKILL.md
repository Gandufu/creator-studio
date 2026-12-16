---
name: design-system-ui
description: 按 Linear × Figma × Playbook × Frame Set 视觉与交互基准构建 Creator Studio v5.0 的界面、组件与设计系统。开发或修改任何前端页面、布局、列表、弹窗、表单或创作台工作区时必须加载。
---

# Design System & UI Craft Skill（v5.0 基准）

## 设计锚点

- **唯一规范与 Token 源**：`specs/DESIGN.md`、`specs/contracts/design-tokens.json`、`specs/01-design-system/`。
- **硬性规则**：`.agents/rules/02-design-system.md`、`.agents/rules/06-anti-gpt-copy.md`。
- **交互标杆**：`prototype/` 下的全功能联动原型（含 `UI 基础与设计系统` 规范画板页）。

## 强制设计检查清单（写代码前逐条对照）

1. **四级宽屏容器规范（v5.0 统一数值，适配 1440 / 1920 / 2560 真实 Chrome 大屏）**：
   - 画廊/看板/列表页 → `.page-wide`（**`100%` 全宽流式 `max-width: none; margin: 0`** + `repeat(auto-fill, minmax(252px, 1fr))` 网格，**严禁 `margin: 0 auto` 在 2K/4K 屏产生侧栏右侧黑洞留白**）
   - 含队列/列表的治理页（MCP & Skills、Google 云盘、全局配置）→ `.page-medium`（`max-width: 1160px; margin: 0` 贴左对齐）
   - 单列表单/连接/迁移页（原工作台资料、模型连接、账号、字典、数据核验）→ `.page-narrow`（`max-width: 840px; margin: 0` 贴左对齐）
   - 四大自由创作台 → `.page-canvas`（`100%`，占满 `calc(100vh - 56px)`，画布占绝对主角，右侧 `420px` 资料空间抽屉与 AI 副驾驶按需展开）
2. **外壳与控件密度铁律**：
   - 左侧平行导航展开 `224px` / 折叠 `64px`（0 折叠树）；顶栏固定 `56px`（左上下文切换器 + Drive 胶囊；右 `⌘K` + 任务气泡 + MCP 状态 + 资料空间抽屉 + 双主题切换）。
   - 统一 `36px` 主控件高度（紧凑工具栏/行内 `32px`），圆角阶梯：`sm 7px` / `control 8px` / `card 12px` / `modal 16px` / `pill 999px`。
   - 严禁 `.stack` / Grid 把普通按钮拉满宽度；所有表单/卡片按钮必须 `width: fit-content; justify-self: start;`。
   - 详情与弹窗底部严格固定 **`1 主按钮 + 最多 2 次按钮 + ··· 更多菜单`**。
3. **统一 4 段列表 + 零占位浮动批量条**：
   - `PageHeader`（标题 + 精简计数 + 最多 1 主按钮）→ `SingleRowToolbar`（`1440px` 绝不折行）→ `MediaGrid / DataTable` → `Pagination`。
   - 未勾选时批量条 **0 DOM 占位**（绝不渲染“请先勾选”教学提示）；勾选 ≥1 项后底部居中浮现深色胶囊条。
4. **清零 `<details>` 与 GPT 说明书 / 免责体文案**：
   - 严禁原生 `<details>` / `<summary>`；用 Inspector 分区、右侧 Drawer 抽屉或分段 Tab 替代。
   - 严格执行 `.agents/rules/06-anti-gpt-copy.md`：零代码实现解释、零常驻免责墙、零废话副标题、按钮中文 ≤ 5 字、高影响确认仅在点击后的弹窗写 1 句话。
5. **双主题与可寻址节点**：
   - Dark（专业创作默认）+ Light（Frame Set 纯净白钴蓝）双主题同步调优，1px hairline 分割线 + 低饱和状态色；
   - 计数、分辨率、时间码、面数、预算、SHA-256 全部启用 `font-variant-numeric: tabular-nums` 或等宽字体；
   - 四大创作台核心交互对象统一绑定 `data-studio-node-id`。
