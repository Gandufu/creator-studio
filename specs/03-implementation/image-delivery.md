# 图像创作首期验收记录

2026-12-19 · [需求 IMG-01 至 IMG-17](../00-overview/01-product-vision.md) · [验收口径](acceptance-checklist.md)

本机正式服务已完成一次 Harness 实拍与回传。真实模型样本为 1 张，等待创作者审核。组图编排、预算故障与云盘断线使用隔离数据验证。真实 Google Drive 账号和 Studio 付费模型尚未联调，首期外部发布验收保留这两项。

## T0 至 T4

| 阶段 | 实现入口 | 数据与事件 |
|---|---|---|
| T0 | [服务入口](../../apps/api/app/main.py)、[迁移](../../apps/api/alembic/versions/)、[MCP](../../apps/api/app/modules/mcp/) | PostgreSQL 17，35 张业务表，迁移至 `0005_review_delivery`。HTTP 和 Stdio 采用独立于网页会话的令牌 |
| T1 | [文件](../../apps/api/app/storage/)、[模型](../../apps/api/app/providers/image.py)、[执行](../../apps/api/app/modules/jobs/)、[云盘](../../apps/api/app/modules/drive/) | Studio 逐次登记模型调用与费用，Harness 按版本回传。`run.started`、`shot.updated`、`run.finished` 与 `drive.updated` 可断点补查 |
| T2 | [三库](../../apps/web/src/features/materials/)、[素材服务](../../apps/api/app/modules/materials/)、[可安装 Skill](../../packages/skills/image-creation/SKILL.md) | 按类型发号，素材修订和视图独立。临时图片绑定原任务，明确建卡后产生新资产 |
| T3 | [编辑器](../../apps/web/src/features/creation/)、[编排](../../apps/api/app/modules/creation/) | 冻结组张范围、输入图序、基准、提示词与价格，计划变化后重算差异。测试样片和真实输入分别取基准 |
| T4 | [记录与审核](../../apps/web/src/features/records/)、[成品组图库](../../apps/web/src/features/gallery/)、[审核事务](../../apps/api/app/modules/review/) | 评论随版本，审核随组。`group.approved`、成品与选中版本同事务写入。复用生成独立草稿 |

## 一次实拍

独立客户端通过 Studio MCP 解析人像 001、穿搭 002、动作 004。依次领取雪宁的主肖像取景、绛红轻纱披帛、坐姿白模。`image-creation@1.0.0`、`portrait-2`、3∶4 竖幅、Codex image_gen，单次输出 1086 × 1448 的 PNG。原始要求为古宅木窗、侧脸望雪、庭院逆光，发丝和纱料保留细节。

- 三张输入顺序、实际取景、458 字提示词和当前版本可从「AI创作台 → 查看」核对。原图下载 2,455,011 字节，与客户端结果逐字节相同。1920 × 1080 本机单次打开审片到预览解码为 254 ms。
- 一个成功版本，状态待审核。Studio 模型派发 0 次，预留和记账均为 0。测试令牌已撤销。没有批准该版本，也没有上传到真实云盘。
- 人物侧脸、绛红穿搭和雪窗光线清晰。动作参考更接近正面坐姿，成图手臂位置与白模存在差异。单张结果无法评估跨张身份保持、真实首轮通过率或费用降幅。

## 逐项核验

本机使用 PostgreSQL 17.10、Python 3.12、Node 22 和 Google Chrome 159.0.8154.108。浏览器访问已构建的 React 页面、FastAPI 与隔离数据库，模拟服务仅替换外部提供商。

| 编号 | 实测结果与证据 |
|---|---|
| A01 | 手动和 AI 记录合并，检索编号和评论，13 组按 12 + 1 分页。[查询与分页](../../apps/api/tests/test_review.py) |
| A02–A04 | 单图建卡、32 格重新打开、主辅与封面、姿势和穿搭多视图导入。浏览器本机提取姿态、服装选区及手动修正。临时身份、显式建卡和仅限任务的原片分别核对。[素材](../../apps/api/tests/test_materials.py) · [客户端](../../apps/api/tests/test_skill.py) |
| A05–A07 | 单人、双人、留空随机，3 × 6 与上限 6 × 12。第 2 组第 4 张试拍，续拍 17 张。按动作、穿搭、人物变更分别新增 1、6、18 版。失败基准不扩散，重复请求不增加派发。[组图](../../apps/api/tests/test_series.py) |
| A08–A10 | 逐张评论、回传、历史、取消与恢复、并发批准、失败回滚。七张换装相册沿用前四张青衣与后三张绛红。选图下载并核对 ZIP 清单。[审片](../../apps/api/tests/test_review.py) · [成品](../../apps/api/tests/test_delivery.py) |
| A11–A12 | 比较初始 DDL 和迁移，回滚、再升级与库内约束验证。服务器未登录、写来源、会话撤销、Range、签名与去重。两个消费者争抢、租约中断、未知受理暂停。实际 SSE 从事件 3 重连后收到 4、5。[数据库](../../apps/api/tests/test_migrations.py) · [身份](../../apps/api/tests/test_auth.py) · [执行](../../apps/api/tests/test_execution.py) |
| A13–A14 | HTTP 与 Stdio 发现 12 个工具和 4 类资源。网页签发、握手、撤销。提案并发批准只产生一次运行，100 限额并发预留两笔 60 只通过一笔。[协议](../../apps/api/tests/test_protocol.py) · [提案](../../apps/api/tests/test_proposals.py) |
| A15–A16 | 隔离云盘完成目录确认、开启、暂停、补传、断开、8 MiB 分片续传、回执丢失恢复及缓存缺失回读。真实 OAuth、Picker、远端配额与账号权限变化待带账号核验。[存储](../../apps/api/tests/test_storage.py) |
| A17 | 从服务获取安装包并在独立目录加载，通过本机 HTTP MCP 执行 1 + 17、获取反馈、临时人像与动作组合。隔离样本有 18 个版本回执，只通过第 2 组，产生 6 个相册条目及 1 份云盘清单。[联合流程](../../apps/api/tests/test_joint.py) · [回传](../../apps/api/tests/test_harness.py) |

## 复核入口

[启动与配置](../../README.md) · [浏览器场景](../../apps/web/e2e/workflows.spec.ts) · [视觉检查](../../apps/web/e2e/visual.spec.ts)

- `make gen-types`、`make check`、`make test`、`make build` 全部通过。校验 30 份文档、SVG 与图像契约，Pyright 零报错、零警告，41 项服务端检查和 1 项前端检查通过。
- `make ui-test` 启动独立回环服务和后台 Chrome。6 条连续操作流程通过，修改后复核了涉及的 4 条流程和全部视口。2560 × 1440、1920 × 1080、1440 × 900 和 390 × 844 各检查深浅两种主题。每种组合留存 15 张页面截图及一份布局记录，共 120 张，控制台错误与布局异常均为 0。结果位于 `STUDIO_QA_OUTPUT` 指定目录下的 `screens/`。
- 本次未配置实际模型密钥。OpenAI 和 Gemini 只核对请求格式、返回解析和隔离计费路径。外部验收需在实际部署独立确认出图、供应商账单、Google 授权、Picker 选图、Drive 文件摘要和远端回读。
