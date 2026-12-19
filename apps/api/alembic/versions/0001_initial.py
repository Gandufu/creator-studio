"""Image creation, MCP and Drive. Frozen PostgreSQL 17 baseline."""

import re
from pathlib import Path

from alembic import context, op

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def _ddl() -> str:
    return Path(__file__).with_suffix(".sql").read_text(encoding="utf-8")


def upgrade() -> None:
    # Alembic owns the transaction. Preserve the dollar-quoted PL/pgSQL bodies.
    script = _ddl().split("\nBEGIN;\n", 1)[1].rsplit("\nCOMMIT;", 1)[0]
    if context.is_offline_mode():
        context.get_context().impl.static_output(script)
    else:
        op.get_bind().exec_driver_sql(script, execution_options={"no_parameters": True})


def downgrade() -> None:
    # Drop the known tables as a set because versions, shots and covers are cyclic.
    # Do not cascade into any objects subsequently created by the operator.
    tables = re.findall(r"^CREATE TABLE (\w+) ", _ddl(), re.MULTILINE)
    functions = re.findall(r"^CREATE FUNCTION (\w+\(\)) ", _ddl(), re.MULTILINE)
    op.execute("DROP TABLE " + ", ".join(reversed(tables)))
    op.execute("DROP FUNCTION " + ", ".join(reversed(functions)))
