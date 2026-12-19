-- PostgreSQL 17 · 首期图像生成 · 空库基线
-- 仅供对照 0001_initial 和在隔离空库验证，主键由应用分配 UUIDv7。
BEGIN;

CREATE TABLE users (
    id uuid PRIMARY KEY,
    email text NOT NULL,
    password_hash text NOT NULL,
    disabled_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_ci ON users (lower(email));

CREATE TABLE workspaces (
    id uuid PRIMARY KEY,
    name text NOT NULL CHECK (btrim(name) <> ''),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE workspace_members (
    workspace_id uuid NOT NULL REFERENCES workspaces(id),
    user_id uuid NOT NULL REFERENCES users(id),
    role text NOT NULL CHECK (role IN ('owner','admin','editor','viewer')),
    disabled_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,user_id)
);

CREATE TABLE sessions (
    id uuid PRIMARY KEY,
    workspace_id uuid NOT NULL,
    user_id uuid NOT NULL,
    token_hash bytea UNIQUE NOT NULL CHECK (octet_length(token_hash)=32),
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    CHECK (expires_at > created_at),
    FOREIGN KEY (workspace_id,user_id) REFERENCES workspace_members
);
CREATE INDEX sessions_member ON sessions (workspace_id,user_id,expires_at);

CREATE TABLE audit_logs (
    workspace_id uuid NOT NULL REFERENCES workspaces(id),
    id uuid NOT NULL,
    actor_type text NOT NULL CHECK (actor_type IN ('user','ai','system')),
    user_id uuid,
    request_id uuid NOT NULL,
    action text NOT NULL,
    resource_type text NOT NULL,
    resource_id uuid NOT NULL,
    details jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(details)='object'),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,id),
    FOREIGN KEY (workspace_id,user_id) REFERENCES workspace_members,
    CHECK (actor_type='system' OR user_id IS NOT NULL)
);
CREATE INDEX audit_resource ON audit_logs (workspace_id,resource_type,resource_id,created_at DESC);

CREATE TABLE provider_credentials (
    workspace_id uuid NOT NULL REFERENCES workspaces(id),
    id uuid NOT NULL,
    provider text NOT NULL,
    owner_id uuid,
    secret_encrypted text NOT NULL CHECK (secret_encrypted LIKE 'v1:%'),
    updated_at timestamptz NOT NULL DEFAULT now(),
    revoked_at timestamptz,
    PRIMARY KEY (workspace_id,id),
    FOREIGN KEY (workspace_id,owner_id) REFERENCES workspace_members
);
CREATE UNIQUE INDEX provider_active ON provider_credentials (workspace_id,provider,owner_id)
    NULLS NOT DISTINCT WHERE revoked_at IS NULL;

-- 原子发号。scope 为 person / wear / pose / template / album:<规范化分组键>。
CREATE TABLE image_counters (
    workspace_id uuid NOT NULL REFERENCES workspaces(id),
    scope text NOT NULL CHECK (btrim(scope)<>''),
    last_no bigint NOT NULL CHECK (last_no>0),
    PRIMARY KEY (workspace_id,scope)
);

CREATE TABLE image_tasks (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    created_by uuid NOT NULL,
    source text NOT NULL CHECK (source IN ('manual','ai')),
    source_ref text,
    purpose text NOT NULL DEFAULT 'photo' CHECK (purpose IN ('photo','person','wear','pose')),
    title text NOT NULL,
    instruction text NOT NULL DEFAULT '',
    people smallint NOT NULL CHECK (people BETWEEN 1 AND 2),
    group_count smallint NOT NULL CHECK (group_count BETWEEN 1 AND 6),
    shots_per_group smallint NOT NULL CHECK (shots_per_group BETWEEN 1 AND 12),
    draft jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(draft)='object'),
    revision bigint NOT NULL DEFAULT 1 CHECK (revision>0),
    state text NOT NULL DEFAULT 'draft' CHECK (state IN
        ('draft','queued','running','partial','succeeded','failed','cancelled')),
    parent_id uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    PRIMARY KEY (workspace_id,id),
    FOREIGN KEY (workspace_id,created_by) REFERENCES workspace_members,
    FOREIGN KEY (workspace_id,parent_id) REFERENCES image_tasks,
    CHECK (parent_id IS DISTINCT FROM id),
    CHECK (source<>'ai' OR nullif(btrim(source_ref),'') IS NOT NULL)
);
CREATE UNIQUE INDEX image_source_once ON image_tasks (workspace_id,source,source_ref) WHERE source_ref IS NOT NULL;
CREATE INDEX image_tasks_recent ON image_tasks (workspace_id,updated_at DESC,id) WHERE archived_at IS NULL;

CREATE TABLE image_blobs (
    workspace_id uuid NOT NULL REFERENCES workspaces(id),
    id uuid NOT NULL,
    sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
    byte_size bigint NOT NULL CHECK (byte_size BETWEEN 1 AND 4294967296),
    mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg','image/png','image/webp')),
    width integer NOT NULL CHECK (width>0),
    height integer NOT NULL CHECK (height>0),
    object_key text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,sha256),
    UNIQUE (workspace_id,object_key)
);

