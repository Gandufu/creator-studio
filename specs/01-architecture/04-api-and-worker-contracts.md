# 04 · 图像 API、事件与队列契约

本页约定正式工程的 `/api/v1`。原型不依赖这些接口。路径中的 ID 使用 UUID。请求与响应使用 camelCase，数据库使用 snake_case，时间采用 UTC ISO 8601。工作区、用户与来源由服务端注入。

## 统一约定

- 成功响应为 `{data,meta:{requestId}}`，列表追加 `meta.page/pageSize/total`，页码从 1 开始。创作记录默认 12 条，按更新时间倒序、ID 稳定排序。流媒体与 SSE 例外。
- 非 2xx 统一为 `{error:{code,message,details,requestId}}`。400 参数错误，401 未登录，403 越权或缺少人工确认，404 不存在或跨区，409 修订、幂等键或状态冲突，413 文件过大，415 格式不支持，422 引用、能力或预算不满足，429 限流，503 服务不可用。`details` 附带受影响的组号、张号、人物位与字段路径。
- 写草稿、切换版本和审核传 `If-Match` 对应的整数修订。运行必须有 `Idempotency-Key`。同工作区同键同请求摘要返回原结果，异参返回 `409 IDEMPOTENCY_CONFLICT`。先识别重放，再判断旧修订。审核或切换版本、改变待审目标均递增组修订。AI 外部任务号按工作区去重。来源及调用主体写入审计，不能信任请求正文中的权限、费用和批准状态。

## 路由

下表省略统一前缀，`:id` 指资源 ID。`GET` 列表支持 `q/page/pageSize`，筛选变化回到第一页。含临时人像的请求先创建空草稿，上传时关联该任务。

| 接口 | 输入和结果 |
|---|---|
| `POST /auth/login`、`POST /auth/logout`、`GET /auth/me` | 签发、撤销会话，返回当前成员、工作区和角色 |
| `GET /image/models`、`PUT /image/providers/:id` | 获取模型能力、尺寸和计价，Owner 更新凭据时只返回配置状态 |
| `POST /image/assets`、`GET /image/assets/:id/content` | multipart 分块上传。用途为素材、临时人像、画面参考、回传或外部导入。响应含资产 ID、摘要、尺寸与权限。内容支持 206 |
| `GET /image/materials`、`POST /image/materials`、`GET /image/materials/:id` | 按 `kind/number/tags` 和领域特征查询。新建时原子发号，返回当前修订和视图 |
| `POST /image/materials/:id/revisions`、`POST /image/materials/:id/archive` | 提交完整格位或多视图修订、主图、封面与特征。归档保留历史 |
| `POST /image/tasks`、`GET /image/tasks/:id`、`PATCH /image/tasks/:id` | 新建、恢复和保存草稿。`purpose` 为 photo、person、wear、pose。返回 taskId、revision、draft 和当前组张状态 |
| `POST /image/tasks/:id/resolve` | 输入草稿修订、模型与范围，返回 planHash、坐标、图序、提示词、需执行与保留数量、依赖、能力冲突和费用上限。无模型调用 |
| `POST /image/tasks/:id/runs` | 提交 planHash、revision、operation、targets、模型参数和用户确认的预算。返回 202、runId 与实际创建的版本。过期决策重新预览 |
| `GET /image/runs/:id`、`POST /image/runs/:id/stop` | 查询进度、逐张状态与费用。停止未完成执行，未决结果仍对账 |
| `GET /image/groups`、`GET /image/groups/:id` | 已提交的照片组，支持 source、reviewState、执行状态、标题、编号、提示词及评论检索。详情按张返回版本和输入 |
| `GET /image/shots/:id/versions`、`POST /image/shots/:id/select` | 返回历史。明确采用旧成功版时同时恢复对应输入及目标，增加组修订 |
| `POST /image/versions/:id/comments` | 非空正文，最长 500 字。返回作者、时间和版本 ID |
| `POST /image/groups/:id/review` | action 取 cancel、restore 或 approve。仅网页有权成员可通过。返回 reviewState、revision、albumId |
| `GET /image/albums`、`GET /image/albums/:id`、`PATCH /image/albums/:id` | view 取 albums、images、styles。人物、风格、编号和来源分面。仅调整展示信息、封面和顺序 |
| `POST /image/albums/import`、`POST /image/albums/:id/reuse` | 导入已校验外部图片和出处。复用选项为单张搭配、整组、构图或风格。生成独立草稿，显式存模板时分配编号 |
| `POST /image/exports` | 指定授权资产或相册 ID，签发单图或组包下载。兑换时原子写入以票据 UUID 为主键的消费审计，重放拒绝 |

## 计划和派发

