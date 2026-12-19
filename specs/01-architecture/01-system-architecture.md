# 01 · 图像生成首期系统架构

[需求与范围](../00-overview/01-product-vision.md) · [四层架构图](../00-overview/product-architecture.svg) · [开发顺序](../03-implementation/roadmap.md)

## 技术决策

保留 B/S 单体与两种部署模式。正式前端由 TypeScript 5.8、React 19、Vite 6、React Router 7、TanStack Query 5、Zustand 5 和 Lucide React 组成。Python 3.12 单一服务端使用 FastAPI、Pydantic 2、SQLAlchemy 2、asyncpg、Alembic 与 PostgreSQL 17。REST 提供读写，SSE 推送变更。PostgreSQL 负责事务、任务队列和事件，Google Drive 持久保存图片原件，流式 CAS 暂存并缓存。官方 MCP Python SDK 挂载在同一个 FastAPI 服务，Stdio 入口复用同一服务层。无需另设 Node 后端、Redis 或 Celery。

| 层 | 首期职责 | 边界 |
|---|---|---|
| 上层业务应用 | AI创作台、三类素材库、成品组图库 | 五个入口共用用户与工作区，接入和模型在「MCP 与设置」配置 |
| 专业创作能力 | 人像格位、姿态与穿搭提取、组图计划、提示词、试拍续拍、版本和审核 | 一组一条记录。按张派发、按组入库 |
| 共用创作基础 | MCP、图像 Skills、授权、编号、快照、预算、队列、评论与审计 | 手动与 AI 共用授权、计划与回执。客户端不能直写数据库或读取 Studio 模型凭据 |
| 外部工具与基础设施 | PostgreSQL 17、Google Drive、CAS、图像提供商 | Studio 调用 OpenAI 或 Gemini，Harness 由客户端生图并回传。测试用替身。其他能力见[延期清单](../03-implementation/deferred.md) |

## 一次请求的生命周期

1. 浏览器或授权 MCP 客户端提交[创作计划](../contracts/image-plan-v1.schema.json)。服务解析图号、校验用途、选择修订并返回每张的实际图序、提示词、执行差异及开销上限。AI 来源来自受信调用方，浏览器不能通过自报来源提高权限。
2. 提交时冻结计划。业务记录、照片目标与事件同事务提交。Studio 路径登记任务队列，先建立必要基准，再派发独立位置。供应商是否受理不明时保留预留金额，核对前不重发。Harness 路径等原成员的授权客户端按序领取与回传，不产生 Studio 模型队列项。
3. 结果经格式验证、流式写入、摘要校验再关联版本。按目标版本比对更新预览，迟到结果只入历史。有授权的原件与全部成功版本同步到 Drive。SSE 通知网页补查权威数据，断线可恢复。
4. 网页确认整组后固定版本，事务内完成入库。创作者在图库复用搭配或整组生成新的草稿，原图、编号、提示词和评论不受影响。

## 运行与权限

- `APP_MODE=local` 只监听 `127.0.0.1:4390`，自动取得本机 Owner 与默认工作区。校验 Host 和写请求来源，访问文件限显式授权目录。
- `APP_MODE=server` 强制鉴权。密码用 Argon2id，Cookie 会话设 HttpOnly、Secure、SameSite=Lax，写请求校验来源与 CSRF。拒绝失效会话与已停用成员。不得按调用方传入路径写宿主机。按授权签发一次性、最长 5 分钟的下载链接，兑换时原子消费并校验成员状态。
- Owner 管理凭据与权限，Admin 管理工作区内容，Editor 可创建、评论、审核和私有入库，Viewer 只读有权查看的内容。工作区从会话推导，所有业务查询显式限制 `workspace_id`。跨区统一 404。审核校验真实网页操作者和成员权限。
- 只读检索为 Tier 0，免费确定性本地操作为 Tier 1。外部付费为 Tier 2，默认网页确认范围、上限与币种。仅 Owner 明确授予 paid_exec 并同时设置正数金额与次数上限时可按日限额自动执行。Tier 3 的权利升级、公开展示、外部发布、令牌签撤、云盘自动同步与断开连接永久保留网页人工确认。
- 凭据采用 AES-256-GCM，封装为 `v1:<base64_iv>:<base64_tag>:<base64_ciphertext>`，随机 IV 不复用。加密密钥和签名密钥分开托管。令牌只存 SHA-256 摘要。禁止在日志、事件、提示词、导出及错误中泄漏凭据或临时链接。

## 文件与运行隔离

`BlobStorage.put_stream` 按 1 MiB 分块计算 SHA-256，最大 4 GiB。先落暂存区并校验实际字节、解码和像素上限。同设备用 `os.replace` 原子提交，S3 兼容存储完成分片后验证。工作区内去重，二进制与资产授权分离。写库失败时回收无引用对象。预览支持 ETag、Range 和缩略图，组包经 zipstream-ng 流式返回。

[Google Drive](../02-modules/05-google-drive-delivery.md) 默认保存上传原件和所有有效版本，凭据与上传会话加密。同步未验证不得自动淘汰唯一副本。缓存缺失时按文件 ID 回读校验。授权失效、断线和取消审核都不触发重新生图。

开发和测试使用独立 PostgreSQL 17、临时存储目录、`ENABLE_MOCK_PROVIDERS=true`。严禁读取、改写、迁移或清理 `library/` 和 `.studio-local/`。静态原型的浏览器状态不能作为正式数据库或隐式导入来源。