CREATE TABLE image_assets (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    blob_id uuid NOT NULL,
    created_by uuid NOT NULL,
    origin text NOT NULL CHECK (origin IN ('upload','generation','import','derived','mock')),
    source_url text,
    attribution text,
    rights text NOT NULL DEFAULT 'unverified' CHECK (rights IN ('unverified','owned','licensed','restricted')),
    parent_id uuid,
    temporary_task_id uuid,
    cloud_policy text NOT NULL DEFAULT 'drive' CHECK (cloud_policy IN ('drive','task_only','test')),
    CHECK (cloud_policy<>'task_only' OR temporary_task_id IS NOT NULL),
    CHECK ((origin='mock')=(cloud_policy='test')),
    is_temporary boolean GENERATED ALWAYS AS (temporary_task_id IS NOT NULL) STORED,
    created_at timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,id,is_temporary),
    FOREIGN KEY (workspace_id,blob_id) REFERENCES image_blobs,
    FOREIGN KEY (workspace_id,created_by) REFERENCES workspace_members,
    FOREIGN KEY (workspace_id,parent_id) REFERENCES image_assets,
    FOREIGN KEY (workspace_id,temporary_task_id) REFERENCES image_tasks,
    CHECK (parent_id IS DISTINCT FROM id)
);
CREATE INDEX image_asset_origin ON image_assets (workspace_id,origin,created_at DESC);
CREATE INDEX image_temporary ON image_assets (workspace_id,temporary_task_id) WHERE is_temporary;

CREATE TABLE image_materials (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    kind text NOT NULL CHECK (kind IN ('person','wear','pose','template')),
    number bigint NOT NULL CHECK (number>0),
    name text NOT NULL CHECK (btrim(name)<>''),
    tags text[] NOT NULL DEFAULT '{}',
    current_revision_id uuid,
    created_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,id,kind),
    UNIQUE (workspace_id,kind,number),
    FOREIGN KEY (workspace_id,created_by) REFERENCES workspace_members
);
CREATE INDEX material_list ON image_materials (workspace_id,kind,created_at DESC,id) WHERE archived_at IS NULL;

CREATE TABLE material_revisions (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    material_id uuid NOT NULL,
    kind text NOT NULL,
    revision integer NOT NULL CHECK (revision>0),
    name_snapshot text NOT NULL,
    profile jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(profile)='object'),
    created_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,id,kind),
    UNIQUE (workspace_id,material_id,id),
    UNIQUE (workspace_id,material_id,revision),
    FOREIGN KEY (workspace_id,material_id,kind) REFERENCES image_materials(workspace_id,id,kind),
    FOREIGN KEY (workspace_id,created_by) REFERENCES workspace_members
);
ALTER TABLE image_materials ADD CONSTRAINT material_owns_revision
    FOREIGN KEY (workspace_id,id,current_revision_id)
    REFERENCES material_revisions(workspace_id,material_id,id) DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE material_views (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    revision_id uuid NOT NULL,
    kind text NOT NULL,
    slot_no smallint NOT NULL CHECK (slot_no>0 AND (kind<>'person' OR slot_no<=32)),
    label text NOT NULL,
    angle text NOT NULL DEFAULT '',
    channel text NOT NULL DEFAULT 'photo' CHECK (channel IN ('photo','mannequin','skeleton','depth')),
    asset_id uuid NOT NULL,
    asset_is_temporary boolean NOT NULL DEFAULT false CHECK (NOT asset_is_temporary),
    crop jsonb CHECK (jsonb_typeof(crop)='array' AND jsonb_array_length(crop)=4),
    is_primary boolean NOT NULL DEFAULT false,
    is_cover boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,id,asset_id),
    UNIQUE (workspace_id,revision_id,slot_no),
    FOREIGN KEY (workspace_id,revision_id,kind) REFERENCES material_revisions(workspace_id,id,kind),
    FOREIGN KEY (workspace_id,asset_id,asset_is_temporary) REFERENCES image_assets(workspace_id,id,is_temporary),
    CHECK (kind='pose' OR channel='photo')
);
CREATE UNIQUE INDEX one_primary_view ON material_views (workspace_id,revision_id) WHERE is_primary;
CREATE UNIQUE INDEX one_cover_view ON material_views (workspace_id,revision_id) WHERE is_cover;

CREATE TABLE image_groups (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    task_id uuid NOT NULL,
    group_no smallint NOT NULL CHECK (group_no BETWEEN 1 AND 6),
    title text NOT NULL,
    review_state text NOT NULL DEFAULT 'pending' CHECK (review_state IN ('pending','approved','cancelled')),
    revision bigint NOT NULL DEFAULT 1 CHECK (revision>0),
    reviewed_by uuid,
    reviewed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,task_id,group_no),
    UNIQUE (workspace_id,task_id,id),
    UNIQUE (workspace_id,id,review_state),
    FOREIGN KEY (workspace_id,task_id) REFERENCES image_tasks,
    FOREIGN KEY (workspace_id,reviewed_by) REFERENCES workspace_members,
    CHECK ((review_state='pending' AND reviewed_at IS NULL AND reviewed_by IS NULL) OR
           (review_state<>'pending' AND reviewed_at IS NOT NULL AND reviewed_by IS NOT NULL))
);
CREATE INDEX review_feed ON image_groups (workspace_id,review_state,updated_at DESC,id);

CREATE TABLE image_shots (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    task_id uuid NOT NULL,
    group_id uuid NOT NULL,
    shot_no smallint NOT NULL CHECK (shot_no BETWEEN 1 AND 12),
    target_id uuid,
    selected_id uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,group_id,shot_no),
    UNIQUE (workspace_id,task_id,group_id,id),
    FOREIGN KEY (workspace_id,task_id,group_id) REFERENCES image_groups(workspace_id,task_id,id)
);

-- 首次编排后改变人数或尺寸需要新任务，避免修改其他已审核组。
CREATE FUNCTION guard_task_shape() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF (NEW.people,NEW.group_count,NEW.shots_per_group,NEW.purpose)
       IS DISTINCT FROM (OLD.people,OLD.group_count,OLD.shots_per_group,OLD.purpose)
       AND EXISTS (SELECT 1 FROM image_groups WHERE workspace_id=OLD.workspace_id AND task_id=OLD.id)
    THEN RAISE EXCEPTION 'task layout already assigned' USING ERRCODE='23514'; END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER stable_task_shape BEFORE UPDATE ON image_tasks
    FOR EACH ROW EXECUTE FUNCTION guard_task_shape();

