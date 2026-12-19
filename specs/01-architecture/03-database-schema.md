# 03 · PostgreSQL 17 图像数据模型

[建表 SQL](0001_initial.sql) 定义首期 35 张表（图像与通用基础 26 张、MCP 5 张、Google Drive 4 张）、约束、索引和触发器。[验证 SQL](verify-image-schema.sql) 只使用构造数据。正式工程由 SQLAlchemy 2 和 Alembic 管理 `0001_initial`，建表脚本是空库对照基线。正式应用执行 `alembic upgrade head`。初始迁移冻结这份基线，后续扩展逐版验证升级与回滚。已有部署必须先比较实际 schema，再制定向前迁移与回滚方案。

## 增量迁移

[0002_storage_receipts](../../apps/api/alembic/versions/0002_storage_receipts.py) 在 35 张表上补充操作字段。`image_assets` 保存文件显示名、用途、归档目录和短期回执，回执关联提交人、可选 MCP 令牌及到期和领取时间。未领取的资产不得用于创作或同步。`drive_files.folder_key` 记录要解析的相对目录，消费者定位到准确父目录后才上传。`model_attempts.usage` 保存供应商报告的用量，实扣未知时不推测。回滚这一版本会移除这些扩展信息，只在可丢弃的测试库中执行。

[0003_material_inputs](../../apps/api/alembic/versions/0003_material_inputs.py) 为素材制作单列输入用途 `source`，人物位固定为 0。由原图提取衣物、动作或补角色格时记录原始图序及取景，素材不会混入照片的构图参考。已有此类版本时拒绝降级。`material_revisions.profile` 保存特征、固定描述、辅助格、四格确认和单格提示词，`material_views` 独立保存主图与封面。标签及特征增加 GIN 索引。

[0004_harness_returns](../../apps/api/alembic/versions/0004_harness_returns.py) 增加 `image_assets.return_version_id`，用工作区内复合外键绑定回传目标。一次上传最多关联一个产出版本。Harness 路径沿用 `image_runs` 和 `shot_versions`，记录客户端、引擎、图序与提示词摘要，不生成 Studio 供应商调用或预算流水。

[0005_review_delivery](../../apps/api/alembic/versions/0005_review_delivery.py) 给相册增加展示修订号，给导入条目保留所选视图，给评论保留可选的 AI 署名。Drive 清单在同一文件映射中保留已排队的内容和相册修订，使多进程可恢复上传并按原 fileId 更新。原片映射不带清单内容。

## 先分清四个粒度

一次三组六张创建 1 个任务、3 条组记录、18 个照片位置。试拍加续拍对应 2 次操作，第一次生成 1 个版本，第二次生成 17 个版本。只改一张动作再产生 1 个新版本。通过第二组后新增 1 个相册和 6 个条目，其他组仍可编辑。查看一张图可以沿相册条目、照片版本、输入顺序、素材修订追溯到文件。

## 表与归属

