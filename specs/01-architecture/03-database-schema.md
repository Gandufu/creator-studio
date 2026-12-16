# 03 · PostgreSQL 17 完整数据模型与 DDL 规范（`0001_initial` 全新起步）

> 本仓库为全新工程，**彻底摒弃旧版历史迁移号**，由 SQLAlchemy 2 + Alembic 生成 `0001_initial` 统一建表。所有业务表自第一天起即带有 `workspace_id` 多租户/团队隔离边界，本机单人模式与云服务器（Muse 团队）模式共享同一套表结构。

---

## 1. 全局建表约定

1. **主键**：全部业务表主键为 `uuid`（应用层生成 **UUIDv7**，按时间有序、索引局部性极佳）。
2. **时间戳**：统一使用 `timestamptz NOT NULL DEFAULT now()`，所有时间在库内以 UTC 存储。
3. **软删除与归档**：核心实体（`projects`、`assets`、`inspiration_cases`）采用 `archived_at timestamptz NULL` 软归档，不物理删断血缘；临时会话与选区可物理删除。
4. **租户边界**：除 `users`、`sessions` 外，所有业务表均有 `workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE`，且所有查询索引均以 `workspace_id` 为前导列。
5. **机密字段**：所有 `*_encrypted` 字段均为 `text`，格式固定为 `v1:<base64_iv>:<base64_tag>:<base64_ciphertext>`（AES-256-GCM）。

---

## 2. 核心领域 ER 关系总览

```mermaid
erDiagram
  workspaces ||--o{ workspace_members : has
  users ||--o{ workspace_members : joins
  users ||--o{ sessions : owns
  workspaces ||--o{ spaces : owns
  spaces ||--o| projects : "1:1 for project space"
  projects ||--o{ project_tasks : contains
  projects ||--o{ channel_deliverables : publishes
  spaces ||--o{ asset_stacks : groups
  spaces ||--o{ asset_collections : packs
  asset_collections ||--o{ asset_collection_items : includes
  asset_stacks ||--o{ assets : versions
  assets ||--o{ asset_derivatives : compiles_to
  assets ||--o{ reference_variants : has_angles_channels
  assets ||--o{ asset_lineage : "parent/child"
  assets ||--o{ asset_comments : reviewed_by
  workspaces ||--o{ inspiration_cases : curates
  inspiration_cases ||--o{ inspiration_items : has
  workspaces ||--o{ studio_recipes : saves
  workspaces ||--o{ studio_documents : edits
  workspaces ||--o{ studio_timelines : edits
  workspaces ||--o{ studio_jobs : queues
  workspaces ||--o| drive_connections : connects
  drive_connections ||--o{ drive_folder_maps : maps
  drive_connections ||--o{ drive_sync_jobs : syncs
  workspaces ||--o{ mcp_tokens : authorizes
  mcp_tokens ||--o{ mcp_budget_ledger : charges
  workspaces ||--o{ mcp_proposals : reviews
  workspaces ||--o{ provider_credentials : stores
```

---

## 3. 全量数据表详细规格（29 张核心表）

### 3.1 身份、团队与审计（5 张）

#### `workspaces`
| 列名 | 类型 | 约束 | 说明 |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | PK | 工作区 ID |
| `slug` | `text` | `UNIQUE NOT NULL` | URL 唯一标识（如 `default`、`muse-studio`） |
| `name` | `text` | `NOT NULL` | 显示名称 |
| `public_gallery_enabled` | `boolean` | `NOT NULL DEFAULT false` | 是否开放 `/gallery` 公开灵感馆 |
| `created_at` / `updated_at` | `timestamptz` | `NOT NULL` | 时间戳 |

#### `users`
| 列名 | 类型 | 约束 | 说明 |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | PK | 用户 ID |
| `email` | `text` | `UNIQUE NOT NULL` | 小写邮箱 |
| `display_name` | `text` | `NOT NULL` | 昵称 |
| `password_hash` | `text` | `NULL` | Argon2id 哈希（Google 登录可空） |
| `google_sub` | `text` | `UNIQUE NULL` | Google OAuth Subject ID |
| `account_type` | `text` | `NOT NULL DEFAULT 'member'` | `member`（工作室成员） \| `reader`（公开灵感馆读者） |
| `avatar_url` | `text` | `NULL` | 头像 |
| `created_at` / `updated_at` | `timestamptz` | `NOT NULL` | 时间戳 |

#### `workspace_members`
- `id (uuid PK)`, `workspace_id (uuid FK)`, `user_id (uuid FK)`, `role (text NOT NULL)`（`owner | admin | editor | viewer`）, `created_at`。
- 唯一索引：`UNIQUE (workspace_id, user_id)`。