CREATE FUNCTION guard_task_position() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE t image_tasks%ROWTYPE;
BEGIN
    SELECT * INTO t FROM image_tasks
      WHERE workspace_id=NEW.workspace_id AND id=NEW.task_id FOR SHARE;
    IF NOT FOUND THEN RETURN NEW; END IF; -- 缺失的任务由复合外键拒绝
    IF TG_TABLE_NAME='image_groups' THEN
        IF NEW.group_no>t.group_count THEN RAISE EXCEPTION 'group outside task' USING ERRCODE='23514'; END IF;
    ELSIF TG_TABLE_NAME='image_shots' THEN
        IF NEW.shot_no>t.shots_per_group THEN RAISE EXCEPTION 'shot outside group' USING ERRCODE='23514'; END IF;
    ELSIF NEW.actor_slot>t.people THEN
        RAISE EXCEPTION 'actor outside task' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER check_group_position BEFORE INSERT OR UPDATE ON image_groups
    FOR EACH ROW EXECUTE FUNCTION guard_task_position();
CREATE TRIGGER check_shot_position BEFORE INSERT OR UPDATE ON image_shots
    FOR EACH ROW EXECUTE FUNCTION guard_task_position();

-- MCP 接入。成员权限与令牌权限取交集。
CREATE TABLE mcp_tokens (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    label text NOT NULL CHECK (btrim(label)<>''),
    prefix text NOT NULL,
    token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash)=32),
    scopes text[] NOT NULL CHECK (cardinality(scopes)>0 AND array_position(scopes,NULL) IS NULL
        AND scopes <@ ARRAY['read','ingest','local_exec','propose','paid_exec']::text[]),
    currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    daily_limit_minor bigint NOT NULL DEFAULT 0 CHECK (daily_limit_minor>=0),
    daily_call_limit integer NOT NULL DEFAULT 0 CHECK (daily_call_limit>=0),
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,id,currency),
    FOREIGN KEY (workspace_id,owner_id) REFERENCES workspace_members,
    CHECK (expires_at>=created_at+interval '24 hours' AND expires_at<=created_at+interval '2160 hours'),
    CHECK (NOT ('paid_exec'=ANY(scopes)) OR (daily_limit_minor>0 AND daily_call_limit>0))
);
CREATE INDEX token_owner ON mcp_tokens (workspace_id,owner_id,expires_at) WHERE revoked_at IS NULL;

CREATE TABLE active_canvas_selections (
    workspace_id uuid NOT NULL,
    user_id uuid NOT NULL,
    node_id text NOT NULL CHECK (node_id LIKE 'image:%'),
    task_id uuid,
    selection jsonb NOT NULL CHECK (jsonb_typeof(selection)='object'),
    updated_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL CHECK (expires_at>updated_at),
    PRIMARY KEY (workspace_id,user_id),
    FOREIGN KEY (workspace_id,user_id) REFERENCES workspace_members,
    FOREIGN KEY (workspace_id,task_id) REFERENCES image_tasks
);

CREATE TABLE image_runs (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    task_id uuid NOT NULL,
    requested_by uuid NOT NULL,
    operation text NOT NULL CHECK (operation IN ('trial','generate','continue','update','reroll','retry','upload')),
    idempotency_key text NOT NULL CHECK (btrim(idempotency_key)<>''),
    request_hash text NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
    draft_revision bigint NOT NULL CHECK (draft_revision>0),
    plan jsonb NOT NULL CHECK (jsonb_typeof(plan)='object'),
    budget_token_id uuid,
    confirmed_by uuid,
    confirmed_at timestamptz,
    limit_minor bigint NOT NULL DEFAULT 0 CHECK (limit_minor>=0),
    currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,idempotency_key),
    UNIQUE (workspace_id,task_id,id),
    FOREIGN KEY (workspace_id,task_id) REFERENCES image_tasks,
    FOREIGN KEY (workspace_id,requested_by) REFERENCES workspace_members,
    FOREIGN KEY (workspace_id,confirmed_by) REFERENCES workspace_members,
    CHECK ((confirmed_by IS NULL)=(confirmed_at IS NULL)),
    UNIQUE (workspace_id,budget_token_id,id),
    FOREIGN KEY (workspace_id,budget_token_id,currency) REFERENCES mcp_tokens(workspace_id,id,currency),
    CHECK (budget_token_id IS NULL OR (confirmed_by IS NULL AND limit_minor>0)),
    CHECK (limit_minor=0 OR confirmed_by IS NOT NULL OR budget_token_id IS NOT NULL)
);
CREATE INDEX task_runs ON image_runs (workspace_id,task_id,created_at DESC);

