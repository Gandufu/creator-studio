# 模块 06 · 独立设置子壳与系统治理（Settings Sub-Shell）

点击主侧栏左下角 **`系统设置 ⚙`** 后，左侧导航切换为独立的 Settings 二级栏（顶部 `← 返回工作区`），彻底与日常创作隔离。`全局配置 / MCP / Google 云盘` 使用 `.page-medium (1160px)`，其余窄列治理页严格锁定 `.page-narrow (840px)` 单列结构：

| 分组 | 页面 | 路由 | 权限 | 核心交互与去说明书要求 |
| :--- | :--- | :--- | :--- | :--- |
| **工作区** | 全局配置 | `/admin/settings` | 仅 Owner | 4 列结构化配置行：新导入默认版权状态（强制 `待核对`）、自由草稿箱保留策略、公开灵感馆开关与访客策略 |
| | 账号与成员 | `/admin/account` | 全部成员 | 明确区分「工作室成员账号」与「公开灵感馆读者账号」，支持角色管理与审计 |
| | 灵感馆反馈 | `/feedback` | 非只读 | 公开灵感馆访客反馈队列（标记已读 / 一键转为项目看板任务） |
| **集成与引擎** | MCP & Skills 中心 | `/mcp`（兼容 `/settings/mcp`） | Owner / Member | 与主侧栏底部入口直通同一闭环页面 |
| | Google 云盘同步 | `/admin/drive` | 仅 Owner | OAuth 配置、读者 Google 登录开关、标准目录树绑定、自动镜像确认开关与分片 SHA-256 队列 |
| | 模型与本机引擎连接 | `/settings/connections` | 全部成员 | 统一检测与配置云端 API（Gemini / OpenAI / 阿里通义千问 / 火山豆包 / Flux / PixAI / Veo / Kling / Tripo / Meshy，支持工作区统一托管密钥与成员个人 BYOK 覆盖）与可选 GPU/本机引擎（ComfyUI / FFmpeg / Whisper / Blender / Playwright）；**环境变量说明一律收入右上角 `? 环境变量参考` 抽屉** |
| **数据与治理** | 字典管理 | `/admin/dictionaries` | 全部成员 | 维护参考分库分面标签、版权枚举、渠道平台与 3D 骨骼规范字典 |
| | 数据核验与冷热缓存 | `/admin/data` | 仅 Owner | 一键触发本机 CAS SHA-256 完整性、孤立文件与冷缓存回收核验 |
| | 原工作台资料迁移 | `/admin/legacy` | 仅 Owner | **`840px` 单列紧凑三步流**：① 选择目标空间 + 定宽 `[扫描原资料]` → ② 勾选原资料表项 → ③ 右对齐 `[引入所选 (N)]` |
