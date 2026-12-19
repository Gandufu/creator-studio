---
name: frontend-react-studio
description: 开发与维护 Creator Studio 的 TypeScript + React 19 + Vite 6 前端应用（页面外壳、OpenAPI 强类型客户端、SSE 实时联动、图像创作、data-studio-node-id 选区桥与反 GPT 说明书文案规范）。修改 apps/web/ 时必须加载。
---

# Frontend React 19 Studio Skill

## 权威事实源（写任何组件前必读）

- 设计系统与节点契约：`specs/DESIGN.md`、`specs/contracts/design-tokens.json`
- 信息架构与模块 Spec：`specs/00-overview/02-information-architecture.md`、`specs/02-modules/*.md`
- 代码结构规范：`specs/01-architecture/02-monorepo-and-coding-standards.md`
- 视觉与文案硬红线：`.agents/rules/02-design-system.md`、`.agents/rules/05-frontend-backend-standards.md`、`.agents/rules/06-anti-gpt-copy.md`
- 活交互基准：`prototype/`（逐页核对 `prototype/js/views/*.js`）

---

## 核心工程与交互纪律

1. **强类型数据层（零裸 `fetch`、零手抄类型）**：
   - 所有接口经 `src/lib/api-client.ts`（基于 `openapi-fetch` + `api-types.gen.ts`）调用，由 TanStack Query 管理缓存与乐观更新；
   - 全局挂载 `src/lib/sse-client.ts` 订阅 `/api/v1/events/stream`，收到 `shot.updated` / `run.finished` / `group.approved` 自动精确刷新相关 Query 缓存。
2. **页面与状态**按五个图像入口实现。AI创作台以记录为首页，右上「新增」进入手动创作。列表保留筛选、页码和返回位置。工作区从会话读取，无项目切换器。
3. **重型组件按需懒加载**。其他模块恢复时，Three.js 与 Tiptap 通过 `React.lazy()` 独立拆包。
4. **Figma 式画布节点可寻址（`data-studio-node-id`）**：
   - 人物格位、组图位置、参考绑定、提示词和结果必须挂标准 `data-studio-node-id`；
   - 首期保留本地选区。MCP 模块启用后，选中变化时经 `selection-bridge.ts`（200ms 防抖）同步至 `PUT /api/v1/mcp/selection`，确保外部 MCP Agent 实时可见。
5. **反模式与反 GPT 说明书文案零容忍**：
   - 全仓 `0 <details>` / `<summary>`；按钮内容定宽；未勾选列表项时底部批量条 **0 DOM 占位**；弹窗底部严格 `1 主 + 最多 2 次 + ···`；
   - 写完每个界面后按 `.agents/rules/06-anti-gpt-copy.md` 逐行砍掉所有废话副标题、代码实现解释、常驻免责墙与教学占位提示。
6. **必跑验证门禁**：
   - `pnpm --filter @creator-studio/web run typecheck && pnpm run lint && node scripts/check-design-gates.mjs` 全绿；
   - 按 `visual-qa-gate` 在 `2560×1440`、`1920×1080`、`1440×900` 与 `390×844` 的 Dark + Light 双主题下核验零错位、零溢出、控制台 0 Error。