| 领域 | 表 | 关键字段和约束 |
|---|---|---|
| 身份与授权 | `users`、`workspaces`、`workspace_members`、`sessions` | 邮箱忽略大小写唯一。成员决定角色，登录态绑定工作区和用户，令牌仅存摘要 |
| 治理 | `audit_logs`、`provider_credentials` | 请求、操作者、动作及资源。每个工作区或个人在同一提供商仅一个有效加密凭据 |
| 存储 | `image_blobs`、`image_assets` | 工作区内按 SHA-256 去重文件。资产分别保存来源、署名、权利、父图和临时任务归属 |
| 编号 | `image_counters`、`image_materials` | 工作区内按 `person/wear/pose/template` 分配整数编号。模板和衣服独立发号，归档不回收 |
| 素材历史 | `material_revisions`、`material_views` | 每次采纳产生完整新修订。`profile` 保存分类和特征。按修订存格位、通道、取景与主图/封面。人像格位 1–32，空格不占行 |
| 编排 | `image_tasks`、`image_groups`、`image_shots` | 任务存发起人、来源、外部任务号、意图、用途、草稿与修订。组号在任务内唯一，张号在组内唯一。审核在组，当前目标与选中版本在张 |
| 执行 | `image_runs`、`shot_versions` | 一次请求冻结计划、请求摘要、预算及授权。一个位置每次操作至多一版，保留父版、输入摘要、提示词、模型参数与输出 |
| 参考血缘 | `version_bindings`、`version_inputs` | 前者存谁用了哪套素材或随机策略，后者存真正发给模型的图序、资产、裁切与基准版本 |
| 运行明细 | `studio_jobs`、`model_attempts`、`image_events` | 每版本至多一个任务队列项，真实调用逐次留账。工作区事件序号用于重连补发 |
| 审片 | `review_comments` | 评论精确关联版本、用户与时间，1–500 字。最后浏览位置按用户和组保存在客户端 |
| 成品与导入 | `gallery_albums`、`gallery_items`、`imported_bindings` | 组封面、风格、组号及顺序。成品条目绑定已通过版本，外部导入条目可单独补标人物、动作和衣服 |
| AI 接入 | `mcp_tokens`、`active_canvas_selections` | 令牌关联工作区成员、权限、有效期、币种、每日金额和次数上限。选区按成员隔离并过期 |
| 调用与提案 | `mcp_calls`、`mcp_proposals` | 调用关联令牌、幂等键、输入摘要、Skill 版本、任务与运行。提案冻结计划和费用，每份提案至多对应一个已批准运行 |
| 自动执行预算 | `mcp_budget_ledger` | 每次模型尝试一笔，关联令牌、运行、队列项、幂等键及 UTC 预算日期。实扣直接引用 `model_attempts` |
| 云盘授权 | `drive_connections`、`drive_folder_maps` | 每个工作区至多一个有效连接。记录云盘账号、根目录、加密刷新令牌和人工确认。按连接和用途定位目录 |
| 云端原件 | `drive_files`、`drive_sync_jobs` | 每个连接按资产或相册清单唯一映射。记录预期摘要、父目录、文件大小、回执、唯一在途队列项、已确认偏移与加密上传会话 |

## 写入约定

- 除全局用户和工作区自身，所有查询和关联均带 `workspace_id`。实体 ID 由应用分配 UUIDv7，关系表用组合键。时间用 `timestamptz`，对外统一 UTC。引用默认禁止级联删除。归档从候选列表隐藏，历史快照保留。
- 发号使用 `INSERT … ON CONFLICT (workspace_id,scope) DO UPDATE SET last_no=image_counters.last_no+1 RETURNING last_no`。初始值 1。相册作用域为 `album:` 加有序人物稳定标识与风格键的规范化摘要，临时或随机人物用任务内连续身份键，匿名导入单列。组号仅用于展示。事件使用独立作用域 `event`，在变更事务内分配。
- `image_tasks.draft` 可不完整。提交前校验[照片计划](../contracts/image-plan-v1.schema.json)，按 1 起始展开到组、张。`image_runs.plan` 保留本次可见坐标、解析后的修订、修改范围、确认信息和编排版本。生成人像格、动作或衣服时使用对应 `purpose` 与目标修订、格位清单，由同一队列分批执行，单次不超过 12 格。采纳写回素材，不能进入照片审核。
- `shot_versions.source_item_id` 保留从图库复用的原条目。`actor_slot` 取 1、2 对应 A、B，0 用于整张参考。`mode` 分库内、临时和随机。`continuity_key` 标识同一个人、同一组穿搭或当前姿势。`snapshot` 保存当时名称、编号、视图、人物特征和已解析选择。`input_spec` 存裁切、通道及复用用途。临时图仅原任务可引用，显式建卡重新创建正式资产记录，可复用同一文件。
- 工作区、任务、组、张和版本以复合外键约束。`target_id` 表示当前需要的版本，`selected_id` 表示保留展示的成功版本。新请求失败时两者可以不同。终态版本禁止覆盖，重做或回传新增版本。入库要求两者一致，审核、相册、封面和条目必须同事务完成。延迟约束在提交时检查数量、版本与文件。单张外部导入也以一个相册保存，在全部图片展示。
- `image_runs.limit_minor`、`model_attempts.reserved_minor/charged_minor` 用该次操作币种的最小单位。未结算为 NULL。工作区内请求键、供应商请求键唯一，同一队列项至多一个未决调用。技术重试和重新创作的计数见[接口与队列](04-api-and-worker-contracts.md)。

