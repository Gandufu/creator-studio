# 01 · 视觉基础

## 1. 图片与层级

默认深色，支持浅色。所有色彩、字体、尺寸引用[设计变量](../contracts/design-tokens.json)。用中性底色衬托图像，钴蓝标记当前选择和主操作。状态同时提供文字与图形。悬停和键盘聚焦都能看到操作。

列表主图优先，标题与编号在图外，辅助信息最多两行。成品卡呈现同组多张缩略，素材卡聚焦同一人物或物件。详情按原图比例查看，避免人脸、手部、服装结构和动作被控件遮挡。

## 2. 色彩层级语义

| 分组 | Token | 职责 |
| :--- | :--- | :--- |
| Surface | `--bg-app`, `--bg-sidebar`, `--bg-subtle`, `--bg-hover`, `--bg-elevated`, `--bg-stage` | 应用主底、侧栏微灰、控件浅底、悬浮态、弹窗层、画布舞台暗衬底 |
| Ink | `--text-primary`, `--text-secondary`, `--text-muted`, `--text-placeholder` | 四级文本对比度，主文本对比度目标 ≥ 7:1 |
| Border | `--border-subtle`, `--border-default`, `--border-strong` | 内部网格线、卡片/输入框默认边、悬停强调边 |
| Accent | `--accent`, `--accent-hover`, `--accent-soft`, `--accent-ink` | 主操作按钮、激活 Tab 下划线、参数锁定高亮胶囊 |
| Semantic | `--status-ok`, `--status-warn`, `--status-danger`, `--status-info`（配对应 `-bg`） | 仅以低饱和软底徽标或 `6px` 状态圆点呈现 |

## 3. 排版字阶与 4px 空间网格

| 角色 | 尺寸 / 行高 | 字重 | 使用场景 |
| :--- | :--- | :--- | :--- |
| Page Title | `20px / 28px` | `600` | 页面唯一 `h1` 标题（杜绝 36px 营销口号风） |
| Section Title | `14px / 20px` | `600` | 分区标题、卡片标题、弹窗标题 |
| Body | `13.5px / 20px` | `400` | 正文、表格单元格、简报内容 |
| Control | `13px / 1` | `500` | 按钮、Tab、筛选胶囊、输入框 |
| Meta / Caption | `12px / 16px` | `400` | 副标题、时间戳、尺寸、状态标签 |
| Micro Label | `11px / 14px` | `600` | 侧栏分组小标、表格表头、快捷键徽标 |

- **间距网格**：常规间距采用 `4px` 基数（`4 / 6 / 8 / 10 / 12 / 16 / 20 / 24 / 28 / 32`）。
- **圆角体系**：小圆角 `7px`、主控件 `8px`、卡片 `12px`、弹窗 `16px`、胶囊徽标 `999px`（严格对齐 `specs/DESIGN.md`）。
- **图标体系**：全站统一 `1.5px` 细描边线性图标（`14px` 按钮内 / `16px` 导航栏），禁止混用粗细不一的填充图标。
