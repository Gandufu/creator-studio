# 04 · REST API、SSE 事件总线、MCP 协议、Worker 通信与 `.env` 环境变量规范

> 本文档定义 `apps/api` 对 `apps/web`、外部 MCP Agent 与可选 GPU Worker 节点（`--role=gpu-worker`）暴露的全部精确契约。所有接口均在 `/api/v1` 前缀下提供（同时为文档兼容保留 `/api/assets/:id/download`、`/api/spaces/:spaceId/export.zip` 别名）。

---

## 1. 统一 HTTP 响应信封与错误码规范

### 成功响应
```json
{
  "data": { "...": "..." },
  "meta": { "requestId": "req_019...", "page": 1, "pageSize": 24, "total": 128 }
}
```

### 错误响应（非 2xx）
```json
{
  "error": {
    "code": "BUDGET_LIMIT_EXCEEDED",
    "message": "该 MCP 令牌今日付费额度已用尽，请使用 mode=propose 提交待审提案。",
    "details": { "dailyLimitCents": 500, "usedCents": 500 },
    "requestId": "req_019..."
  }
}
```

### 标准错误码表
| HTTP | `error.code` | 适用场景 |
| :--- | :--- | :--- |
| 400 | `VALIDATION_ERROR` | Zod 入参校验失败（`details` 含字段路径） |
| 401 | `UNAUTHORIZED` | 未登录、Session 过期或 MCP Bearer 令牌无效/已撤销 |
| 403 | `FORBIDDEN` / `HUMAN_CONFIRMATION_REQUIRED` | 角色越权，或 MCP 尝试触碰 Tier 3 永久人工边界 |
| 404 | `NOT_FOUND` | 跨工作区或不存在的资源（统一 404 防枚举） |
| 409 | `CONFLICT` / `IDEMPOTENCY_CONFLICT` | Slug 冲突或幂等键冲突 |
| 413 | `PAYLOAD_TOO_LARGE` | 超过 `4 GiB` 单文件硬上限 |
| 422 | `DRIVE_FOLDER_INACCESSIBLE` / `BUDGET_LIMIT_EXCEEDED` | 云盘目录不可访问（严禁静默改投根目录）或 MCP 预算不足 |
| 503 | `WORKER_UNAVAILABLE` / `PROVIDER_UNCONFIGURED` | 未挂载可选 GPU Worker 或未配置对应模型 Key |

---

## 2. REST API 路由总表（按垂直模块）

### 2.1 认证、工作区与全局搜索（`modules/auth`）
| 方法与路径 | 说明 | 权限 |
| :--- | :--- | :--- |
| `GET /api/v1/auth/me` | 返回当前用户、工作区列表、`appMode (local\|server)` 与能力开关 | 公开（未登录返回 `{ user: null, appMode }`） |
| `POST /api/v1/auth/login` | 邮箱+密码登录，种下 `HttpOnly` Cookie Session | 公开 |
| `POST /api/v1/auth/register` | 注册成员账号（首注册为 Owner，后续受邀请/开关控制） | 公开 |
| `POST /api/v1/auth/logout` | 销毁当前 Session | 已登录 |
| `POST /api/v1/workspaces/switch` | 切换当前活动 `workspace_id` | 成员 |
| `GET /api/v1/search?q=&scope=` | 全局 `⌘K` 跨实体检索（项目 / 资产 / 案例 / 任务） | 成员 |

