"""Preserve the distinction between source images and scene-only references."""

from alembic import op

revision = "0003_material_inputs"
down_revision = "0002_storage_receipts"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""ALTER TABLE version_inputs DROP CONSTRAINT version_inputs_purpose_check,
      ADD CONSTRAINT version_inputs_purpose_check CHECK
      (purpose IN ('person','wear','pose','composition','light','style','baseline') OR
       (purpose='source' AND actor_slot=0))""")
    op.execute("CREATE INDEX material_tags ON image_materials USING gin(tags) WHERE archived_at IS NULL")
    op.execute("CREATE INDEX material_features ON material_revisions USING gin((profile->'features'))")


def downgrade() -> None:
    op.execute("DROP INDEX material_features")
    op.execute("DROP INDEX material_tags")
    op.execute("""ALTER TABLE version_inputs DROP CONSTRAINT version_inputs_purpose_check,
      ADD CONSTRAINT version_inputs_purpose_check CHECK
      (purpose IN ('person','wear','pose','composition','light','style','baseline'))""")