#### `sessions`
- `id (uuid PK)`, `user_id (uuid FK)`, `active_workspace_id (uuid FK)`, `token_hash (text UNIQUE NOT NULL)`（SHA-256 of cookie token）, `expires_at (timestamptz NOT NULL)`, `ip (text)`, `user_agent (text)`, `created_at`。

#### `audit_logs`
- `id (uuid PK)`, `workspace_id (uuid FK)`, `actor_type (text NOT NULL)`（`user | mcp_token | system`）, `actor_id (text NOT NULL)`, `action (text NOT NULL)`（如 `asset.copyright.upgrade`, `mcp.tool.call`, `drive.disconnect`）, `target_type (text)`, `target_id (uuid NULL)`, `detail (jsonb NOT NULL DEFAULT '{}')`, `created_at`。
- 索引：`(workspace_id, created_at DESC)`。

---

### 3.2 平行双模空间、项目与跨模态看板（4 张）

#### `spaces`（统一空间容器，终结“先建项目”强绑定）
| 列名 | 类型 | 约束 | 说明 |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | PK | 空间 ID |
| `workspace_id` | `uuid` | `FK NOT NULL` | 所属工作区 |
| `kind` | `text` | `NOT NULL` | `global`（`00_Global_Assets`） \| `sandbox`（`01_Quick_Drafts`） \| `project`（项目专属） |
| `slug` | `text` | `NOT NULL` | 目录名（如 `00_Global_Assets`、`01_Quick_Drafts`、`cyber-valkyrie`） |
| `name` | `text` | `NOT NULL` | 显示名 |
| `created_at` / `updated_at` | `timestamptz` | `NOT NULL` | 时间戳 |
- 约束：`UNIQUE (workspace_id, slug)`；每个 `workspace_id` 保证有且仅有 1 条 `kind='global'` 与 1 条 `kind='sandbox'`（部分唯一索引 `WHERE kind IN ('global', 'sandbox')`）。

#### `projects`
| 列名 | 类型 | 约束 | 说明 |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | PK | 项目 ID |
| `workspace_id` | `uuid` | `FK NOT NULL` | 所属工作区 |
| `space_id` | `uuid` | `UNIQUE FK -> spaces(id)` | 绑定的项目资料空间（1:1） |
| `name` | `text` | `NOT NULL` | 项目名（如 `赛博女武神新游宣发`） |
| `slug` | `text` | `NOT NULL` | 对应 Drive `Projects/<slug>` |
| `preset_type` | `text` | `NOT NULL DEFAULT 'campaign'` | `campaign | fashion | game_asset | content_series` |
| `cover_asset_id` | `uuid` | `NULL` | 项目封面图资产 ID |
| `spec` | `jsonb` | `NOT NULL DEFAULT '{}'` | 严格符合 `specs/contracts/project-spec.schema.json`（锁定肖像/白模/服装、Brand Kit、3D 面数/骨骼规范） |
| `archived_at` | `timestamptz` | `NULL` | 归档时间 |
| `created_at` / `updated_at` | `timestamptz` | `NOT NULL` | 时间戳 |

#### `project_tasks`（Linear 跨模态任务看板 × Frame.io 审阅态）
- `id (uuid PK)`, `workspace_id (uuid FK)`, `project_id (uuid FK -> projects(id))`, `title (text NOT NULL)`, `description (text DEFAULT '')`, `column_key (text NOT NULL)`（`todo_image | video_edit | doc_publish | game3d_vfx | done`）, `position (integer NOT NULL DEFAULT 0)`, `priority (text NOT NULL DEFAULT 'medium')`（`urgent | high | medium | low`）, `review_status (text NOT NULL DEFAULT 'in_progress')`（`in_progress | pending_review | changes_requested | approved`）, `primary_asset_id (uuid NULL)`, `assignee_id (uuid NULL)`, `source_feedback_id (uuid NULL)`, `due_at (timestamptz NULL)`, `created_at`, `updated_at`。
- 索引：`(workspace_id, project_id, column_key, position)`。

#### `channel_deliverables`（CS-17 渠道运营与复盘）
- `id (uuid PK)`, `workspace_id (uuid FK)`, `project_id (uuid FK)`, `channel (text NOT NULL)`（`xiaohongshu | wechat_mp | douyin | x_twitter | bilibili`）, `title (text NOT NULL)`, `readiness (text NOT NULL DEFAULT 'draft')`（`draft | cover_only | ready | published`，缺视频只能标 `cover_only` 严禁伪报 `ready`）, `asset_id (uuid NULL)`, `publish_url (text NULL)`, `metrics (jsonb NOT NULL DEFAULT '{}')`（views/likes/bookmarks/top_questions）, `published_at (timestamptz NULL)`, `created_at`, `updated_at`。