CREATE TABLE shot_versions (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    task_id uuid NOT NULL,
    group_id uuid NOT NULL,
    shot_id uuid NOT NULL,
    run_id uuid NOT NULL,
    version_no integer NOT NULL CHECK (version_no>0),
    parent_id uuid,
    source_item_id uuid,
    origin text NOT NULL CHECK (origin IN ('generation','upload','mock','preview')),
    state text NOT NULL DEFAULT 'planned' CHECK (state IN
       ('planned','queued','running','succeeded','failed','cancelled','unknown')),
    input_hash text NOT NULL CHECK (input_hash ~ '^[0-9a-f]{64}$'),
    prompt_revision text NOT NULL,
    auto_prompt text NOT NULL,
    final_prompt text NOT NULL CHECK (btrim(final_prompt)<>''),
    provider text,
    model text,
    parameters jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(parameters)='object'),
    output_asset_id uuid,
    output_is_temporary boolean NOT NULL DEFAULT false CHECK (NOT output_is_temporary),
    created_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,shot_id,version_no),
    UNIQUE (workspace_id,shot_id,id),
    UNIQUE (workspace_id,group_id,id,output_asset_id),
    UNIQUE (workspace_id,task_id,id),
    UNIQUE (workspace_id,run_id,id),
    UNIQUE (workspace_id,run_id,shot_id),
    FOREIGN KEY (workspace_id,task_id,group_id,shot_id) REFERENCES image_shots(workspace_id,task_id,group_id,id),
    FOREIGN KEY (workspace_id,task_id,run_id) REFERENCES image_runs(workspace_id,task_id,id),
    FOREIGN KEY (workspace_id,shot_id,parent_id) REFERENCES shot_versions(workspace_id,shot_id,id),
    FOREIGN KEY (workspace_id,output_asset_id,output_is_temporary) REFERENCES image_assets(workspace_id,id,is_temporary),
    CHECK (parent_id IS DISTINCT FROM id),
    CHECK ((state='succeeded')=(output_asset_id IS NOT NULL)),
    CHECK ((state IN ('succeeded','failed','cancelled'))=(finished_at IS NOT NULL)),
    CHECK (origin<>'generation' OR (provider IS NOT NULL AND model IS NOT NULL))
);
CREATE INDEX shot_reuse ON shot_versions (workspace_id,shot_id,input_hash) WHERE state='succeeded';
CREATE FUNCTION protect_finished_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.state IN ('succeeded','cancelled','failed') THEN
        RAISE EXCEPTION 'terminal version is immutable' USING ERRCODE='23514';
    END IF;
    IF TG_OP='DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER immutable_result BEFORE UPDATE OR DELETE ON shot_versions
    FOR EACH ROW EXECUTE FUNCTION protect_finished_version();
ALTER TABLE image_shots ADD CONSTRAINT target_on_shot
    FOREIGN KEY (workspace_id,id,target_id) REFERENCES shot_versions(workspace_id,shot_id,id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE image_shots ADD CONSTRAINT selection_on_shot
    FOREIGN KEY (workspace_id,id,selected_id) REFERENCES shot_versions(workspace_id,shot_id,id) DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE version_bindings (
    workspace_id uuid NOT NULL,
    task_id uuid NOT NULL,
    version_id uuid NOT NULL,
    actor_slot smallint NOT NULL,
    kind text NOT NULL CHECK (kind IN ('person','wear','pose','template')),
    mode text NOT NULL CHECK (mode IN ('library','temporary','random')),
    revision_id uuid,
    temporary_asset_id uuid,
    continuity_key uuid NOT NULL,
    snapshot jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(snapshot)='object'),
    PRIMARY KEY (workspace_id,version_id,actor_slot,kind),
    FOREIGN KEY (workspace_id,task_id,version_id) REFERENCES shot_versions(workspace_id,task_id,id),
    FOREIGN KEY (workspace_id,revision_id,kind) REFERENCES material_revisions(workspace_id,id,kind),
    FOREIGN KEY (workspace_id,temporary_asset_id) REFERENCES image_assets,
    CHECK ((actor_slot=0 AND kind='template' AND mode='library') OR
           (actor_slot IN (1,2) AND kind<>'template')),
    CHECK ((mode='library')=(revision_id IS NOT NULL)),
    CHECK ((mode='temporary')=(temporary_asset_id IS NOT NULL)),
    CHECK (mode<>'temporary' OR kind='person')
);
CREATE INDEX material_usage ON version_bindings (workspace_id,revision_id) WHERE revision_id IS NOT NULL;
CREATE TRIGGER check_binding_actor BEFORE INSERT OR UPDATE ON version_bindings
    FOR EACH ROW EXECUTE FUNCTION guard_task_position();

CREATE TABLE version_inputs (
    workspace_id uuid NOT NULL,
    task_id uuid NOT NULL,
    version_id uuid NOT NULL,
    position smallint NOT NULL CHECK (position>0),
    actor_slot smallint NOT NULL CHECK (actor_slot BETWEEN 0 AND 2),
    purpose text NOT NULL CHECK (purpose IN ('person','wear','pose','composition','light','style','baseline')),
    asset_id uuid NOT NULL,
    view_id uuid,
    baseline_id uuid,
    input_spec jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(input_spec)='object'),
    PRIMARY KEY (workspace_id,version_id,position),
    FOREIGN KEY (workspace_id,task_id,version_id) REFERENCES shot_versions(workspace_id,task_id,id),
    FOREIGN KEY (workspace_id,asset_id) REFERENCES image_assets,
    FOREIGN KEY (workspace_id,view_id,asset_id) REFERENCES material_views(workspace_id,id,asset_id),
    FOREIGN KEY (workspace_id,baseline_id) REFERENCES shot_versions,
    CHECK ((purpose='baseline')=(baseline_id IS NOT NULL)),
    CHECK (baseline_id IS DISTINCT FROM version_id),
    CHECK (actor_slot<>0 OR purpose NOT IN ('person','wear','pose'))
);
CREATE INDEX input_lineage ON version_inputs (workspace_id,asset_id,version_id);
CREATE TRIGGER check_input_actor BEFORE INSERT OR UPDATE ON version_inputs
    FOR EACH ROW EXECUTE FUNCTION guard_task_position();

