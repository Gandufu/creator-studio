"""Bind a returned original to its intended shot version."""

from alembic import op

revision = "0004_harness_returns"
down_revision = "0003_material_inputs"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""ALTER TABLE image_assets
        ADD COLUMN return_version_id uuid,
        ADD FOREIGN KEY (workspace_id,return_version_id) REFERENCES shot_versions,
        ADD CHECK (return_version_id IS NULL OR (purpose='return' AND origin='upload'))""")
    op.execute("""CREATE UNIQUE INDEX output_return_once
        ON shot_versions (workspace_id,output_asset_id) WHERE origin='upload' AND output_asset_id IS NOT NULL""")


def downgrade() -> None:
    op.execute("DROP INDEX output_return_once")
    op.execute("ALTER TABLE image_assets DROP COLUMN return_version_id")