---

### 3.3 统一资料空间、全模态垂直分库、版本堆叠、主题套包、多视角变体、血缘与批注（8 张）

> **三大组织维度边界清晰，永不混淆**：
> - `asset_stacks` = 同一资产的**纵向迭代版本**（`v1 → v2 → v3`）；
> - `reference_variants` = 同一参考资产的**多视角 × 技术通道**（正/侧/背/斜侧/俯/仰 × 参考图/白模/深度/法线）；
> - `asset_collections` = 一组同风格/同角色/同主题的**横向套包**（如「盛唐风 12 张穿搭」「角色立绘+三视图+壁纸」「发布会全套 PPT/公众号/小红书母版」「角色入引擎模型+PBR+VFX 整包」）。

#### `asset_stacks`（Playbook 纵向版本堆叠容器）
- `id (uuid PK)`, `workspace_id (uuid FK)`, `space_id (uuid FK -> spaces(id))`, `title (text NOT NULL)`, `modality (text NOT NULL)`（`image | video | document | model3d | vfx | audio`）, `latest_asset_id (uuid NULL)`, `version_count (integer NOT NULL DEFAULT 1)`, `created_at`, `updated_at`。

#### `assets`（全平台统一资产事实源）
| 列名 | 类型 | 约束 | 说明 |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | PK | 资产 ID |
| `workspace_id` | `uuid` | `FK NOT NULL` | 工作区 |
| `space_id` | `uuid` | `FK -> spaces(id) NOT NULL` | 当前归属空间（支持一键从 `sandbox` 转正 `UPDATE space_id` 移入正式项目） |
| `stack_id` | `uuid` | `FK -> asset_stacks(id) NOT NULL` | 所属版本堆叠 |
| `version_no` | `integer` | `NOT NULL DEFAULT 1` | 堆叠内版本号（`v1, v2, v3...`） |
| `name` | `text` | `NOT NULL` | 展示文件名 |
| `modality` | `text` | `NOT NULL` | 模态大类：`image | video | document | model3d | vfx | audio` |
| `vertical_library` | `text` | `NOT NULL DEFAULT 'general'` | **全模态垂直分库标识**——图像：`portrait | costume | pose | scene`；视频：`camera_motion | shot_clip | bgm_sfx | subtitle_style`；文档：`ppt_master | xhs_skin | wechat_block | excel_model`；游戏：`mesh_character | pbr_material | vfx_fx | pixel_tileset`；通用：`general` |
| `drive_subdir` | `text` | `NOT NULL` | `Images | Videos | Docs_Publish | Game_3D_VFX | Root`（Google Drive 物理目录保持 4 大类不拆碎） |
| `mime_type` | `text` | `NOT NULL` | MIME（含 `model/gltf-binary`, `application/vnd.openxmlformats-officedocument.*` 等） |
| `size_bytes` | `bigint` | `NOT NULL` | 字节大小（支持最大 `4 GiB`） |
| `sha256` | `char(64)` | `NOT NULL` | 流式计算的 SHA-256 校验和 |
| `storage_driver` | `text` | `NOT NULL` | `local-cas | s3 | cloud_only_evicted` |
| `storage_key` | `text` | `NOT NULL` | CAS 相对键或 S3 Object Key |
| `thumb_storage_key` | `text` | `NULL` | 预览缩略图键（WebP/PNG） |
| `copyright_status` | `text` | `NOT NULL DEFAULT 'needs_review'` | **`needs_review`（新建/导入强制默认）** \| `owned` \| `licensed` \| `open_reference` |
| `facets` | `jsonb` | `NOT NULL DEFAULT '{}'` | 按 `vertical_library` 词典驱动的特征分面（如服装 `{"style":["realistic"],"category":["chinese-dynasties"],"garment":["tang"]}`、视频 `{"camera":["dolly_in"],"bpm":["120"]}`、文档 `{"scene":["launch"],"tone":["cyber"]}`、游戏 `{"rig":["unity_humanoid"],"poly_tier":["15k-25k"]}`） |
| `tags` | `text[]` | `NOT NULL DEFAULT '{}'` | 自由标签数组（GIN 索引） |
| `recipe` | `jsonb` | `NOT NULL DEFAULT '{}'` | 生成配方（Prompt、Model、Seed、槽位锁定参数、拓扑面数） |
| `metadata` | `jsonb` | `NOT NULL DEFAULT '{}'` | 宽高、时长、FPS、面数/骨骼数、Sprite 网格、是否含 Alpha 通道等 |
| `drive_file_id` | `text` | `NULL` | 已同步的 Google Drive File ID |
| `drive_sync_status` | `text` | `NOT NULL DEFAULT 'not_synced'` | `not_synced | queued | uploading | verified | failed` |
| `created_by` | `uuid` | `NULL` | 创建人 |
| `archived_at` | `timestamptz` | `NULL` | 软归档 |
| `created_at` / `updated_at` | `timestamptz` | `NOT NULL` | 时间戳 |
- 关键索引：
  - `(workspace_id, space_id, modality, vertical_library, created_at DESC)`
  - `(workspace_id, sha256)`
  - `GIN (facets)`、`GIN (tags)`