CREATE FUNCTION guard_image_input() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE owner_task uuid;
BEGIN
    SELECT temporary_task_id INTO owner_task FROM image_assets
      WHERE workspace_id=NEW.workspace_id AND id=NEW.asset_id;
    IF owner_task IS NOT NULL AND owner_task<>NEW.task_id THEN
        RAISE EXCEPTION 'reference belongs to another task' USING ERRCODE='23514';
    END IF;
    IF NEW.baseline_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM shot_versions WHERE workspace_id=NEW.workspace_id AND id=NEW.baseline_id
         AND state='succeeded' AND output_asset_id=NEW.asset_id
    ) THEN RAISE EXCEPTION 'invalid baseline' USING ERRCODE='23514'; END IF;
    IF NEW.purpose IN ('person','wear','pose') AND NOT EXISTS (
        SELECT 1 FROM version_bindings b LEFT JOIN material_views v ON
          v.workspace_id=b.workspace_id AND v.revision_id=b.revision_id AND v.id=NEW.view_id
        WHERE b.workspace_id=NEW.workspace_id AND b.version_id=NEW.version_id
          AND b.actor_slot=NEW.actor_slot AND b.kind=NEW.purpose
          AND ((b.mode='library' AND v.asset_id=NEW.asset_id)
            OR (b.mode='temporary' AND NEW.view_id IS NULL AND b.temporary_asset_id=NEW.asset_id))
    ) THEN RAISE EXCEPTION 'missing or mismatched binding' USING ERRCODE='23514'; END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER validate_image_input BEFORE INSERT OR UPDATE ON version_inputs
    FOR EACH ROW EXECUTE FUNCTION guard_image_input();

ALTER TABLE image_assets ADD UNIQUE (workspace_id,temporary_task_id,id);
ALTER TABLE version_bindings ADD CONSTRAINT temp_in_task
    FOREIGN KEY (workspace_id,task_id,temporary_asset_id)
    REFERENCES image_assets(workspace_id,temporary_task_id,id);

CREATE TABLE review_comments (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    version_id uuid NOT NULL,
    user_id uuid NOT NULL,
    body text NOT NULL CHECK (btrim(body)<>'' AND char_length(body)<=500),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,id),
    FOREIGN KEY (workspace_id,version_id) REFERENCES shot_versions,
    FOREIGN KEY (workspace_id,user_id) REFERENCES workspace_members
);
CREATE INDEX version_comments ON review_comments (workspace_id,version_id,created_at,id);

CREATE TABLE gallery_albums (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    source text NOT NULL CHECK (source IN ('generated','import')),
    source_group_id uuid,
    approved_state text GENERATED ALWAYS AS ('approved'::text) STORED,
    title text NOT NULL CHECK (btrim(title)<>''),
    style text NOT NULL DEFAULT '',
    subject text,
    tags text[] NOT NULL DEFAULT '{}',
    album_scope text NOT NULL CHECK (btrim(album_scope)<>''),
    album_no bigint NOT NULL CHECK (album_no>0),
    cover_item_id uuid NOT NULL,
    source_url text,
    original_text text,
    created_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,source_group_id),
    UNIQUE (workspace_id,id,source),
    UNIQUE (workspace_id,id,source_group_id),
    UNIQUE (workspace_id,album_scope,album_no),
    FOREIGN KEY (workspace_id,created_by) REFERENCES workspace_members,
    FOREIGN KEY (workspace_id,source_group_id,approved_state) REFERENCES image_groups(workspace_id,id,review_state),
    CHECK ((source='generated')=(source_group_id IS NOT NULL))
);
CREATE INDEX gallery_feed ON gallery_albums (workspace_id,created_at DESC,id) WHERE archived_at IS NULL;
CREATE INDEX gallery_style ON gallery_albums (workspace_id,style,created_at DESC);

CREATE TABLE gallery_items (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    album_id uuid NOT NULL,
    source text NOT NULL,
    source_group_id uuid,
    version_id uuid,
    asset_id uuid NOT NULL,
    asset_is_temporary boolean NOT NULL DEFAULT false CHECK (NOT asset_is_temporary),
    position integer NOT NULL CHECK (position>0),
    caption text,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,album_id,id),
    UNIQUE (workspace_id,id,source),
    UNIQUE (workspace_id,album_id,position) DEFERRABLE INITIALLY IMMEDIATE,
    UNIQUE (workspace_id,album_id,version_id),
    FOREIGN KEY (workspace_id,album_id,source) REFERENCES gallery_albums(workspace_id,id,source),
    FOREIGN KEY (workspace_id,album_id,source_group_id) REFERENCES gallery_albums(workspace_id,id,source_group_id),
    FOREIGN KEY (workspace_id,source_group_id,version_id,asset_id)
        REFERENCES shot_versions(workspace_id,group_id,id,output_asset_id),
    FOREIGN KEY (workspace_id,asset_id,asset_is_temporary) REFERENCES image_assets(workspace_id,id,is_temporary),
    CHECK ((source='generated')=(source_group_id IS NOT NULL)),
    CHECK ((source='generated')=(version_id IS NOT NULL))
);
ALTER TABLE gallery_albums ADD CONSTRAINT cover_in_album
    FOREIGN KEY (workspace_id,id,cover_item_id) REFERENCES gallery_items(workspace_id,album_id,id)
    DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE shot_versions ADD CONSTRAINT reused_gallery_item
    FOREIGN KEY (workspace_id,source_item_id) REFERENCES gallery_items;

