---
name: google-drive-delivery
description: 维护图像创作首期 Google Drive 授权、Picker 导入、逐张自动保存、校验、回读与重试。涉及云盘配置、图片存储和队列时激活。
---

# Google Drive Delivery Skill（云盘配置与核验交付闭环）

## 权威契约

- 首期必做，遵循 `specs/02-modules/05-google-drive-delivery.md` 和 `specs/03-implementation/acceptance-checklist.md` 的 A15–A17。
- 架构与契约：`specs/01-architecture/03-database-schema.md`、`specs/01-architecture/04-api-and-worker-contracts.md`
- 现有设置演示见 `prototype/js/views/settings-suite.js`。

## 完整闭环 4 要素（严禁缺项）

1. **Google 应用配置（OAuth）**：
   - 只读回调地址（一键复制）、客户端 ID、客户端密钥（加密存储，留空保留原值）；
   - 网页由 Owner 完成授权、目录选择、自动同步确认和断开。所有密钥和可恢复会话加密保存。
   - Google Cloud 控制台外链与内容定宽 `保存配置` 按钮。
2. **Drive 账号授权、目录选择与自动同步**：
   - 使用 OAuth 2.0 + PKCE S256 与 `drive.file` 最小范围，回调地址由 `PUBLIC_BASE_URL` 动态驱动（本机回环或云服务器 HTTPS）；Client Secret 与 Refresh Token 统一经 `AES-256-GCM`（`APP_ENCRYPTION_KEY`）加密，分别存入 `provider_credentials` 与 `drive_connections`，绝不明文落库或写入导出包。
   - **3-Tab「选择交付目录」弹窗**：`可用文件夹`（列表拉取 + 分页 + 刷新）/ `新建文件夹`（在云盘创建并使用）/ `输入编号`（粘贴 Folder ID）。目录不可访问时明确报错停止，绝不静默改投根目录。
   - **`图片自动保存`** 开关：开启前必须弹出 1 句话人工确认框；随时可一键关闭。
   - `断开本机连接`：1 句话确认移除本机凭据并停止排队，已上传云端文件保留。
3. **跨页面交付触发闭环**：
   - 经授权开启后，网页与 MCP 导入、试拍、续拍、重做和回传的每个有效版本自动入队。审核只影响图库。手动补传须确认账号、目录及范围。使用 Picker 与 drive.file，云端回读按文件 ID 和摘要校验。
4. **交付队列与 SHA-256 核验回执**：
   - 支持文件名搜索 + 6 种状态筛选（排队中 / 校验与上传 / 等待重试 / 待处理 / 已同步 / 已取消）。
   - 上传完成后必须回读云端元数据核对 ID、父目录、大小与 SHA-256（或 MD5），一致才显示「云端已校验」并提供 `查看文件 ↗`；排队中可 `取消`，失败/取消项可 `重试`（幂等防重）。