#### `asset_collections`（全模态通用主题套包 / 风格组图 / 角色档案 / 母版整包）
- 用途：将一组同风格、同角色或同任务的多个资产聚合为 1 张封面套包卡（不刷屏瀑布流），支持一键整包查看、单图加入选料篮、打包导出或供 MCP 整组检索。
- 列：`id (uuid PK)`, `workspace_id (uuid FK)`, `space_id (uuid FK -> spaces(id))`, `modality (text NOT NULL)`（`image | video | document | game3d | mixed`）, `vertical_library (text NOT NULL DEFAULT 'general')`, `collection_kind (text NOT NULL)`（`style_set` 如盛唐风套图 | `character_pack` 角色立绘+三视图+壁纸 | `shot_pack` 分镜套组 | `brand_kit_pack` 文档全套母版 | `game_unit_pack` 角色入引擎整包）, `title (text NOT NULL)`, `subtitle (text NOT NULL DEFAULT '')`, `cover_asset_id (uuid NULL REFERENCES assets(id))`, `shared_prompt (text NOT NULL DEFAULT '')`, `shared_traits (jsonb NOT NULL DEFAULT '[]')`, `facets (jsonb NOT NULL DEFAULT '{}')`, `source_url (text NULL)`, `item_count (integer NOT NULL DEFAULT 0)`, `archived_at (timestamptz NULL)`, `created_by (uuid NULL)`, `created_at`, `updated_at`。
- 索引：`(workspace_id, space_id, modality, vertical_library, created_at DESC)`、`GIN (facets)`。

#### `asset_collection_items`（套包明细与角色定位）
- 列：`id (uuid PK)`, `workspace_id (uuid FK)`, `collection_id (uuid FK -> asset_collections(id) ON DELETE CASCADE)`, `asset_id (uuid FK -> assets(id) ON DELETE CASCADE)`, `role_label (text NOT NULL DEFAULT '')`（如 `立绘 / 三视图 / 壁纸`、`唐装正面 / 背面细节`、`封面页 / KPI 页`、`高模 / 4K PBR / 刀光 VFX`）, `order_index (integer NOT NULL DEFAULT 0)`, `item_note (text NOT NULL DEFAULT '')`, `created_at`。
- 唯一约束：`UNIQUE (collection_id, asset_id)`。

#### `asset_derivatives`（同一资产的多格式可下载派生物）
- 用途：例如一份 `document` 资产同时挂 6 个派生文件（`docx / pptx / xlsx / html / wechat_html / xhs_zip`）；一份 `model3d` 资产同时挂 `glb / unity_fbx_zip / ue5_fbx_zip`。
- 列：`id (uuid PK)`, `workspace_id (uuid FK)`, `asset_id (uuid FK -> assets(id) ON DELETE CASCADE)`, `format_key (text NOT NULL)`, `filename (text NOT NULL)`, `mime_type (text NOT NULL)`, `size_bytes (bigint NOT NULL)`, `sha256 (char(64) NOT NULL)`, `storage_driver (text NOT NULL)`, `storage_key (text NOT NULL)`, `drive_file_id (text NULL)`, `created_at`。
- 唯一约束：`UNIQUE (asset_id, format_key)`。

#### `asset_lineage`（跨空间有向血缘图，支持全局库/草稿箱/跨项目溯源）
- 列：`id (uuid PK)`, `workspace_id (uuid FK)`, `parent_asset_id (uuid FK -> assets(id))`, `child_asset_id (uuid FK -> assets(id))`, `relation (text NOT NULL)`（`portrait_slot | pose_slot | costume_slot | mask_slot | video_first_frame | video_last_frame | video_ingredient | video_extend | doc_embed | ortho_source | derived_version`）, `created_at`。
- 唯一约束：`UNIQUE (parent_asset_id, child_asset_id, relation)`。