### 2.2 项目管理、设定锁与跨模态看板（`modules/projects`）
| 方法与路径 | 说明 | 权限 |
| :--- | :--- | :--- |
| `GET /api/v1/projects` | 项目列表（附设定锁摘要、任务进度统计、Drive 同步路径） | Viewer+ |
| `POST /api/v1/projects` | 新建项目（同事务创建 `spaces(kind=project)` + `projects` + 若连 Drive 则入队建 4 子目录） | Editor+ |
| `GET /api/v1/projects/:id` | 项目详情 + `spec` + 关联任务与渠道稿 | Viewer+ |
| `PATCH /api/v1/projects/:id` | 更新基础信息或 `spec`（按 `project-spec.schema.json` 校验） | Editor+ |
| `GET /api/v1/projects/:id/tasks` | 跨模态看板任务列表（支持按 `column_key` / `review_status` 过滤） | Viewer+ |
| `POST /api/v1/projects/:id/tasks` | 创建看板任务 | Editor+ |
| `PATCH /api/v1/tasks/:taskId` | 移动看板列、改优先级、改 Frame.io 审阅态或绑定产物 | Editor+ |
| `GET /api/v1/projects/:id/deliverables` / `POST` / `PATCH` | 渠道运营与复盘稿管理；`POST /api/v1/deliverables/:id/next-task` 带复盘问题建下期任务 | Editor+ |

### 2.3 统一资料空间、多模态下载与血缘（`modules/spaces` & `modules/assets`）
| 方法与路径 | 说明 | 权限 |
| :--- | :--- | :--- |
| `GET /api/v1/spaces` | 获取当前工作区空间列表（含内置 `global` / `sandbox` 及所有项目空间） | Viewer+ |
| `GET /api/v1/assets` | 资料空间统一查询（支持 `spaceId` / `spaceKind` / `modality` / `verticalLibrary` / `collectionId` / `copyrightStatus` / `facet_*` / `q` / `stackOnly` / 分页） | Viewer+ |
| `POST /api/v1/assets/import-x` | 从 X 帖子链接抓取配图并勾选单张/多张直入指定垂直参考分库（如服装/姿势/颜值，默认 `copyright_status='needs_review'`） | Editor+ |
| `GET/POST /api/v1/collections` · `GET/PATCH /api/v1/collections/:id` · `POST /:id/items` | 全模态主题套包 CRUD（风格套图如盛唐风、角色档案、分镜套组、文档品牌套版、游戏角色入引擎整包） | Viewer+ / Editor+ |
| `POST /api/v1/assets/upload` | `multipart/form-data` 流式上传（支持 `4 GiB`），实时算 SHA-256、写 `BlobStorage`、落 `assets`（强制 `copyright_status='needs_review'`），若已开启自动同步则入队 `drive_sync_jobs` | Editor+ |
| `GET /api/v1/assets/:id` | 资产详情（含版本堆叠列表、`derivatives` 多格式表、`lineage` 上下游图、Frame.io `comments`） | Viewer+ |
| `GET /api/v1/assets/:id/content` | 在线预览流（支持 `Range` 字节头视频拖拽、缩略图 `?thumb=1`、ETag=SHA-256） | Viewer+ |
| `GET /api/v1/assets/:id/download?format=raw` | 单文件/多格式本地直下（强制 `Content-Disposition: attachment` + `X-Content-SHA256`；支持一次性 `?sig=` 签名令牌供外部 Agent 下载） | Viewer+ 或有效签名 |
| `POST /api/v1/spaces/:spaceId/export.zip` | 整项目或多选资产流式 `.zip` 导出（body `{ assetIds?: string[] }`，内置 `manifest.json` 血缘与版权清单） | Viewer+ |
| `POST /api/v1/assets/batch` | 批量操作：`move_space`（草稿转正移入项目）/ `queue_drive_sync` / `archive` | Editor+ |
| `PATCH /api/v1/assets/:id/copyright` | **仅限网页人工会话**升级版权状态（显式拒绝 MCP Token，写 `audit_logs`） | Owner / Admin |
| `GET/POST /api/v1/assets/:id/variants` | 读取/上传参考素材多视角（`front/side/back/top/low/three_quarter`）× 多通道（`reference/mannequin/depth/normal`）变体 | Viewer+ / Editor+ |
| `POST /api/v1/assets/:id/comments` | 新增帧/时间码批注 | Editor+ |