CREATE TABLE imported_bindings (
    workspace_id uuid NOT NULL,
    item_id uuid NOT NULL,
    source text NOT NULL DEFAULT 'import' CHECK (source='import'),
    actor_slot smallint NOT NULL CHECK (actor_slot IN (1,2)),
    kind text NOT NULL CHECK (kind IN ('person','wear','pose')),
    revision_id uuid NOT NULL,
    PRIMARY KEY (workspace_id,item_id,actor_slot,kind),
    FOREIGN KEY (workspace_id,item_id,source) REFERENCES gallery_items(workspace_id,id,source),
    FOREIGN KEY (workspace_id,revision_id,kind) REFERENCES material_revisions(workspace_id,id,kind)
);
CREATE INDEX imported_material ON imported_bindings (workspace_id,revision_id);

CREATE FUNCTION guard_gallery_import() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.source='import' AND NOT EXISTS (
        SELECT 1 FROM image_assets WHERE workspace_id=NEW.workspace_id
          AND id=NEW.asset_id AND origin='import' AND NOT is_temporary
    ) THEN RAISE EXCEPTION 'expected imported image' USING ERRCODE='23514'; END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER validate_gallery_import BEFORE INSERT OR UPDATE ON gallery_items
    FOR EACH ROW EXECUTE FUNCTION guard_gallery_import();

-- 提交时检查同组目标版本齐套，允许事务内先通过、再写相册及明细。
CREATE FUNCTION check_group_delivery() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE ws uuid; gid uuid; expected integer; actual integer;
BEGIN
    ws:=COALESCE(NEW.workspace_id,OLD.workspace_id);
    IF TG_TABLE_NAME='image_groups' THEN gid:=NEW.id;
    ELSIF TG_TABLE_NAME='image_shots' THEN gid:=COALESCE(NEW.group_id,OLD.group_id);
    ELSE gid:=COALESCE(NEW.source_group_id,OLD.source_group_id); END IF;
    IF gid IS NULL THEN RETURN NULL; END IF;
    SELECT CASE WHEN t.purpose='photo' THEN t.shots_per_group ELSE -1 END INTO expected
      FROM image_groups g JOIN image_tasks t ON (t.workspace_id,t.id)=(g.workspace_id,g.task_id)
      WHERE g.workspace_id=ws AND g.id=gid AND g.review_state='approved';
    IF NOT FOUND THEN RETURN NULL; END IF;
    SELECT count(*) INTO actual FROM gallery_items i
      JOIN image_shots s ON s.workspace_id=i.workspace_id AND s.group_id=gid
        AND s.target_id=i.version_id AND s.selected_id=i.version_id
      JOIN shot_versions v ON (v.workspace_id,v.id)=(i.workspace_id,i.version_id)
      JOIN image_assets a ON (a.workspace_id,a.id)=(i.workspace_id,i.asset_id)
      WHERE i.workspace_id=ws AND i.source_group_id=gid AND v.state='succeeded'
        AND v.origin IN ('generation','upload') AND a.origin=v.origin AND s.shot_no<=expected;
    IF expected<>actual OR
       expected<>(SELECT count(*) FROM gallery_items WHERE workspace_id=ws AND source_group_id=gid) OR
       expected<>(SELECT count(*) FROM image_shots WHERE workspace_id=ws AND group_id=gid)
    THEN RAISE EXCEPTION 'group incomplete or output ineligible' USING ERRCODE='23514'; END IF;
    RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER complete_group AFTER INSERT OR UPDATE ON image_groups
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_group_delivery();
CREATE CONSTRAINT TRIGGER complete_shots AFTER INSERT OR UPDATE OR DELETE ON image_shots
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_group_delivery();
CREATE CONSTRAINT TRIGGER complete_items AFTER INSERT OR UPDATE OR DELETE ON gallery_items
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_group_delivery();

CREATE TABLE studio_jobs (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    run_id uuid NOT NULL,
    version_id uuid NOT NULL,
    queue_lane text NOT NULL DEFAULT 'image' CHECK (queue_lane IN ('image','gpu')),
    status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','retrying','succeeded','failed','cancelled','unknown')),
    priority smallint NOT NULL DEFAULT 100,
    run_after timestamptz NOT NULL DEFAULT now(),
    lease_owner text,
    lease_until timestamptz,
    attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count>=0),
    error_code text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,version_id),
    FOREIGN KEY (workspace_id,run_id,version_id) REFERENCES shot_versions(workspace_id,run_id,id),
    CHECK ((status='running' AND lease_owner IS NOT NULL AND lease_until IS NOT NULL)
       OR (status<>'running' AND lease_owner IS NULL AND lease_until IS NULL))
);
CREATE INDEX job_claim ON studio_jobs (workspace_id,queue_lane,priority,run_after,created_at,id)
    WHERE status IN ('queued','retrying');
CREATE INDEX job_expiry ON studio_jobs (workspace_id,lease_until) WHERE status='running';

CREATE TABLE model_attempts (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    job_id uuid NOT NULL,
    attempt_no integer NOT NULL CHECK (attempt_no>0),
    provider_request_key text NOT NULL,
    remote_id text,
    status text NOT NULL CHECK (status IN ('reserved','submitted','succeeded','failed','unknown','cancelled')),
    reserved_minor bigint NOT NULL CHECK (reserved_minor>=0),
    charged_minor bigint CHECK (charged_minor>=0),
    error_code text,
    started_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,job_id,attempt_no),
    UNIQUE (workspace_id,provider_request_key),
    FOREIGN KEY (workspace_id,job_id) REFERENCES studio_jobs,
    CHECK ((status IN ('succeeded','failed','cancelled'))=(finished_at IS NOT NULL))
);
CREATE UNIQUE INDEX one_unsettled_call ON model_attempts (workspace_id,job_id)
    WHERE status IN ('reserved','submitted','unknown');