#### `reference_variants`（参考素材多视角 × 多通道变体，吸收自 Frame Set `tbl_ref_image` 并打通 3D 预演）
- 用途：一条姿势/白模、角色或服装参考资产（`assets`）可挂载多个视角（`正面 / 侧面 / 背面 / 俯视 / 仰视 / 斜侧面`），且每个视角并存 `参考图 / 素体白模 / 深度图 / 法线图` 通道变体；合成台选槽可直接挑选具体视角与通道，场景 4 3D 预演导出的 Clay/Depth 亦直写本表。
- 列：`id (uuid PK)`, `workspace_id (uuid FK)`, `asset_id (uuid FK -> assets(id) ON DELETE CASCADE)`, `view_angle (text NOT NULL)`（`front | side | back | top | low | three_quarter`）, `channel_kind (text NOT NULL)`（`reference | mannequin | depth | normal`）, `storage_driver (text NOT NULL)`, `storage_key (text NOT NULL)`, `mime_type (text NOT NULL)`, `width (integer NULL)`, `height (integer NULL)`, `sha256 (char(64) NOT NULL)`, `is_default (boolean NOT NULL DEFAULT false)`, `created_at`。
- 唯一约束：`UNIQUE (asset_id, view_angle, channel_kind)`。

#### `asset_comments`（Frame.io 帧/时间码批注）
- 列：`id (uuid PK)`, `workspace_id (uuid FK)`, `asset_id (uuid FK)`, `author_id (uuid FK -> users(id))`, `timecode_ms (integer NULL)`（视频时间码毫秒）, `pin_xy (jsonb NULL)`（图片/3D 坐标 `{x, y}`）, `body (text NOT NULL)`, `resolved (boolean NOT NULL DEFAULT false)`, `created_at`。

---

### 3.4 灵感与提示词、批量采集与公开灵感馆（4 张）

#### `inspiration_cases`
- `id (uuid PK)`, `workspace_id (uuid FK)`, `kind (text NOT NULL)`（`visual_case | prompt_only | character_pack`）, `title (text NOT NULL)`, `status (text NOT NULL DEFAULT 'draft')`（`draft | pending_review | published | archived`，普通清单与 X 采集统一默认 `draft`，仅人工网页可核准 `published`）, `category (text NULL)`（未知留空，严禁盲目写死默认值）, `target_model (text NULL)`（未知留空）, `ai_suggested_category (text NULL)`, `ai_suggested_model (text NULL)`, `author (text NULL)`, `source_key (text NULL)`（如 `x` / `manual` / `studio`）, `external_id (text NULL)`（与 `source_key` 构成去重键）, `rights (jsonb NOT NULL DEFAULT '{}')`（`{license, evidenceUrl}`）, `tags (text[] DEFAULT '{}')`, `source_url (text NULL)`, `source_hash (char(64) NULL)`, `prompt_original (text NOT NULL DEFAULT '')`, `prompt_zh (text NOT NULL DEFAULT '')`, `prompt_language (text NULL)`, `summary_zh (text DEFAULT '')`, `created_by (uuid NULL)`, `created_at`, `updated_at`。
- 去重唯一索引：`UNIQUE (workspace_id, source_key, external_id) WHERE source_key IS NOT NULL AND external_id IS NOT NULL`。

#### `inspiration_items`（多图逐词拆解 + 远程 URL 轻量化 + AI 5 槽可替换模板）
- `id (uuid PK)`, `workspace_id (uuid FK)`, `case_id (uuid FK -> inspiration_cases(id) ON DELETE CASCADE)`, `order_index (integer NOT NULL)`, `asset_id (uuid NULL)`（仅当本地缓存或本地导入时关联 CAS）, `external_image_url (text NULL)`（外部案例默认仅存远程 URL，零磁盘浪费，用于创作时按需拉入 CAS）, `width (integer NULL)`, `height (integer NULL)`, `alt (text NOT NULL DEFAULT '')`, `inherit_case_prompt (boolean NOT NULL DEFAULT true)`, `prompt_original (text NOT NULL DEFAULT '')`, `prompt_zh (text NOT NULL DEFAULT '')`, `observable_traits (jsonb NOT NULL DEFAULT '[]')`, `inferred_notes (jsonb NOT NULL DEFAULT '[]')`, `template_slots (jsonb NULL)`（AI 自动拆解出的 5 槽可替换模板：`{scene, subject, costume, pose_camera, lighting_style}`）, `created_at`。