## 数据库与服务的分工

服务必须在同一事务锁定任务、审核组和受影响位置，按固定顺序检查版本号、成员权限、目标坐标、素材可用性、输入连续编号、照片完整性和预算。首次提交后数据库限制人数、任务用途、组张数量和坐标。改变这些维度或修改已通过组派生新草稿。写入已确定的绑定、输入和素材修订后只读，禁止跨组移动明细、篡改资产来源或绕开角色权限。执行端必须单独验证提供商回执与图片内容。外键与检查约束不能代替这些校验。

## 外部 AI 与云盘的事务边界

- `mcp_calls` 的幂等范围为工作区、令牌及调用方请求键。下游 `image_runs.idempotency_key` 派生自调用 ID，避免不同令牌的键互相占用。调用记录保留资源 ID 与输入摘要，素材、图序和提示词仍从照片版本追溯。付费提案确认时锁定提案和任务，校验输入、有效期、授权和价格后一次性写入运行及审核者。
- 人工确认以 `confirmed_by/confirmed_at` 表示。自动扣费运行指定同币种 `budget_token_id`，不得伪造人工确认。服务按令牌、运行、队列顺序加行锁。自动执行在同一事务创建 reserved 尝试与预算记录，校验运行总额和每日双限额后才能请求提供商。已入账预留禁止事后调高。对账只更新同一尝试的实扣，未知费用保留预留。
- `image_assets.cloud_policy` 默认 drive。明确排除上传的临时原片为 task_only，测试替身为 test。后两者禁止进入云盘映射。`image_blobs.object_key` 是可重建的缓存位置，长期原件按 `drive_files.remote_file_id` 找回。已授权和已解析目录的图片与映射、队列一并提交。缺连接或目录时，通过按资产查询缺失映射的记录定位待处理文件，授权后按确认范围补齐。
- `drive_files` 的目标只能是一个资产或一份相册清单。上传前绑定原件大小与摘要，完成后同事务写回父目录、远端 ID、大小、摘要、校验时间和队列状态。重试更新原队列行。仅检查通过的映射可释放缓存。断开时清除刷新和上传会话密文，停止剩余工作，保留映射。服务管理账号授权、状态迁移、流式回读和远端真实性。

## 隔离验证

以下命令只对新建的、无业务数据的 PostgreSQL 17 测试库执行一次。测试脚本可重复执行，末尾回滚测试数据，保留表结构。

```bash
psql -X -v ON_ERROR_STOP=1 "${DATABASE_URL_TEST:?}" -f specs/01-architecture/0001_initial.sql
psql -X -v ON_ERROR_STOP=1 "${DATABASE_URL_TEST:?}" -f specs/01-architecture/verify-image-schema.sql
```

覆盖三组六张、1 + 17、角色同号、跨区文件、临时引用、错配图序用途、重复请求、未知扣费、取消恢复、越界组张、隐藏人物、缺图、替身、已通过版本、重复入库、导入分流、MCP 幂等、授权与日限额、Drive 确认、偏移、错误摘要、断开与回执保留。脚本只验证数据库行为，服务端并发、真实模型执行和浏览器交互另见[验收清单](../03-implementation/acceptance-checklist.md)。