### 2.4 灵感与提示词、采集与公开灵感馆（`modules/inspiration`）
| 方法与路径 | 说明 | 权限 |
| :--- | :--- | :--- |
| `GET /api/v1/inspiration/cases` / `POST` / `GET /:id` | 图文案例 / 纯提示词 / 角色专题管理与多图逐词拆解 | Viewer+ / Editor+ |
| `POST /api/v1/inspiration/cases/:id/publish` | **仅限网页人工会话**将案例公开入馆（`published`） | Owner / Admin |
| `POST /api/v1/inspiration/cases/:id/decompose-template` | **AI 自动拆解**任意外部案例为结构化 5 槽可替换模板（`scene/subject/costume/pose_camera/lighting_style`） | Editor+ |
| `POST /api/v1/collect/manifest/preview` · `/import` | 标准 `catalog-manifest-v1.json` 预检去重与入库（默认 `draft`，远程图仅存 URL） | Editor+ |
| `POST /api/v1/collect/x-urls` | `{ "urls": [...] }` 经 **FxTwitter** 批量解析 X 帖子，未知分类/模型留空 + AI 建议标签，统一入 `draft` | Editor+ |
| `GET /api/v1/gallery/cases` | **公开灵感馆只读列表**（仅返回 `status='published'` 且工作区允许公开的条目） | 公开（按开关） |
| `POST /api/v1/gallery/feedback` | 公开灵感馆访客反馈提交 | 公开 / 读者 |

### 2.5 四大自由创作场景（`modules/studio-*` & `modules/jobs`）
| 场景 | 核心路由 | 说明 |
| :--- | :--- | :--- |
| **通用任务总线** | `GET /api/v1/jobs` · `GET /api/v1/jobs/:id` · `POST /api/v1/jobs/:id/cancel` · `POST /api/v1/jobs/:id/retry` | 全平台异步任务查询与控制 |
| **SSE 实时推送** | `GET /api/v1/events/stream` | 推送 `job.updated` / `drive.synced` / `selection.changed` / `proposal.created` |
| **图像合成与配方** | `POST /api/v1/studio/image/compose-prompt`（零费用确定性参考图排序与提示词编排）· `/optimize-prompt`（可选压缩图多模态优化）· `/compose` · `/ortho-multiview` · `/matting` · `/commit` · `/save-as-case` · `GET/POST /api/v1/studio/recipes` | 4 槽（主图/人像/服装/姿势视角）合成、可复用配方库与成图反哺案例库 |
| **视频生成与剪辑** | `POST /api/v1/studio/video/generate` · `/extend` · `GET/PUT /api/v1/studio/video/timelines/:id` · `POST /api/v1/studio/video/timelines/:id/render` · `/transcribe` | 支持 `first_last_frame / ingredients / text_to_video / extend_edit` 4 模式与 `TimelineProjectV2` 存取及 FFmpeg 渲染 |
| **文档与排版** | `GET/POST/PUT /api/v1/studio/doc/documents/:id` · `POST /api/v1/studio/doc/documents/:id/compile` | 存取 `DocAST v1`；`compile` 触发零费用 6 端编译（可指定单格式实时预览或全 6 格式打包入库） |
| **游戏 3D 与特效** | `POST /api/v1/studio/game3d/generate` · `/retopo-rig` · `POST /api/v1/studio/game3d/vfx` · `/pixel` · `/previs-export` | 3D 建模/重拓扑绑骨、Alpha VFX 序列帧 + Shader、2D 像素导出与 3D 预演通道推入场景 1 |