CREATE TABLE image_events (
    workspace_id uuid NOT NULL,
    seq bigint NOT NULL CHECK (seq>0),
    task_id uuid NOT NULL,
    event_type text NOT NULL,
    payload jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(payload)='object'),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,seq),
    FOREIGN KEY (workspace_id,task_id) REFERENCES image_tasks
);
CREATE INDEX task_events ON image_events (workspace_id,task_id,seq);
-- 调用身份、用户提案和费用单据。金额只在 model_attempts 记一次。
CREATE TABLE mcp_calls (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    token_id uuid NOT NULL,
    tool text NOT NULL CHECK (btrim(tool)<>''),
    idempotency_ref text CHECK (btrim(idempotency_ref)<>''),
    request_hash text NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
    task_id uuid,
    run_id uuid,
    skill_version text,
    status text NOT NULL CHECK (status IN ('received','succeeded','denied','failed')),
    result_ref jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(result_ref)='object'),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,token_id,idempotency_ref),
    UNIQUE (workspace_id,task_id,id),
    FOREIGN KEY (workspace_id,token_id) REFERENCES mcp_tokens,
    FOREIGN KEY (workspace_id,task_id) REFERENCES image_tasks,
    FOREIGN KEY (workspace_id,task_id,run_id) REFERENCES image_runs(workspace_id,task_id,id),
    CHECK (run_id IS NULL OR task_id IS NOT NULL)
);
CREATE INDEX mcp_task_history ON mcp_calls (workspace_id,task_id,created_at DESC);

CREATE TABLE mcp_proposals (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    task_id uuid NOT NULL,
    call_id uuid NOT NULL,
    plan_hash text NOT NULL CHECK (plan_hash ~ '^[0-9a-f]{64}$'),
    payload jsonb NOT NULL CHECK (jsonb_typeof(payload)='object'),
    limit_minor bigint NOT NULL CHECK (limit_minor>0),
    currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN
        ('pending','adopted','approved','rejected','withdrawn','expired')),
    reviewed_by uuid,
    reviewed_at timestamptz,
    run_id uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL CHECK (expires_at>created_at),
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,call_id),
    UNIQUE (workspace_id,run_id),
    FOREIGN KEY (workspace_id,task_id,call_id) REFERENCES mcp_calls(workspace_id,task_id,id),
    FOREIGN KEY (workspace_id,task_id,run_id) REFERENCES image_runs(workspace_id,task_id,id),
    FOREIGN KEY (workspace_id,reviewed_by) REFERENCES workspace_members,
    CHECK ((status='approved')=(run_id IS NOT NULL)),
    CHECK ((reviewed_by IS NULL)=(reviewed_at IS NULL)),
    CHECK ((status IN ('approved','adopted','rejected'))=(reviewed_by IS NOT NULL))
);
CREATE INDEX mcp_pending ON mcp_proposals (workspace_id,expires_at) WHERE status='pending';

ALTER TABLE studio_jobs ADD UNIQUE (workspace_id,run_id,id);
ALTER TABLE model_attempts ADD UNIQUE (workspace_id,job_id,id);
CREATE TABLE mcp_budget_ledger (
    workspace_id uuid NOT NULL,
    token_id uuid NOT NULL,
    run_id uuid NOT NULL,
    job_id uuid NOT NULL,
    attempt_id uuid NOT NULL,
    idempotency_ref text NOT NULL CHECK (btrim(idempotency_ref)<>''),
    budget_day date NOT NULL DEFAULT ((now() AT TIME ZONE 'UTC')::date),
    PRIMARY KEY (workspace_id,attempt_id),
    UNIQUE (workspace_id,token_id,idempotency_ref),
    FOREIGN KEY (workspace_id,token_id,run_id) REFERENCES image_runs(workspace_id,budget_token_id,id),
    FOREIGN KEY (workspace_id,run_id,job_id) REFERENCES studio_jobs(workspace_id,run_id,id),
    FOREIGN KEY (workspace_id,job_id,attempt_id) REFERENCES model_attempts(workspace_id,job_id,id)
);
CREATE INDEX mcp_daily_usage ON mcp_budget_ledger (workspace_id,token_id,budget_day);
CREATE FUNCTION check_mcp_reservation() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE tok mcp_tokens%ROWTYPE; amount bigint; used numeric; attempts bigint;
BEGIN
    SELECT * INTO tok FROM mcp_tokens WHERE workspace_id=NEW.workspace_id AND id=NEW.token_id FOR UPDATE;
    IF NOT FOUND OR tok.revoked_at IS NOT NULL OR tok.expires_at<=clock_timestamp()
       OR NOT ('paid_exec'=ANY(tok.scopes)) OR NEW.budget_day<>(now() AT TIME ZONE 'UTC')::date
    THEN RAISE EXCEPTION 'inactive authorization' USING ERRCODE='23514'; END IF;
    SELECT reserved_minor INTO amount FROM model_attempts
      WHERE workspace_id=NEW.workspace_id AND job_id=NEW.job_id AND id=NEW.attempt_id AND status='reserved';
    IF NOT FOUND THEN RAISE EXCEPTION 'missing reservation' USING ERRCODE='23514'; END IF;
    SELECT count(*),COALESCE(sum(COALESCE(a.charged_minor,a.reserved_minor)),0) INTO attempts,used
      FROM mcp_budget_ledger l JOIN model_attempts a ON (a.workspace_id,a.id)=(l.workspace_id,l.attempt_id)
      WHERE l.workspace_id=NEW.workspace_id AND l.token_id=NEW.token_id AND l.budget_day=NEW.budget_day;
    IF attempts>=tok.daily_call_limit OR used+amount>tok.daily_limit_minor
    THEN RAISE EXCEPTION 'daily limit exceeded' USING ERRCODE='23514'; END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER enforce_mcp_budget BEFORE INSERT ON mcp_budget_ledger
    FOR EACH ROW EXECUTE FUNCTION check_mcp_reservation();

