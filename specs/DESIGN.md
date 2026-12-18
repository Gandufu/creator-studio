# DESIGN.md — Creator Studio v5.0 设计系统与 `data-studio-node-id` 节点规范

> 对标 **Linear（极简高密生产力）× Figma（画布与检查器精度）× Playbook（视觉资产卡片与版本堆叠）× Frame Set（纯净无框画廊与分面图库）**。本文件是 `prototype/` 与未来 `apps/web` 的视觉、布局与画布节点契约唯一事实源。

---

## 1. 视觉风格与双主题 Token 体系

唯一机器可读源：[specs/contracts/design-tokens.json](contracts/design-tokens.json)。支持 **深色专业生产力（Dark，原型默认）** 与 **纯净白钴蓝（Light，Frame Set 基因）** 一键无缝切换。

### 1.1 色彩语义 Tokens

| Token | Dark（默认专业创作态） | Light（纯净浏览态） | 用途 |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#101319` | `#ffffff` | 根背景画布 |
| `--bg-app` | `#151922` | `#ffffff` | 主工作区卡片与内容底面 |
| `--bg-sidebar` | `#191d27` | `#f6f7fa` | 左侧平行导航栏 |
| `--bg-subtle` | `#1f2431` | `#f6f7fa` | 次级底面、输入框、表头、胶囊底 |
| `--bg-hover` | `#252c3c` | `#f2f5fc` | 列表行与菜单悬停态 |
| `--bg-stage` | `#0b0e14` | `#f5f6fa` | 创作台画布、视频监视器、3D 视口舞台底 |
| `--text-primary` | `#eef1f8` | `#191d28` | 标题、正文主文字 |
| `--text-secondary` | `#b8c1d6` | `#434b5c` | 次级说明与表单标签 |
| `--text-muted` | `#8691a8` | `#646c7c` | 元数据、时间、面包屑 |
| `--border-subtle` | `#232938` | `#edf0f5` | 内部细分割线（1px hairline） |
| `--border-default` | `#2e3547` | `#e3e6ec` | 卡片、输入框、侧栏边框 |
| `--border-strong` | `#444e66` | `#c8ceda` | 选中边框、悬停强调、虚线拖放槽 |
| `--accent` | `#6d94ff` | `#2857eb` | 品牌钴蓝主强调（选中、主按钮、激活态） |
| `--accent-soft` | `rgba(109,148,255,0.16)` | `#ebf0ff` | 导航选中底、信息芯片底 |
| `--status-ok` | `#4ade80` / `#103224` | `#10734f` / `#eaf8f1` | Drive 已同步、校验通过、定稿、MCP 在线 |
| `--status-warn` | `#fbbf24` / `#382b12` | `#9b530a` / `#fff6e6` | 待审阅、草稿、待核对、预算提醒 |
| `--status-danger` | `#fb7185` / `#3b1b24` | `#b12c40` / `#fff0f1` | 缺素材阻断、撤销、错误、超额拦截 |

### 1.2 排版、数字精度与圆角密度

- **字体族**：无衬线界面栈 `Inter / PingFang SC / Segoe UI Variable`；等宽代码与参数栈 `JetBrains Mono / SF Mono`。
- **等宽数字铁律**：所有计数、分辨率、时间码、面数、预算金额、SHA-256 与帧号必须应用 `.num`（`font-variant-numeric: tabular-nums`）或 `.mono`。
- **控件与圆角基准**：
  - 主控件高度 `36px`（紧凑工具条 `30–32px`）；
  - 圆角阶梯：`xs 5px` / `sm 7px` / `control 8px` / `card 12px` / `modal 16px` / `pill 999px`。

---

## 2. 布局网格与四级定宽容器

| 容器类 | 宽度与对齐纪律（适配 1440 / 1920 / 2560 宽屏） | 适用页面 | 强制纪律 |
| :--- | :--- | :--- | :--- |
| `.page-wide` | **`100%` 全宽流式（`max-width: none; margin: 0`）**，卡片网格 `repeat(auto-fill, minmax(252px, 1fr))` | 项目管理看板、资料空间（含左目录树）、灵感与提示词、公开灵感馆 | **严禁 `margin: 0 auto` 在 2K/4K 屏撕出侧栏右侧黑洞留白**；1440–2560px 自然自适应 4–7 列 |
| `.page-medium` | `max-width: 1160px; margin: 0`（紧贴工作区左缘） | MCP & Skills 中心、Google 云盘同步队列、全局配置 | 表格列清晰不挤压，按钮内容定宽，大屏下紧贴侧栏无死黑沟壑 |
| `.page-narrow` | `max-width: 840px; margin: 0`（紧贴工作区左缘） | 账号、模型与本机引擎连接、字典、数据核验、旧库迁移 | 禁止 2400px 满屏空框与通栏大按钮，同时紧贴侧栏左缘 |
| `.page-canvas` | `100%`（占满 `calc(100vh - 56px)`） | 图像合成、视频剪辑、文档与排版、游戏 3D 与特效 | 画布占绝对主角，右侧资料空间抽屉与 AI 副驾驶按需展开，0 死留白 |