### 2.6 Google Drive 标准目录树与同步队列（`modules/drive`）
| 方法与路径 | 说明 | 权限 |
| :--- | :--- | :--- |
| `GET /api/v1/drive/config` / `PUT /api/v1/drive/config` | 读写 OAuth Client ID、加密 Client Secret（留空保留）与 `allowGalleryGoogleLogin` | Owner |
| `POST /api/v1/drive/oauth/start` · `GET /api/v1/drive/oauth/callback` | PKCE S256 OAuth 授权流（回调按 `PUBLIC_BASE_URL` 拼装） | Owner |
| `GET /api/v1/drive/folders` · `POST /api/v1/drive/folders` · `PUT /api/v1/drive/root` | 3-Tab 目录选择器（列目录 / 新建目录 / 按 ID 校验绑定并初始化标准树） | Owner |
| `GET /api/v1/drive/tree` | 顶栏 Drive 胶囊弹窗：返回实时物理目录树与各子目录文件计数 | Viewer+ |
| `PUT /api/v1/drive/auto-sync` · `POST /api/v1/drive/disconnect` | **仅限网页人工确认**开关自动同步或断开连接 | Owner |
| `POST /api/v1/drive/picker-import` | 通过 Google Picker 选中的外部文件流式拉入本机/云盘 CAS | Editor+ |
| `GET /api/v1/drive/jobs` · `POST /api/v1/drive/jobs/:id/retry` · `/cancel` | 同步队列分页查询、幂等重试与取消 | Viewer+ / Editor+ |

### 2.7 MCP v3 协议、选区桥与治理（`modules/mcp` & `modules/settings`）
| 方法与路径 | 说明 | 权限 |
| :--- | :--- | :--- |
| `POST/GET/DELETE /mcp` | **标准 MCP Streamable HTTP 端点**（官方 Python `mcp` SDK），校验 `Authorization: Bearer cs_pat_...` | MCP Token |
| `PUT /api/v1/mcp/selection` · `GET /api/v1/mcp/selection` | 前端 `data-studio-node-id` 选区实时同步至 `active_canvas_selections`（供 `studio://canvas/selection` 读取） | 成员 |
| `GET /api/v1/mcp/tokens` · `POST` · `DELETE /:id` | **仅限网页人工会话**签发（仅响应一次明文）与撤销 MCP 令牌 | Owner / Admin |
| `GET /api/v1/mcp/proposals` · `POST /:id/decision` | AI 提案列表与人工三动作（`reject \| send_to_studio \| adopt`） | Editor+ |
| `GET /api/v1/mcp/audit` | MCP 调用与预算账本扣费审计表 | Owner / Admin |
| `GET/PUT /api/v1/settings/providers` · `POST /:providerKey/test` | 模型与本机/GPU 引擎连接配置（加密存 Key + 连通性测活） | Owner / Admin |
| `GET/PUT /api/v1/settings/workspace` · `GET/POST /api/v1/settings/cas-verify` · `GET/POST /api/v1/settings/dictionaries` · `/import-csv` | 工作区配置、CAS SHA-256 完整性核验与全模态垂直词典维护（支持 CSV 批量导入） | Owner / Admin |

---

## 3. SSE 实时事件协议（`GET /api/v1/events/stream`）

连接建立后服务端每 25 秒发送 `: heartbeat\n\n` 防反代断流；所有事件格式为标准 SSE：

```text
id: 0196f3a0-...
event: job.updated
data: {"jobId":"0196...","jobType":"video.generate","status":"running","progress":65,"progressMessage":"Veo 3.1 渲染第 4/6 秒...","spaceId":"..."}

event: drive.synced
data: {"syncJobId":"...","assetId":"...","status":"verified","driveFileId":"1abc...","sha256":"9f86..."}

event: selection.changed
data: {"studioKind":"image","nodeId":"img:slot:costume-1","updatedAt":"2026-12-16T08:00:00Z"}

event: proposal.created
data: {"proposalId":"...","targetStudio":"image","title":"赛博女武神定妆合成提案"}
```

---

## 4. 后台异步协程与可选 GPU 节点扩展协议

