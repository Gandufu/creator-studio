---
name: spec-architect
description: 以 Spec-Driven Development 方式维护 Creator Studio 的四层产品架构、信息架构、模块契约与验收清单。当新增需求、调整页面归属、规划开发里程碑或审查是否遗漏功能闭环时激活。
---

# Spec Architect Skill（产品架构与 Spec 驱动编排）

## 核心原则

1. **先画闭环，再落页面**：任何功能必须回溯至 `specs/00-overview/product-architecture.svg` 的四层职责之一（01 上层业务应用 / 02 专业创作能力 / 03 共用创作基础 / 04 外部工具与基础设施），并确认“入口 → 决策 → 产物归档 → 追溯复用”四步闭环完整。
2. **首期导航**按 `specs/00-overview/02-information-architecture.md` 的五个图像入口与「MCP 与设置」检查，MCP、图像 Skill 和 Drive 随首期交付。暂缓的五个业务模块只在 `specs/03-implementation/deferred.md` 记录。
3. **需求编号可追踪**：对照 `specs/00-overview/01-product-vision.md` 中的 IMG-01 至 IMG-17 需求表，确保首期生图能力零遗漏，同时诚实区分“原型验证”与“实机引擎接通”。

## 执行步骤

1. **阅读事实源**：读取 `AGENTS.md`、`specs/00-overview/01-product-vision.md`、`specs/00-overview/02-information-architecture.md` 及目标模块的 `specs/02-modules/*.md`。
2. **闭环影响分析**：检查新需求是否涉及：
   - 对象版本锁定（素材修订、照片版本和入库成品不互相静默覆盖）；
   - 人工确认边界（付费、版权、公开、云盘上传、MCP 令牌）；
   - 历史路由兼容（原型示例、记录详情和图库链接）。
3. **先改 Spec 与原型**：更新对应 `specs/02-modules/*.md` 和 `specs/03-implementation/acceptance-checklist.md`，必要时先在 `prototype/` 验证交互后再进入业务代码实现。
4. **输出可交付任务包**：每个实施批次必须写明目标文件、数据契约、状态机（空态/加载/错误/成功）与视觉验收点。