### 外壳骨架尺寸
- **左侧全局平行导航**：展开 `224px` / 折叠 `64px`（保持 0 折叠树）；移动端 `<= 900px` 收为滑出抽屉。
- **资料空间页内左侧目录树（仅 `/space` 内嵌）**：`238px` 独立纵向滚动、支持一键收起/展开，承载 4 大模态垂直分库与数百项多维特征词典（自定义细箭头折叠，严格 `0 <details>`，绝不污染全局主侧栏）。
- **顶部全局上下文栏**：固定 `56px`，毛玻璃背景 `backdrop-filter: blur(12px)`。
- **右侧滑出抽屉**：全局资料空间抽屉 `420px`；技术文档/帮助抽屉 `468px`。

---

## 3. 核心交互模式纪律

1. **零原生 `<details>`**：任何页面、设置、检查器或调试器均禁止 `<details><summary>`，统一用 Tab、分段开关、Inspector 卡片分区或右侧 Drawer。
2. **按钮内容定宽**：所有普通按钮默认 `width: fit-content; justify-self: start`（仅创作台窄槽内的核心生成主按钮允许按栏宽铺满）。
3. **统一 4 段列表 + 零占位浮动批量条**：`页头 → 单行工具栏 → 网格/表格 → 分页器`；未勾选时批量条完全隐藏（0 DOM 高度占位），勾选 `>= 1` 项底部居中弹出深色浮动胶囊条（支持打包 `.zip` 下载、移入正式项目、同步 Drive、归档）。
4. **弹窗底部操作层级**：严格 `1 主按钮 + 最多 2 次按钮 + ··· 更多菜单`。
5. **去说明书化**：页面正文禁止出现工程架构自述或常驻免责声明墙；高风险确认（付费生成、版权升级、公开入馆、云盘断开、撤销令牌）仅在点击触发后的确认弹窗用 1 句话清晰说明。

---

## 4. `data-studio-node-id` 画布节点寻址规范（对接 MCP `studio://canvas/selection`）

参考 Figma Dev Mode 与 OpenDesign `data-node-id` 规范，四大创作台与资料空间内所有可被 AI Agent 感知和接管的对象必须携带 `data-studio-node-id` 属性：

图像原型的连线节点使用 `img:<space>:wire-<node>`，画板选区使用 `img:<batch>:output-<item>` 并附带版本。拖动节点或改变显示顺序时保持标识不变。独立查看器跟随主窗口或锁定指定图片。当前选区留在浏览器内，正式接入后再同步到 MCP。

### 4.1 统一命名语法
```text
<studio>:<entity_id>:<node_type>-<node_key>
```

| 场景 | 示例 `data-studio-node-id` | 实时暴露给 `studio://canvas/selection` 的结构化载荷 |
| :--- | :--- | :--- |
| **图像合成** | `img:work_valkyrie_01:slot-costume` / `img:work_valkyrie_01:canvas-main` | `{ studio: "image", spaceId, nodeId, role, assetId, locked, aspect, resolution, maskZone, prompt }` |
| **视频剪辑** | `vid:work_pv_01:clip-02` / `vid:work_pv_01:track-bgm` | `{ studio: "video", spaceId, nodeId, clipIndex, inSec, outSec, aspect, hasAudio, beatSnap, assetId }` |
| **文档与排版** | `doc:work_launch_01:block-kpi` / `doc:work_launch_01:block-table-1` | `{ studio: "doc", spaceId, nodeId, blockType, activeTargetFormat, contentSummary, assetRefs }` |
| **游戏 3D & VFX** | `g3d:work_boss_01:mesh-valkyrie` / `g3d:work_vfx_01:sheet-slash4x4` | `{ studio: "game3d", spaceId, nodeId, subMode, targetQuads, pbrSize, autoRig, viewportMode, assetId }` |
| **资料空间** | `space:asset_001:card` | `{ studio: "space", spaceId, nodeId, assetId, category, version, storageState, drivePath }` |

### 4.2 选中态交互反馈
- 被选中的画布元素显示 `1.5px solid var(--accent)` 轮廓与右上角极简等宽节点角标（可于 MCP 中心或顶栏 MCP 胶囊中实时查看对应 JSON）；
- 外部 AI 客户端通过 MCP Resource `studio://canvas/selection` 读取当前焦点对象，无需创作者手工复制 ID 或路径。
