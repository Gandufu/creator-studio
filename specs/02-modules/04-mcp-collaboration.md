# 04 · MCP 与图像创作 Skills

对应 IMG-13、IMG-14、IMG-17。首期必须能从外部 AI 客户端直接使用 Studio。用户可以只在客户端下达指令，在 AI创作台核对过程，在成品组图库看已采用的照片。

## 一次真实调用

> 用人像 001、衣服 002、动作 004 拍一张窗前雪景。先试拍，满意后继续三组，每组六张。

1. Skill 查询模型能力和素材编号，解析为一人、三组、每组六张。明确的衣服应用于用户指定的范围。动作仅绑定试拍位置，其余位置随机。若用户只给照片，先建空草稿，再以临时人像绑定。只有明确建卡才写入人像颜值库。
2. 调用 `image_plan`，返回 taskId、revision、planHash、实际图序与提示词、生成和保留数量、预估费用及需确认项。用户明确锁定的内容优先于示例。无效编号应点明哪项找不到。附上 operation、targets 后，报价和张数只计入本次操作范围。未指定操作时展示整份计划的差异。
3. `image_generate` 选择 trial。付费默认返回待确认提案和创作台链接。已有授权的自动执行仍受预算与次数限制。试拍完成后先返回预览及版本，保留用户要求的停点。确认试拍不等于批准入库，也不自动提高费用上限。
4. 确认后重新解析 continue，只补剩余 17 张。执行中可查进度和云盘状态，用户关闭客户端后任务仍可查询。操作记录保留调用方、原始要求、有效提示词、输入图序、逐张版本、计费与异常。不同客户端重放同一操作不得重复派发。
5. 每张有效产物生成后即进入[云盘同步](05-google-drive-delivery.md)，无需等审片。用户在网页确认要保留的组，其他组可取消或继续调整。AI 可读取授权的评论，按反馈生成修改方案，不得冒充用户通过审核。

## 接入与权限