#### `collect_batches`（清单预检与 X/Twitter 批量采集）
- `id (uuid PK)`, `workspace_id (uuid FK)`, `source_type (text NOT NULL)`（`manifest | x_urls`）, `status (text NOT NULL)`（`preview | running | paused | completed | failed`）, `total_count (integer)`, `imported_count (integer)`, `duplicate_count (integer)`, `failed_count (integer)`, `payload (jsonb NOT NULL)`, `created_by (uuid NULL)`, `created_at`, `updated_at`。

#### `gallery_feedback`（公开灵感馆访客反馈）
- `id (uuid PK)`, `workspace_id (uuid FK)`, `case_id (uuid NULL)`, `reader_user_id (uuid NULL)`, `message (text NOT NULL)`, `status (text NOT NULL DEFAULT 'unread')`（`unread | read | converted_task`）, `converted_task_id (uuid NULL)`, `created_at`。

---

### 3.5 四大创作台工程态、可复用配方库、PG 任务队列与画布实时选区（5 张）

#### `studio_recipes`（可复用 4 槽角色/图像配方库，吸收自 Frame Set `tbl_user_recipe` + 版本派生）
- 用途：收藏并版本化管理「主图 + 人像 + 服装 + 姿势视角/通道 + 画风 + 表情 + 蒙版 + 确定性编排顺序与提示词」组合，支持一键复用到图像合成台、派生新版本、复制配方供外部工具使用及 MCP 检索。
- 列：`id (uuid PK)`, `workspace_id (uuid FK)`, `project_id (uuid NULL)`, `parent_recipe_id (uuid NULL REFERENCES studio_recipes(id))`, `name (text NOT NULL)`, `base_asset_id (uuid NULL)`, `portrait_asset_id (uuid NULL)`, `costume_asset_id (uuid NULL)`, `pose_asset_id (uuid NULL)`, `pose_variant_id (uuid NULL REFERENCES reference_variants(id))`, `style_preset (text NOT NULL DEFAULT 'cinematic')`, `expression_mode (text NOT NULL DEFAULT 'natural')`（`keep_base | natural | custom`）, `aspect_ratio (text NOT NULL DEFAULT '3:4')`, `resolution (text NOT NULL DEFAULT '2K')`, `keep_mask_enabled (boolean NOT NULL DEFAULT false)`, `reference_order (jsonb NOT NULL DEFAULT '[]')`（确定性排序后的参考图槽位序列）, `composed_prompt (text NOT NULL DEFAULT '')`, `manual_overrides (jsonb NOT NULL DEFAULT '{}')`（用户手动改过的段落，切画风时不覆盖）, `source_case_id (uuid NULL)`, `created_by (uuid NULL)`, `created_at`, `updated_at`。

#### `studio_documents`（场景 3 `DocAST v1` 工程态）
- `id (uuid PK)`, `workspace_id (uuid FK)`, `space_id (uuid FK)`, `title (text NOT NULL)`, `theme_id (text NOT NULL DEFAULT 'pro-blue')`, `ast (jsonb NOT NULL)`（严格符合 `specs/contracts/doc-ast-v1.schema.json`）, `published_asset_id (uuid NULL)`, `updated_by (uuid NULL)`, `created_at`, `updated_at`。

#### `studio_timelines`（场景 2 `TimelineProjectV2` 多轨工程态）
- `id (uuid PK)`, `workspace_id (uuid FK)`, `space_id (uuid FK)`, `title (text NOT NULL)`, `aspect_ratio (text NOT NULL DEFAULT '16:9')`, `fps (integer NOT NULL DEFAULT 24)`, `timeline (jsonb NOT NULL)`（严格符合 `specs/contracts/timeline-v2.schema.json`）, `shot_pool (jsonb NOT NULL DEFAULT '[]')`, `rendered_asset_id (uuid NULL)`, `created_at`, `updated_at`。

