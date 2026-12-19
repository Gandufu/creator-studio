from pathlib import Path
from typing import LiteralString, cast

import psycopg
from psycopg import sql
from sqlalchemy.engine import URL

from alembic import command
from app.core.config import ROOT
from app.core.db import Base

from .conftest import namespace

BASELINE = ROOT / "specs/01-architecture/0001_initial.sql"
SQL = BASELINE.read_text()


def snapshot(conn: psycopg.Connection, schema: str) -> dict[str, list]:
    conn.execute(sql.SQL("SET search_path TO {}").format(sql.Identifier(schema)))
    tests: dict[str, LiteralString] = {
        "columns": """SELECT table_name,column_name,data_type,udt_name,is_nullable,column_default,generation_expression
            FROM information_schema.columns WHERE table_schema=current_schema() AND table_name!='alembic_version'
            ORDER BY 1,2""",
        "constraints": """SELECT conname,pg_get_constraintdef(oid) FROM pg_constraint
          WHERE connamespace=current_schema()::regnamespace AND conrelid::regclass::text!='alembic_version' ORDER BY 1""",
        "indexes": """SELECT indexname,replace(indexdef, current_schema()::text||'.','') FROM pg_indexes
          WHERE schemaname=current_schema() AND tablename!='alembic_version' ORDER BY 1""",
        "triggers": """SELECT tgname,replace(pg_get_triggerdef(t.oid), current_schema()::text||'.','') FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
          WHERE c.relnamespace=current_schema()::regnamespace AND NOT t.tgisinternal ORDER BY 1""",
        "functions": """SELECT proname,prosrc FROM pg_proc WHERE pronamespace=current_schema()::regnamespace ORDER BY 1""",
    }
    return {name: conn.execute(query).fetchall() for name, query in tests.items()}


def test_migrations(test_url: URL):
    assert SQL == (ROOT / "apps/api/alembic/versions/0001_initial.sql").read_text()
    with namespace(test_url) as (schema, cfg), namespace(test_url) as (baseline, _):
        with psycopg.connect(
            test_url.set(drivername="postgresql").render_as_string(hide_password=False), autocommit=True
        ) as conn:
            conn.execute(sql.SQL("SET search_path TO {}").format(sql.Identifier(baseline)))
            conn.execute(cast(LiteralString, SQL))
            expected = snapshot(conn, baseline)
            command.upgrade(cfg, "0001_initial")
            assert snapshot(conn, schema) == expected
            command.upgrade(cfg, "head")
            assert_schema_mapping(snapshot(conn, schema)["columns"])
            command.downgrade(cfg, "base")
            assert not any(snapshot(conn, schema).values())
            command.upgrade(cfg, "0001_initial")
            assert snapshot(conn, schema) == expected
            command.upgrade(cfg, "head")
            assert_schema_mapping(snapshot(conn, schema)["columns"])
            conn.execute(cast(LiteralString, BASELINE.with_name("verify-image-schema.sql").read_text()))
            assert conn.execute("SELECT count(*) FROM workspaces").fetchone() == (0,)


def assert_schema_mapping(columns: list):
    from importlib import import_module

    for module in (Path(__file__).parents[1] / "app" / "modules").glob("*/models.py"):
        import_module(f"app.modules.{module.parent.name}.models")
    tables: dict[str, set[str]] = {}
    for table, column, *_ in columns:
        tables.setdefault(table, set()).add(column)
    assert set(Base.metadata.tables) == set(tables)
    for name, fields in tables.items():
        assert set(Base.metadata.tables[name].columns.keys()) == fields