1. **默认单进程后台协程（内置于 `apps/api` FastAPI lifespan，零额外容器）**：
   - `studio_jobs` 消费协程（`queue_lane='default'`）：通过 PostgreSQL `LISTEN studio_job_ready` + 1 秒兜底轮询，执行 `SELECT ... FOR UPDATE SKIP LOCKED LIMIT 4` 拉取任务；
   - `drive_sync_jobs` 消费协程：基于 `httpx.AsyncClient` 执行 8 MiB 分片 Google Drive Resumable Upload + 5s 防抖更新 `.project_manifest.json`；
   - `engines/doc_compiler` 在 `asyncio` 线程池或独立子进程中执行 6 端确定性编译，复用单个异步 Playwright 浏览器实例渲染小红书 3:4 PNG 套图；
   - `engines/video_ffmpeg.py` 使用 `asyncio.create_subprocess_exec("ffmpeg", ...)` 安全执行多轨 NLE 渲染与抽帧。
2. **可选 GPU 算力节点（同一份 Python 代码库，零新语言）**：
   - CPU 云服务器默认不启用 GPU 通道，自动使用云端商业 API 跑通全部四大场景；
   - 当部署到带显卡的机器或挂载独立 GPU 节点时，只需安装 `uv sync --extra gpu` 并以 `python -m app.cli gpu-worker` 启动，直接连接同一 PostgreSQL 消费 `queue_lane='gpu'` 任务（ComfyUI 路由、Faster-Whisper、Librosa Beat-Snap、Headless Blender 重拓扑与绑骨），无需引入额外跨语言协议。

---

## 5. 完整 `.env.example` 环境变量契约（本机 vs 云服务器双套参考）

```bash
# ===== 1. 运行模式与服务监听 =====
# local: 本机单人模式（仅监听 127.0.0.1，可自动进入默认工作区）
# server: 云服务器/团队模式（如给 Muse 使用，强制登录鉴权 + 禁用本地磁盘直写）
APP_MODE=local
HOST=127.0.0.1
PORT=4390
PUBLIC_BASE_URL=http://127.0.0.1:4390

# ===== 2. 数据库（PostgreSQL 17 唯一状态底座） =====
DATABASE_URL=postgresql://studio:studio_dev_password@127.0.0.1:5432/creator_studio
DATABASE_URL_TEST=postgresql://studio:studio_dev_password@127.0.0.1:5432/creator_studio_test

# ===== 3. 安全密钥（生产必填，至少 32 字节随机值） =====
# 用于 AES-256-GCM 加密数据库中的模型 API Key 与 Google OAuth 凭据（openssl rand -hex 32）
APP_ENCRYPTION_KEY=0000000000000000000000000000000000000000000000000000000000000000
# 用于签发 Cookie Session 与一次性签名下载链接（openssl rand -hex 32）
APP_SIGNING_SECRET=1111111111111111111111111111111111111111111111111111111111111111

# ===== 4. 媒体存储驱动（local-cas | s3） =====
STORAGE_DRIVER=local-cas
# 生产云服务器指向挂载数据盘（如 /data/cas），严禁指向旧 library/ 或 .studio-local/
CAS_ROOT=/tmp/creator-studio-dev-cas
MAX_UPLOAD_BYTES=4294967296

# 仅当 STORAGE_DRIVER=s3 时填写（兼容 AWS S3 / Cloudflare R2 / MinIO / 阿里云 OSS）
S3_ENDPOINT=
S3_REGION=auto
S3_BUCKET=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=

# ===== 5. 开发测试与外部引擎开关 =====
# true: 使用确定性 Mock Provider（0 费用跑通全流程开发与 E2E 测试）
# false: 调用真实云端模型 API（可在系统设置页面按工作区动态配置加密 Key）
ENABLE_MOCK_PROVIDERS=true
FFMPEG_BIN=ffmpeg
FFPROBE_BIN=ffprobe

# ===== 6. 可选 GPU / 本地重算力扩展开关（CPU 云服务器可留空） =====
# api: 全功能默认 | worker: 独立 default 队列消费者 | gpu-worker: 消费 gpu 队列
APP_ROLE=api
COMFYUI_BASE_URL=
BLENDER_BIN=blender

# ===== 7. 可选本机初始化默认管理员（仅 APP_MODE=server 首次初始化使用） =====
BOOTSTRAP_OWNER_EMAIL=
BOOTSTRAP_OWNER_PASSWORD=
```
