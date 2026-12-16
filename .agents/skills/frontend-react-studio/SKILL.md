---
name: frontend-react-studio
description: 开发与维护 Creator Studio 的 TypeScript + React 19 + Vite 6 前端应用（平行双模壳、OpenAPI 强类型客户端、SSE 实时联动、4 大专业画布、data-studio-node-id 选区桥与反 GPT 说明书文案规范）。修改 apps/web/ 时必须加载。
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
   - 全局挂载 `src/lib/sse-client.ts` 订阅 `/api/v1/events/stream`，收到 `job.updated` / `drive.synced` / `proposal.created` 自动精确刷新相关 Query 缓存。
2. **全局平行双模上下文总线**：
   - `context-store.ts` 统一维护当前落盘上下文：`⚡ 自由草稿箱 (sandbox)` ⇄ `📁 具体项目 (projectId)`，顶栏全局唯一切换器驱动全部 4 大创作台与右侧 `420px` 资料空间滑出抽屉；
   - 切入 `系统设置 ⚙` 时整体切换至独立 `SettingsShell`（顶部 `← 返回工作区`），绝不与日常创作导航混排。
3. **重型专业组件按需懒加载**：
   - `three`（3D 模型查看器 & 场景 4 3D 视口）、`@tiptap/*`（场景 3 DocAST 块编辑器）必须通过 `React.lazy()` 拆分 chunk，保证首屏轻量秒开。
4. **Figma 式画布节点可寻址（`data-studio-node-id`）**：
   - 图像槽位/主画布对象、视频分镜与时间轴片段、DocAST 文档块、3D 网格/VFX 图层必须挂标准 `data-studio-node-id`；
   - 选中变化时经 `selection-bridge.ts`（200ms 防抖）同步至 `PUT /api/v1/mcp/selection`，确保外部 MCP Agent 实时可见。
5. **反模式与反 GPT 说明书文案零容忍**：
   - 全仓 `0 <details>` / `<summary>`；按钮内容定宽；未勾选列表项时底部批量条 **0 DOM 占位**；弹窗底部严格 `1 主 + 最多 2 次 + ···`；
   - 写完每个界面后按 `.agents/rules/06-anti-gpt-copy.md` 逐行砍掉所有废话副标题、代码实现解释、常驻免责墙与教学占位提示。
6. **必跑验证门禁**：
   - `pnpm --filter @creator-studio/web run typecheck && pnpm run lint && node scripts/check-design-gates.mjs` 全绿；
   - 按 `visual-qa-gate` 在 `1440×900` 与 `390×844` 的 Dark + Light 双主题下核验零错位、零溢出、控制台 0 Error。