#### `studio_jobs`（PostgreSQL `FOR UPDATE SKIP LOCKED` 统一异步任务队列）
| 列名 | 类型 | 约束 | 说明 |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | PK | 任务 ID |
| `workspace_id` | `uuid` | `FK NOT NULL` | 工作区 |
| `space_id` | `uuid` | `FK NOT NULL` | 目标落盘空间 |
| `job_type` | `text` | `NOT NULL` | `image.compose \| image.ortho \| image.matting \| video.generate \| video.extend \| video.render \| video.transcribe \| doc.compile \| game3d.generate \| game3d.retopo \| vfx.generate \| drive.sync \| cas.verify` |
| `queue_lane` | `text` | `NOT NULL DEFAULT 'default'` | `default`（Node 主进程消费） \| `media_python`（可选 Python GPU Sidecar 消费） |
| `status` | `text` | `NOT NULL DEFAULT 'queued'` | `queued \| running \| retrying \| succeeded \| failed \| canceled` |
| `priority` | `integer` | `NOT NULL DEFAULT 100` | 越小越优先 |
| `progress` | `integer` | `NOT NULL DEFAULT 0` | `0–100` |
| `progress_message` | `text` | `NOT NULL DEFAULT ''` | 当前阶段可读文案 |
| `input` | `jsonb` | `NOT NULL` | 任务入参（含 provider、model、slots、prompt） |
| `output` | `jsonb` | `NULL` | 产出资产 ID 与元数据 |
| `error_code` | `text` | `NULL` | 失败错误码 |
| `error_message` | `text` | `NULL` | 失败原因 |
| `idempotency_key` | `text` | `NULL` | 幂等键（`UNIQUE (workspace_id, idempotency_key) WHERE idempotency_key IS NOT NULL`） |
| `attempts` / `max_attempts` | `integer` | `DEFAULT 0 / 3` | 重试计数 |
| `run_after` | `timestamptz` | `NOT NULL DEFAULT now()` | 退避重试调度时间 |
| `locked_by` / `locked_at` | `text / timestamptz` | `NULL` | 消费者实例 ID 与租约时间（超时 5min 自动回收） |
| `created_by` | `uuid` | `NULL` | 触发用户 |
| `created_at` / `updated_at` | `timestamptz` | `NOT NULL` | 时间戳 |
- 关键拉取索引：`CREATE INDEX idx_studio_jobs_claim ON studio_jobs (queue_lane, priority, run_after) WHERE status IN ('queued', 'retrying');`

#### `active_canvas_selections`（MCP `studio://canvas/selection` 选区桥）
- `workspace_id (uuid FK)`, `user_id (uuid FK)`, `studio_kind (text NOT NULL)`（`image | video | doc | game3d`）, `node_id (text NOT NULL)`（即 DOM `data-studio-node-id`）, `payload (jsonb NOT NULL)`（元素参数与上游参考资产 IDs）, `updated_at (timestamptz NOT NULL)`。
- 主键：`PRIMARY KEY (workspace_id, user_id)`。

---

### 3.6 Google Drive 标准目录树与分片同步（3 张）

#### `drive_connections`
- `id (uuid PK)`, `workspace_id (uuid UNIQUE FK)`, `oauth_client_id (text NULL)`, `oauth_client_secret_encrypted (text NULL)`, `allow_gallery_google_login (boolean NOT NULL DEFAULT false)`, `connected_email (text NULL)`, `refresh_token_encrypted (text NULL)`, `root_folder_id (text NULL)`, `root_folder_name (text NULL)`, `auto_sync_enabled (boolean NOT NULL DEFAULT false)`, `status (text NOT NULL DEFAULT 'disconnected')`（`disconnected | connected | error`）, `updated_at`。

#### `drive_folder_maps`
- `id (uuid PK)`, `workspace_id (uuid FK)`, `connection_id (uuid FK)`, `space_id (uuid FK -> spaces(id))`, `subdir_key (text NOT NULL)`（`root | Images | Videos | Docs_Publish | Game_3D_VFX`）, `drive_folder_id (text NOT NULL)`, `drive_path (text NOT NULL)`, `manifest_file_id (text NULL)`, `updated_at`。
- 唯一约束：`UNIQUE (connection_id, space_id, subdir_key)`。

#### `drive_sync_jobs`
- `id (uuid PK)`, `workspace_id (uuid FK)`, `connection_id (uuid FK)`, `asset_id (uuid FK -> assets(id))`, `derivative_id (uuid NULL)`, `target_folder_id (text NOT NULL)`, `status (text NOT NULL)`（`queued | uploading | retrying | verified | failed | canceled`）, `resumable_session_uri (text NULL)`, `uploaded_bytes (bigint NOT NULL DEFAULT 0)`, `total_bytes (bigint NOT NULL)`, `drive_file_id (text NULL)`, `remote_sha256 (text NULL)`, `local_sha256 (char(64) NOT NULL)`, `verified_at (timestamptz NULL)`, `error_message (text NULL)`, `created_at`, `updated_at`。

---

### 3.7 MCP v3 令牌、AI 提案、原子预算账本与系统设置（6 张）

