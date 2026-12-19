# 图像生成实施任务卡

按 [T0 至 T4](roadmap.md) 顺序实施。开发前按 [AGENTS.md](../../AGENTS.md) 阅读规则与对应领域技能。交付记录须包含需求号、变更文件、数据与事件变化、验证命令、结果、截图和未验证项。仅写规格时不创建正式应用目录。

## T0 · 工程、身份与数据

**IMG-11 · A11**。按[目录规范](../01-architecture/02-monorepo-and-coding-standards.md)建立 `apps/web`、`apps/api`、`packages/tokens`、`scripts`、根 Makefile 与隔离环境。实现 auth、会话、角色校验、错误信封和 OpenAPI 类型生成。新建 Alembic 初始迁移，对照 [DDL](../01-architecture/0001_initial.sql) 比较字段、非空、默认值、唯一性、外键、索引、触发器及延迟校验。空库升级、回滚、再次升级后运行[数据库用例](../01-architecture/verify-image-schema.sql)。

## T1 · 从一张参考到一张结果

**IMG-11、12 · A11、12**。在 storage、assets、providers、jobs、workers 实现[上传和执行契约](../01-architecture/04-api-and-worker-contracts.md)。先把空草稿、单图运行和结果查询串通。替身模拟成功、损坏文件、超时与未知扣费。真实适配器检查多参考、尺寸、费用、查询和幂等支持。前端接通进度、预览、断线恢复、错误与停止。凭据从安全配置读取。

## T2 · 按编号选材

**IMG-02 至 04 · A02 至 04**。实现 materials 领域和三库页面，复用一个选图面板。按[素材要求](../02-modules/01-image-materials.md)落实原子发号、图库引用、视图、特征筛选、临时人像及显式建卡，素材制作复用 T1 执行。验证导入失败、失效素材、归档、同名、同号异类、主辅肖像切换与多端修订冲突。

## T3 · 从单图到多组照片

**IMG-05 至 07、12 · A05 至 07、12**。实现 creation 的草稿、[计划解析](../contracts/image-plan-v1.schema.json)、逐张提示词、基准与差异计算。编辑器对照 `prototype/js/views/image-photos.js` 与 `image-photo-plan.js`。冻结后再入队，按张展示前后版本。分别测试不选人、只选动作、三项全选、双人独立绑定、试拍失败、续拍、重试和局部更新。

## T4 · 从记录到成品

**IMG-01、08 至 10、12 · A01、08 至 10、12**。实现 records、review、gallery 和导出。对照 `prototype/js/views/image-creator.js` 与 `image-albums.js`。统一手动及授权 AI 记录，按张记录真实提示词与评论，组级审核与成品入库共用事务。用第二个会话验证并发审核和旧结果迟到。按[验收清单](acceptance-checklist.md)跑通照片复用，记录费用与重试依据。
