# 02 · 图像创作信息架构

正式首期保留下面五个并列入口。原型用 `?route=…` 定位，正式 Web 使用 React Router。列表和编辑页共享顶栏面包屑，不再叠加整排工作区切换标签。工作区仅隔离成员、权限和数据。

| 入口 | 原型路由 | 正式路径 | 默认内容与下一步 |
|---|---|---|---|
| AI创作台 | `img-studio&work=recent` | `/studio/image` | 全部记录。查看详情、审核、评论。右上角「新增」打开手动创作 |
| 人像颜值库 | `img-chars` | `/studio/image/people` | 按人物分组和特征筛选。点卡片进入 32 格 |
| 动作姿势库 | `img-poses` | `/studio/image/poses` | 动作、视角、通道、道具。选指定视图用于生成 |
| 服装穿搭库 | `img-wardrobes` | `/studio/image/outfits` | 风格、形制、材质、颜色。按套维护参考视图 |
| 成品组图库 | `img-library` | `/studio/image/gallery` | 默认组图。按人物、风格、编号检索，切换全部图片或按风格浏览 |

## MCP 与设置

沿用原型独立的 [MCP 与设置](http://localhost:4409/?route=settings&theme=dark) 入口，正式版包含 `/settings/mcp`（安装包、接入和令牌）、`/settings/calls`（调用记录）、`/settings/models`（模型和费用）与 `/admin/drive`（账号、目标目录、自动保存与同步队列）。它们和五个图像入口均为首期必做。AI 可从 `/mcp` 或本机 Stdio 发起创作。网页确认提案直接打开 `/studio/image?proposal=<id>`，审片链接定位到对应组和张。

## 页内操作

| 操作 | 原型 | 正式落点 |
|---|---|---|
| 新增或继续草稿 | `img-studio&work=create` | `/studio/image/new`、`/studio/image/tasks/:taskId` |
| 查看记录 | 创作台「查看」弹窗 | `/studio/image?group=:groupId&shot=:shotId`，关窗恢复页码、搜索和滚动 |
| 人物新建与编辑 | `img-cast`、`img-card&character=…` | `/studio/image/people/new`、`/studio/image/people/:id` |
| 制作动作、提取穿搭 | `img-pose`、`img-wardrobe` | 对应库内的创建与导入面板 |
| 组图、单图、风格 | `img-library&album=…`、`view=images`、`view=styles` | `/studio/image/gallery/:albumId` 或图库内分面 |

手动和授权 AI 共用记录。执行端可以只在本地起草，提交到系统之后才生成记录。只有已通过组和显式导入的图片进入图库。评论和取消审核不改变素材。手动选择人像、穿搭和姿势后原地回填，返回列表保留筛选。

原型的 `work=ai`、`work=generate` 及带 `sample` 的链接保留兼容。原型的整组复用仍进入原有组图编排器，正式版将数据带入手动创作页。旧画布、选片页与其他业务演示仅供查阅，[不进入首期导航](../03-implementation/deferred.md)。