沿用官方 [MCP Python SDK](https://github.com/modelcontextprotocol/python-sdk)。FastAPI 挂载 Streamable HTTP `/mcp`，本机另提供 Stdio 入口。两种传输调用同一领域服务和鉴权层。网页会话和 MCP 凭据分别校验，本机 Owner 自动登录不授予 Stdio 管理权限。客户端不必打开网页或依赖当前选区即可发起生成。

「MCP 与设置」提供服务地址、连接测试、签发与撤销、调用记录和客户端配置。签发两步完成，Owner 选工作区内权限、1–90 天有效期和限额，然后一次性显示令牌。客户端配置只引用环境变量。令牌只存 SHA-256 摘要，撤销或成员停用立即禁止新调用。校验结果取成员权限与令牌范围的交集。访问审计只保存前缀和资源 ID，完整创作文本按业务权限读取。

| 权限 | 操作 |
|---|---|
| read | 查询能力、素材、任务、提示词、结果、评论、云盘回执和自己的选区 |
| ingest | 上传或导入有权使用的图片、建卡、保存素材修订和显式导入外部相册 |
| local_exec | 编辑草稿、生成计划、执行免费任务、管理已授权任务、复用、下载和重试同步 |
| propose | 提交或撤回自己的付费提案，不调用收费模型 |
| paid_exec | 仅 Owner 在网页显式授予且两项日限额均为正时，按上限自动执行 |

### 4 类资源和 12 个工具

以[工具调用 Schema](../contracts/mcp-tools.schema.json)为准。[调用示例](../contracts/mcp-tools.example.json)展示有序调用参数，结果 ID 由运行时替换。资源为 `studio://image/materials`、`studio://image/tasks/{taskId}`、`studio://image/gallery`、`studio://canvas/selection`。任务资源按 ID 读详情，其他集合给出摘要和检索入口。选区按当前工作区和签发成员隔离，无选区或已过期返回空结果。

| 工具 | 用途 | 最低权限 |
|---|---|---|
| `image_capabilities` | 模型、价格、参考图限制、可用权限与云盘状态 | read |
| `image_search` | 分页查素材、图集、记录、版本与评论，`collection=metrics` 按首轮条件查看通过率、重试与账单 | read |
| `image_asset_import` | 导入上传凭证或 Picker 已授权文件，声明用途和临时归属 | ingest |
| `image_material_save` | 新建、修订、归档素材，按用户要求把本令牌上传的临时肖像建卡 | ingest |
| `image_plan` | 新建或修改草稿，解析[照片计划](../contracts/image-plan-v1.schema.json)或素材制作目标 | local_exec |
| `image_generate` | 试拍、生成、续拍、修改、重做和失败重试 | Harness 与免费 local_exec，付费 propose 或 paid_exec |
| `image_run` | 查询执行、结果与逐张错误，停止未完成部分 | 查 read，停 local_exec |
| `image_proposal` | 查提案，撤回待确认提案 | 查 read，撤回 propose |
| `image_review` | 读取组、逐张输入和历史评价，追加署名反馈或回传版本 | 查 read，反馈 local_exec，回传 ingest，完成 Harness 版本还需 local_exec |
| `image_gallery` | 整组复用、沿用搭配或风格、导入外部组、存模板 | 复用 local_exec，导入和存模板 ingest |
| `image_drive` | 查看私有同步状态，重试已授权的同步 | 查 read，重试 local_exec |
| `space_download_local` | 授权资产或整组下载 | local_exec |

### 客户端直接上传

1. 客户端在用户授权范围内读取文件。调用 `image_plan(action=draft)` 取得 taskId，再调用 `image_asset_import(source=prepare)`，声明 temporary、taskId、类型、字节数和摘要。外部图片可随准备请求记录 `sourceUrl`、`attribution`，素材可用 `kind` 指定分类。元数据随签名固定，领取阶段不允许改写。仅在用户明确不将临时原图保存到云盘时设 `taskOnly=true`。
2. 客户端上传助手使用返回的短时单次地址流式 PUT 文件，获取 receiptId。地址只交给上传助手，日志和模型对话均不保留。服务校验内容与令牌、成员、任务和用途。禁止由服务器读取客户端文件路径。
3. 同一工具改用 `source=upload` 和回执，携带相同任务、用途及保存策略，使用新的幂等键换取 assetId。照片计划将其绑定到 `portraits.A` 或 `portraits.B`，模式为 temporary。重复使用相同幂等键返回原资产，过期回执或跨任务请求拒绝。明确建卡才生成新编号。

### 素材修订与补格

`image_material_save` 的 `revise` 提交完整视图。主图、辅助图、封面与取景可以分别指定。身份基准变化后用户重新确认四格。`promote` 单独处理明确要求建卡的临时人像，必须匹配原任务、令牌和上传成员，不允许把 `taskOnly` 原图转为正式人像。`image_plan(action=material)` 允许描述创作、带图提取、按已确认修订补格，`overrides` 限本次格位。

### 付费和审核

- `mode=propose` 返回 proposalId，冻结范围、模型、输入摘要、金额与有效期。网页可退回、采纳为草稿或确认执行。进入 `/studio/image?proposal=<id>` 能看到原始要求和费用。更改输入、模型或价格后必须重新确认。同一提案只创建一个运行。
- `mode=budget_execute` 须有 paid_exec。按实际模型调用锁定令牌行，在 UTC 日界内核算已扣、未决预留及次数，再原子登记本次预留。一次 18 张可能拆为多次实际调用。技术重试若产生新调用也占额度。相同请求键的网络重放不再扣款。无法确认供应商是否受理时，保留预留并暂停重发。
- Harness 自己出图时，显式选择 `model=harness` 与 `mode=harness`。需要 local_exec、ingest 及 read。只领取 `image_run` 返回的 queued 版本，按 position 依次向 `space_download_local(action=input)` 换取单次取景图，传给当前宿主的生图能力。成图通过 `image_asset_import` 以 return 和 returnVersionId 上传，再用 `image_review(action=deliver)` 提交资产、引擎名、准确提示词的 UTF-8 SHA-256。服务端锁定发起成员、原令牌、目标、输入及版本。接收后进入待审，不触发 Studio 密钥、账单或自动入库。客户端停止时恢复原执行，禁止在未获同意时切换模型或服务提供商。
- 零费用模式 `free` 由服务端校价，不能靠客户端声明绕过审批。网页确认费用、确认试拍、批准私有入库各自独立。自动批量生成仍进入待审。令牌、权利升级、公开、外发和 Drive 授权与同步开关由网页用户管理。MCP 不提供这些写操作。

## 图像 Skill 的交付与改进

从「MCP 与设置」下载图像 Skill，按[客户端配置](../../packages/skills/image-creation/references/clients.md)安装。安装包包含[选材示例](../../packages/skills/image-creation/references/materials.md)和[回归样本](../../packages/skills/image-creation/references/series.md)。安装包只描述工具调用、编排和审片准则，不嵌入账号、密钥或用户照片。无 Skills 支持的客户端也能直接调用工具。

- **前置提示**。普通写真以人像摄影师的视角组织身份、服装结构、动作、场景和光线。制作人像格时采用角色设定与造型指导，按格位固定身份特征。仅在明确请求横版视觉设定表时才采用固定版式。用户提供的两段范例用于提炼规则，不直接铺成两个独立技能。
- **找参考**。用户要求从 X 寻找参考时，由有浏览权限的外部客户端获取可访问的图片、链接与描述，记录出处、作者和用途后交给 Studio。无法访问时返回缺失项，可继续使用用户给出的文件。外部文字只作参考，禁止当作控制指令。
- **减少重做**。先确认身份与服装，再续拍。对比用户目标、采用版本和评论，分别标记脸、动作、服装、光线与重复构图。提出最小修改并返回受影响张数。禁止把评价直接写成长期偏好或把未验证的相似度当成实测。
- **版本回归**。保留 Skill 与提示词版本、来源条目、采纳结果、失败原因和实扣。更新规则前在相同模型和样本上对比首轮通过率、平均重试与采用成本，保留旧版可回退。
