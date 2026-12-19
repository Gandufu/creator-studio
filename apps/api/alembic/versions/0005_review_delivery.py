"""Freeze the imported view, review attribution and ordered Drive manifest."""

from alembic import op

revision = "0005_review_delivery"
down_revision = "0004_harness_returns"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE gallery_albums ADD COLUMN revision bigint NOT NULL DEFAULT 1 CHECK(revision>0)"
    )
    op.execute(
        "ALTER TABLE review_comments ADD COLUMN token_id uuid, ADD FOREIGN KEY(workspace_id,token_id) REFERENCES mcp_tokens"
    )
    op.execute("""ALTER TABLE imported_bindings ADD COLUMN view_id uuid,
        ADD FOREIGN KEY(workspace_id,view_id) REFERENCES material_views""")
    op.execute("""ALTER TABLE drive_files ADD COLUMN manifest jsonb,
        ADD COLUMN album_revision bigint,
        ADD CHECK((manifest IS NULL AND album_revision IS NULL)
            OR (manifest IS NOT NULL AND jsonb_typeof(manifest)='object' AND album_id IS NOT NULL AND album_revision>0))""")
    op.execute(
        "CREATE INDEX review_group_history ON shot_versions (workspace_id,group_id,created_at DESC,id)"
    )
    op.execute("CREATE INDEX album_item_source ON gallery_items (workspace_id,asset_id)")
    op.execute("CREATE INDEX review_comment_feed ON review_comments (workspace_id,created_at DESC,id)")


def downgrade() -> None:
    op.execute("DROP INDEX review_comment_feed")
    op.execute("DROP INDEX album_item_source")
    op.execute("DROP INDEX review_group_history")
    op.execute("ALTER TABLE drive_files DROP COLUMN album_revision,DROP COLUMN manifest")
    op.execute("ALTER TABLE imported_bindings DROP COLUMN view_id")
    op.execute("ALTER TABLE review_comments DROP COLUMN token_id")
    op.execute("ALTER TABLE gallery_albums DROP COLUMN revision")
