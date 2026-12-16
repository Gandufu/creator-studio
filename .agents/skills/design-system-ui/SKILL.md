---
name: design-system-ui
description: 按 Figma × OpenAI Platform (OpenDesign) × Linear × Frame.io 视觉与交互基准构建 Creator Studio 的界面、组件与设计系统。开发或修改任何前端页面、布局、列表、弹窗、表单或创作台工作区时必须加载。
---

# Design System & UI Craft Skill

## 设计锚点

- **唯一 Token 源**：`specs/contracts/design-tokens.json` 与 `specs/01-design-system/01-foundations.md`。
- **交互标杆**：`prototype/` 下的模块化多页原型（含 `UI 基础与设计系统` 规范画板页）。

## 强制设计检查清单（写代码前逐条对照）

1. **容器定宽分级**：
   - 画廊/表格页 → `.page-wide`（`max-width: 1520px`）
   - 含队列/列表的设置页（MCP、Google 云盘）→ `.page-medium`（`max-width: 1020px`）
   - 表单/单列配置/迁移页（原工作台资料、模型连接等）→ `.page-narrow`（`max-width: 780px`）
   - 创作台 → `.page-canvas`（全视口三栏：左参考 + 中画布 + 右 `280px` Inspector）
2. **控件密度与按钮铁律**：
   - 统一 `34px` 主控件高度（紧凑 `30px`），圆角 `7px`；卡片 `10px`，弹窗 `12px`。
   - 严禁 `.stack` / Grid 把按钮拉满宽度；所有操作按钮必须 `width: fit-content; justify-self: start;`。
   - 详情页与弹窗底部固定 **`1 主按钮 + 最多 2 次按钮 + ··· 更多菜单`**。
3. **统一 4 段列表范式**：
   - `PageHeader`（标题 + 计数 + 1 个主按钮）→ `SingleRowToolbar`（搜索 + 2–4 高频胶囊 + `筛选 ▾` Popover + `画廊/表格` 切换，1440px 绝不折行）→ `MediaGrid / DataTable` → `Pagination`。
   - **零占位浮动批量条**：未勾选时 0 占位、不渲染静态批量条；勾选 ≥1 项后底部居中浮现深色胶囊条。
4. **清零 `<details>` 与 GPT 说明书**：
   - 严禁使用原生 `<details>` / `<summary>`；用 Inspector 分区、右侧 Drawer 抽屉或分段 Tab 替代。
   - 删掉页面里所有“解释代码怎么工作”的段落和常驻免责墙；不可逆/收费/外发确认只在触发弹窗里写 1 句话。
5. **双主题与数字细节**：
   - Light / Dark 两套主题必须同时调优，使用 1px hairline 分割线与低饱和状态色，禁止彩虹装饰图标。
   - 计数、时间、分辨率、帧号、哈希必须开启 `font-variant-numeric: tabular-nums` 或等宽字体。
