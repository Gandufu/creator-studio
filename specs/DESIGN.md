# Creator Studio · 图像创作设计规范

以[页面与路由](00-overview/02-information-architecture.md)定义当前交付范围，[原型](../prototype/README.md)校对选图、预览与审核。正式版按[设计变量](contracts/design-tokens.json)实现双主题。

## 页面职责

| 页面 | 主内容 | 主要操作 |
|---|---|---|
| AI创作台 | 记录列表，手动和 AI 共用 | 右上「新增」，行内查看和审核 |
| 新增照片 | 左侧选材、组张和完整提示词，右侧候选或结果 | 试拍、续拍、更新改动 |
| 人像颜值库 | 人物卡片，点开直达 32 格 | 维护主辅肖像、逐格确认 |
| 动作姿势库、服装穿搭库 | 分类、检索、同一素材多视图 | 创建、导入、提取、替换 |
| 成品组图库 | 多图封面、单张及风格视图 | 导入、放大、沿用搭配或整组复用 |

只保留图像创作下的五个并列入口。「新增」为列表动作。顶栏显示面包屑和当前操作，存储与接入集中在「MCP 与设置」。记录和照片详情分别标明审核与云盘状态，上传失败提供重试。原帖信息在图库查看。素材的展示编号可搜索，内部主键留在数据层。

## 交互基准

- [视觉基础](01-design-system/01-foundations.md) · [布局与断点](01-design-system/02-layout-grid.md) · [组件](01-design-system/03-components.md)
- [列表与详情](01-design-system/04-list-and-detail-pattern.md) · [文案与反模式](01-design-system/05-content-and-anti-patterns.md) · [验收](03-implementation/acceptance-checklist.md)
- 图片选择、动作替换和提示词编辑保留当前组与张。方向键切图，Esc 退出最上层弹窗，关闭后焦点回到触发位置。输入框编辑时不拦截方向键。
- 深浅主题保留统一图序、裁切与主体可见范围。对比原图时不能通过滤镜二次处理。图片区按容器缩放，长图不得撑破视口。

## 可寻址节点

正式编辑器使用 `data-studio-node-id="<studio>:<entityId>:<nodeType>-<key>"`。节点 ID 使用实体 ID 和稳定槽位，禁止用显示名、页码或当前排序。首期通过 `PUT /api/v1/mcp/selection` 同步选区，`studio://canvas/selection` 仅返回当前授权成员的有效选区。

| 节点 | 示例 |
|---|---|
| 人像格 | `image:<materialId>:portrait-06` |
| A 人物的第 2 组衣服 | `image:<groupId>:wear-A` |
| B 人物在某张照片的动作 | `image:<shotId>:pose-B` |
| 照片版本和提示词 | `image:<versionId>:output-main`、`image:<versionId>:prompt-final` |
| 图库条目 | `image:<albumId>:item-<itemId>` |

同一界面同一节点只分配一次，预览副本与主编辑对象区分。节点属性不含密钥、上传路径、原始提示词或临时下载地址。