-- Google Drive。每次选择不同账号或根目录都建立独立映射，断开保留已验证回执。
CREATE TABLE drive_connections (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    account_ref text NOT NULL,
    root_folder_id text NOT NULL CHECK (btrim(root_folder_id)<>''),
    refresh_encrypted text CHECK (refresh_encrypted LIKE 'v1:%'),
    auto_sync boolean NOT NULL DEFAULT false,
    confirmed_by uuid,
    confirmed_at timestamptz,
    connected_at timestamptz NOT NULL DEFAULT now(),
    disconnected_at timestamptz,
    PRIMARY KEY (workspace_id,id),
    FOREIGN KEY (workspace_id,owner_id) REFERENCES workspace_members,
    FOREIGN KEY (workspace_id,confirmed_by) REFERENCES workspace_members,
    CHECK ((confirmed_by IS NULL)=(confirmed_at IS NULL)),
    CHECK ((disconnected_at IS NULL)=(refresh_encrypted IS NOT NULL)),
    CHECK (NOT auto_sync OR (confirmed_by IS NOT NULL AND disconnected_at IS NULL))
);
CREATE UNIQUE INDEX drive_one_active ON drive_connections (workspace_id) WHERE disconnected_at IS NULL;

CREATE TABLE drive_folder_maps (
    workspace_id uuid NOT NULL,
    connection_id uuid NOT NULL,
    folder_key text NOT NULL CHECK (btrim(folder_key)<>''),
    folder_id text NOT NULL CHECK (btrim(folder_id)<>''),
    PRIMARY KEY (workspace_id,connection_id,folder_key),
    UNIQUE (workspace_id,connection_id,folder_id),
    FOREIGN KEY (workspace_id,connection_id) REFERENCES drive_connections
);

ALTER TABLE image_assets ADD UNIQUE (workspace_id,id,blob_id,cloud_policy);
ALTER TABLE image_blobs ADD UNIQUE (workspace_id,id,sha256,byte_size);
CREATE TABLE drive_files (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    connection_id uuid NOT NULL,
    folder_id text NOT NULL,
    asset_id uuid,
    blob_id uuid,
    album_id uuid,
    cloud_policy text NOT NULL DEFAULT 'drive' CHECK (cloud_policy='drive'),
    expected_sha256 text NOT NULL CHECK (expected_sha256 ~ '^[0-9a-f]{64}$'),
    expected_bytes bigint NOT NULL CHECK (expected_bytes>0),
    remote_file_id text CHECK (btrim(remote_file_id)<>''),
    remote_parent_id text,
    remote_sha256 text,
    remote_bytes bigint,
    verified_at timestamptz,
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,connection_id,asset_id),
    UNIQUE (workspace_id,connection_id,album_id),
    UNIQUE (workspace_id,connection_id,remote_file_id),
    FOREIGN KEY (workspace_id,connection_id,folder_id)
        REFERENCES drive_folder_maps(workspace_id,connection_id,folder_id),
    FOREIGN KEY (workspace_id,asset_id,blob_id,cloud_policy)
        REFERENCES image_assets(workspace_id,id,blob_id,cloud_policy),
    FOREIGN KEY (workspace_id,blob_id,expected_sha256,expected_bytes)
        REFERENCES image_blobs(workspace_id,id,sha256,byte_size),
    FOREIGN KEY (workspace_id,album_id) REFERENCES gallery_albums,
    CHECK (num_nonnulls(asset_id,album_id)=1 AND (asset_id IS NULL)=(blob_id IS NULL)),
    CHECK (verified_at IS NULL OR (remote_file_id IS NOT NULL AND
        remote_parent_id IS NOT DISTINCT FROM folder_id AND
        remote_sha256 IS NOT DISTINCT FROM expected_sha256 AND
        remote_bytes IS NOT DISTINCT FROM expected_bytes))
);

CREATE TABLE drive_sync_jobs (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL,
    file_id uuid NOT NULL,
    state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','uploading','retrying','blocked','verified','cancelled')),
    session_encrypted text CHECK (session_encrypted LIKE 'v1:%'),
    confirmed_bytes bigint NOT NULL DEFAULT 0 CHECK (confirmed_bytes>=0),
    attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count>=0),
    run_after timestamptz NOT NULL DEFAULT now(),
    lease_owner text,
    lease_until timestamptz,
    error_code text,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id,id),
    UNIQUE (workspace_id,file_id),
    FOREIGN KEY (workspace_id,file_id) REFERENCES drive_files,
    CHECK ((lease_owner IS NULL)=(lease_until IS NULL)),
    CHECK ((state='uploading')=(lease_owner IS NOT NULL))
);
CREATE INDEX drive_claim ON drive_sync_jobs (workspace_id,run_after,id) WHERE state IN ('queued','retrying');
CREATE INDEX drive_lease ON drive_sync_jobs (workspace_id,lease_until) WHERE state='uploading';

CREATE FUNCTION check_drive_receipt() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM drive_files f WHERE f.workspace_id=NEW.workspace_id AND f.id=NEW.file_id
          AND NEW.confirmed_bytes<=f.expected_bytes AND
          (NEW.state<>'verified' OR (f.verified_at IS NOT NULL AND NEW.confirmed_bytes=f.expected_bytes)))
    THEN RAISE EXCEPTION 'missing receipt or invalid offset' USING ERRCODE='23514'; END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER require_drive_receipt BEFORE INSERT OR UPDATE ON drive_sync_jobs
    FOR EACH ROW EXECUTE FUNCTION check_drive_receipt();
COMMIT;