照片计划以 [JSON Schema](../contracts/image-plan-v1.schema.json) 和[三组六张示例](../contracts/image-plan-v1.example.json)为准。示例编号仅用于测试夹具。A/B 分人，数组下标加 1 为组号和张号。单人禁止出现 B。缺失人像、穿搭、动作字段等同 `mode=random`。`number` 采用正整数，界面补足三位。`revisionId/viewId` 可指定，解析后必须绑定到同一有效素材。临时身份只能使用当前任务的上传资产。整组复用以 `sourceItemId` 追溯原条目，`outfitOverrides` 仅保留原相册已确认的逐张穿搭差异，服务校验来源与修订，未设置差异时继承当组穿搭。服务另验各组等长、视图类别、访问权、数量限制、有效提示词和基准依赖。

- `trial` 仅一个位置，`continue` 选缺失位置，`generate` 首次完整派发，`update` 选发生变化的位置，`reroll` 主动重做，`retry` 选择已确认失败项，`upload` 绑定逐张回传的资产。回传无需队列或外部费用。素材任务提交 `materialId/revisionId/slots` 或来源资产与目标类型，独立于照片计划，生成后由人确认采用。
- 以规范化输入、素材修订和视图、有效提示词及版本、模型参数、基准等计算逐张 `input_hash`。新操作生成独立 `image_runs`。事务内锁定任务、组和位置，复核授权、版本和摘要，记录操作与每张目标版本。已完成的匹配版本不重派。准备好参考的版本写入 `studio_jobs`，其余保持 planned。提交后通知工作进程。
- 依据[提示词分工](../02-modules/03-image-series.md)编排图序。随机项由服务解析并复用同一身份或组内穿搭。基准图或提供商身份句柄就绪后，回填真实输入、图序、最终提示词与依赖摘要，再派发后续任务。保存实际输入与用户选择的差异。超出授权或模型能力时停下，不擅自删图或降级。

## 队列、费用和事件

1. 事务内发 `NOTIFY studio_job_ready`，提交后生效，另有轮询兜底。按工作区与队列筛选到期的 queued、retrying，依次按 priority、run_after、created_at、id 排序，`FOR UPDATE SKIP LOCKED` 限量领取。标记 running、租约持有者与截止时间后提交，远程调用不占数据库事务。
2. 锁定 `image_runs` 行，在同一币种内将已结算实扣与未结算预留合计。加本次预留不得超过已确认上限。记 `model_attempts` 和唯一供应商请求键后调用。免费上限为零。没有明确价格或计费上限时禁止付费执行。
3. 续租、提交结果和释放租约均校验持有者及本次领取序号。失联、超时或租约过期先按供应商请求键核对。已发送但结论不明时标记 unknown，保留额度，禁止再扣。确认未受理或可安全重试才退避重试。相同供应商键的网络重放不新增实扣。主动重做必须新操作。
4. 成功结果写入文件后再提交版本。过期结果不覆盖新目标。失败保存错误和已知实扣，尚未核实的金额保持空值。任务状态由各张汇总，部分成功仍可预览。停止执行、取消审核与退费彼此独立。
5. 通过审核锁定组，校验 pending、修订和全部目标，写 reviewed_by、审核时间、成品条目、封面、事件与审计。已通过组的相同批准请求返回已有相册，已取消组需先恢复。导入不伪造通过事件。
6. `GET /api/v1/events/stream` 以工作区内单调序号为 SSE id，支持 `Last-Event-ID`。事件包括 `run.started`、`shot.updated`、`run.finished`、`group.approved`、`group.cancelled`、`group.restored`，仅携带资源 ID、状态和修订。业务写入与事件同事务。重连按序补发，客户端去重。游标过期则重取列表与详情。查询鉴权与 REST 相同。

## 环境变量

| 用途 | 配置 |
|---|---|
| 服务 | `APP_MODE=local/server`、`APP_ROLE=api/worker`、`HOST`、`PORT`、`PUBLIC_BASE_URL`。本机只监听回环地址，默认 4390 |
| 数据 | `DATABASE_URL`、`DATABASE_URL_TEST` 必须隔离。生产独立生成 `APP_ENCRYPTION_KEY`、`APP_SIGNING_SECRET`，各 32 字节随机值。初始化 Owner 使用一次性引导凭据 |
| 存储 | `STORAGE_DRIVER=local-cas/s3`、`CAS_ROOT`、`MAX_UPLOAD_BYTES` 上限 4294967296。对象存储按需配置 `S3_ENDPOINT`、`S3_REGION`、`S3_BUCKET`、`S3_ACCESS_KEY_ID`、`S3_SECRET_ACCESS_KEY` |
| 测试 | `ENABLE_MOCK_PROVIDERS=true`，测试目录与真实工作区隔离。示例环境文件不写可用密钥 |
