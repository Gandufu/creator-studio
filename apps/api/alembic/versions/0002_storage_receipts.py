"""Bind short-lived uploads and preserve Drive destinations and provider usage."""

from alembic import op

revision = "0002_storage_receipts"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
      ALTER TABLE image_assets
        ADD COLUMN display_name text NOT NULL DEFAULT '',
        ADD COLUMN purpose text NOT NULL DEFAULT 'reference' CHECK (purpose IN
          ('reference','material','temporary','external','return','result')),
        ADD COLUMN folder_key text NOT NULL DEFAULT 'References',
        ADD COLUMN receipt_id uuid,
        ADD COLUMN receipt_token_id uuid,
        ADD COLUMN receipt_expires_at timestamptz,
        ADD COLUMN claimed_at timestamptz,
        ADD UNIQUE (workspace_id,receipt_id),
        ADD FOREIGN KEY (workspace_id,receipt_token_id) REFERENCES mcp_tokens,
        ADD CHECK ((receipt_id IS NULL)=(receipt_expires_at IS NULL)),
        ADD CHECK (receipt_token_id IS NULL OR receipt_id IS NOT NULL),
        ADD CHECK (claimed_at IS NULL OR (receipt_id IS NOT NULL AND claimed_at<receipt_expires_at))
    """)
    op.execute("""
      UPDATE image_assets SET purpose = CASE
        WHEN is_temporary THEN 'temporary' WHEN origin IN ('generation','mock') THEN 'result'
        WHEN origin='import' THEN 'external' ELSE 'reference' END
    """)
    op.execute("ALTER TABLE drive_files ADD COLUMN folder_key text NOT NULL DEFAULT 'References'")
    op.execute("""UPDATE drive_files f SET folder_key=m.folder_key FROM drive_folder_maps m
        WHERE (f.workspace_id,f.connection_id,f.folder_id)=(m.workspace_id,m.connection_id,m.folder_id)""")
    op.execute("""ALTER TABLE model_attempts ADD COLUMN usage jsonb NOT NULL DEFAULT '{}'
        CHECK(jsonb_typeof(usage)='object')""")


def downgrade() -> None:
    op.execute("ALTER TABLE model_attempts DROP COLUMN usage")
    op.execute("ALTER TABLE drive_files DROP COLUMN folder_key")
    op.execute("""ALTER TABLE image_assets DROP COLUMN claimed_at,DROP COLUMN receipt_expires_at,
        DROP COLUMN receipt_token_id,DROP COLUMN receipt_id,DROP COLUMN folder_key,
        DROP COLUMN purpose,DROP COLUMN display_name""")
