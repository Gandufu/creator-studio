# Rule 01 · Spec-Driven Development（Spec 驱动开发守则）

1. **Spec 先行**：任何新功能、页面改动或接口调整，必须先核对或更新 `specs/` 下对应文档与 `specs/contracts/design-tokens.json`，再编写代码。
2. **架构闭环校验**：新增任何页面或动作，必须能明确对应到 `specs/00-overview/product-architecture.svg` 的四层之一，并写明“从哪里进入 → 做什么决定 → 产物落到哪里 → 如何追溯与复盘”，拒绝孤岛页面。
3. **拒绝功能堆砌**：不得为了省事把子功能直接挂成折叠树菜单；必须归位到 `specs/00-overview/02-information-architecture.md` 规定的平行一级导航或 `独立设置子壳` 对应层级。
4. **保持原型同步**：核心交互范式或视觉结构调整时，必须先更新 `prototype/` 与对应 `specs/`，确保原型始终可作为验收基准。
