# 模块 05 · 本机 CAS × Google Drive 标准目录树 × 双通道本地下载（`/admin/drive` · `.page-medium 1160px`）

> 底层采用 **「本机流式 CAS 权威热库 + Google Drive 标准目录树异步分片镜像 + 本地零拷贝流式直下」** 三通架构，在保证 10ms 跨场景复用、离线可用与最小 OAuth 权限（免 Google CASA 审计）的前提下，让用户在平台资料空间与自己 Google Drive 客户端都能清晰管理与随时下载本地。

---

### 图像原型与归档范围

当前[图像原型](../../prototype/README.md)将导入素材、生成记录和作品保存在浏览器中。正式产品由用户授权并开启自动同步后，默认将已入库的图片原件、候选及修订版本镜像到对应空间。作品清单记录所选版本和顺序。多组引用同一原件时保留引用关系，待回传项和只有 URL 的案例不计入已同步文件。云盘同步与作品发布分别授权。

## 1. Google Drive 自动维护的标准物理目录树

通过 OAuth 2.0 + PKCE S256 + `drive.file` 最小范围绑定账号后（回调地址由 `PUBLIC_BASE_URL` 驱动，支持本机回环与云服务器 HTTPS），平台按工作区幂等创建并维护如下目录树（映射记录存于 `drive_folder_maps` 表）：

```text
/CreatorStudio_Workspace/
├── 00_Global_Assets/                # 全局公共复用库（御用模特肖像、通用人台白模、PPT母版、通用VFX）
├── 01_Quick_Drafts/                 # 自由创作模式（未选项目时）的默认归档区
└── Projects/
    └── 赛博女武神新游宣发/            # 新建项目时自动初始化
        ├── Images/                  # 原图、服装素材、透明抠图、T-Pose 三视图 (.png / .webp)
        ├── Videos/                  # 生成片段、最终成片 (.mp4)、多轨时间轴工程 (.json)
        ├── Docs_Publish/            # Word (.docx)、PPT (.pptx)、Excel (.xlsx)、HTML、小红书套图 (.zip)
        ├── Game_3D_VFX/             # 3D 模型 (.glb / .fbx)、4K PBR 贴图包 (.zip)、Alpha VFX 序列帧 (.png)
        └── .project_manifest.json   # 服务端 5 秒防抖单写，记录所有产物的 Prompt、输入参考图与血缘关系
```

### 权限与大文件流式工程约束
- **最小权限 + Picker 破局**：坚持 `drive.file` scope，应用拥有其所建根目录树下全部文件的读写、更新与回拉权限；若需导入用户在网盘外部手动放入的既有文件，通过前端 **Google Picker API** 点选授权后流式拉入本机 CAS。
- **彻底告别 Base64 OOM**：`BlobStorage`（默认 `local-cas`，可切 `s3`）支持 `4 GiB` 异步分块流式落盘与 3D/文档 MIME；后台同步协程直接以只读异步流读取已校验对象，按 **8 MiB 分片 Google Drive Resumable Upload**（预留 `files/generateIds` 防重传 + 断网断点续传），上传完成后回读远端 `id / parents / size / sha256Checksum`，一致方标记「云端已校验 · SHA-256 一致」。
- **冷热分层**：已通过 SHA-256 云端校验的大体积冷资产可释放本地热缓存（标记 `cloud_only_evicted`）；再次预览或下载时后端自动流式 `files.get?alt=media` 回拉重建热缓存。

---

## 2. 双通道本地下载（Local Download）

1. **单文件 / 多格式直下**：`GET /api/assets/{id}/download?format={raw|docx|pptx|xlsx|html|xhs_zip|glb|unity_fbx_zip|ue5_fbx_zip}`
   - 每张资料空间卡片与 Inspector 均提供醒目的 `[⬇️ 下载到本地]`（多格式资产自动弹出格式下拉）；底层走本地零拷贝流式直传或云端透明代理回拉。
2. **多选 / 项目整包 `.zip` 导出**：`POST /api/spaces/{spaceId}/export.zip`
   - 在「项目管理」或「资料空间」勾选多个跨模态资产或整个项目，后端使用 Python 流式压缩（`zipstream-ng`）边读边压输出标准目录结构 `.zip`（附 `manifest.json` 血缘与版权声明），支持 GB 级交付零临时大文件。

---

## 3. 配置与队列治理闭环（设置 → Google 云盘同步）

- **卡片 A · Google 应用配置 (OAuth)**：只读回调地址一键复制、客户端 ID、加密客户端密钥（留空保留）、**`允许灵感馆读者使用 Google 登录`** 复选框、定宽 `保存配置` 按钮。
- **卡片 B · 账号连接与根目录树**：已连接邮箱、根目录选择（3-Tab 弹窗：`可用文件夹 / 新建文件夹 / 输入编号`）、**`新产物自动镜像至对应目录`** 开关（开启前 1 句话确认弹窗）、`断开本机连接`（1 句话确认，已传云端文件保留）。
- **下半区 · 实时同步队列**：文件名搜索 + 6 状态筛选（`全部 / 排队中 / 分片上传中 / 等待重试 / 失败 / 已校验同步 / 已取消`）、分片进度条、SHA-256 核验回执、`查看文件 ↗` / `取消` / `幂等重试`。
- **顶栏全局入口**：点击顶栏 `Google Drive 同步状态胶囊` 随时弹出当前绑定账号的完整实时目录树与各子目录文件计数。