#### `mcp_tokens`
- `id (uuid PK)`, `workspace_id (uuid FK)`, `project_id (uuid NULL)`（NULL 表示工作区级，非 NULL 绑定单项目）, `name (text NOT NULL)`, `token_prefix (text NOT NULL)`（如 `cs_pat_9f2a`）, `token_hash (char(64) UNIQUE NOT NULL)`（SHA-256）, `scopes (jsonb NOT NULL)`（`{read, local_exec, ingest, propose, paid_exec}`）, `daily_budget_usd_cents (integer NOT NULL DEFAULT 0)`（0 = 禁止直接扣费）, `daily_call_limit (integer NOT NULL DEFAULT 0)`, `expires_at (timestamptz NOT NULL)`, `revoked_at (timestamptz NULL)`, `last_used_at (timestamptz NULL)`, `created_by (uuid FK)`, `created_at`。

#### `mcp_budget_ledger`（Tier 2 防 Agent 循环烧钱原子账本）
- `id (uuid PK)`, `workspace_id (uuid FK)`, `token_id (uuid FK -> mcp_tokens(id))`, `idempotency_ref (uuid NOT NULL)`, `tool_name (text NOT NULL)`, `estimated_usd_cents (integer NOT NULL)`, `actual_usd_cents (integer NULL)`, `usage_day (date NOT NULL)`（UTC 自然日）, `status (text NOT NULL)`（`reserved | settled | refunded`）, `created_at`。
- 唯一约束：`UNIQUE (token_id, idempotency_ref)`；扣费前在事务中对 `mcp_tokens` 行执行 `SELECT ... FOR UPDATE`，校验当日 `SUM(estimated_usd_cents) + current <= daily_budget_usd_cents` 与次数上限后插入 `reserved` 记录，彻底防并发超支。

#### `mcp_proposals`（Tier 2 默认待审提案）
- `id (uuid PK)`, `workspace_id (uuid FK)`, `project_id (uuid NULL)`, `token_id (uuid FK)`, `target_studio (text NOT NULL)`（`image | video | doc | game3d`）, `title (text NOT NULL)`, `source_case_id (uuid NULL)`, `payload (jsonb NOT NULL)`（锁定槽位、参数锁、Prompt）, `status (text NOT NULL DEFAULT 'pending')`（`pending | sent_to_studio | adopted | rejected`）, `reviewed_by (uuid NULL)`, `reviewed_at (timestamptz NULL)`, `created_at`。

#### `provider_credentials`（支持工作区统一托管 + 成员可选 BYOK 个人覆盖）
- `id (uuid PK)`, `workspace_id (uuid FK)`, `user_id (uuid NULL REFERENCES users(id))`（`NULL` 表示工作区统一托管密钥；非 `NULL` 表示成员个人 BYOK 密钥覆盖）, `provider_key (text NOT NULL)`（`gemini | openai | flux | qwen | doubao | pixai | veo | kling | tripo | meshy | comfyui`）, `display_name (text NOT NULL)`, `base_url (text NULL)`, `api_key_encrypted (text NULL)`, `api_key_masked (text NULL)`, `extra_config (jsonb NOT NULL DEFAULT '{}')`, `health_status (text NOT NULL DEFAULT 'unconfigured')`（`unconfigured | healthy | degraded | error`）, `last_checked_at (timestamptz NULL)`, `updated_at`。
- 唯一约束：`UNIQUE NULLS NOT DISTINCT (workspace_id, user_id, provider_key)`。

#### `workspace_settings`
- `workspace_id (uuid PK FK)`, `default_copyright_status (text NOT NULL DEFAULT 'needs_review')`, `sandbox_retention_days (integer NOT NULL DEFAULT 30)`, `allow_public_gallery (boolean NOT NULL DEFAULT false)`, `allowed_download_roots (text[] NOT NULL DEFAULT '{}')`（仅 `APP_MODE=local` 生效）, `updated_at`。

#### `dictionaries`（全模态垂直分库动态特征词典，兼容 Frame Set CSV 词典导入）
- `id (uuid PK)`, `workspace_id (uuid FK)`, `modality (text NOT NULL)`（`image | video | document | game3d | global`）, `vertical_library (text NOT NULL)`（如 `portrait | costume | pose | scene | camera_motion | ppt_master | mesh_character | vfx_fx`）, `facet_group (text NOT NULL)`（如 `style | category | garment | color | hair_length | hairstyle | body | action | camera | bpm | doc_scene | rig | poly_tier`）, `key (text NOT NULL)`, `label (text NOT NULL)`, `sort_order (integer NOT NULL DEFAULT 0)`, `sensitive (boolean NOT NULL DEFAULT false)`, `enabled (boolean NOT NULL DEFAULT true)`。
- 唯一约束：`UNIQUE (workspace_id, modality, vertical_library, facet_group, key)`。
