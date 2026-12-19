"""Migrations run over psycopg; the application uses asyncpg."""

from sqlalchemy import create_engine, pool

from alembic import context
from app.core.config import database_dsn

# Never log the DSN or place credentials in alembic.ini.
url = context.config.attributes.get("url") or database_dsn().set(drivername="postgresql+psycopg")

if context.is_offline_mode():
    context.configure(url=url, literal_binds=True, dialect_opts={"paramstyle": "named"})
    with context.begin_transaction():
        context.run_migrations()
else:
    schema = context.config.attributes.get("schema")
    connect_args = {"options": f"-c search_path={schema}"} if schema else {}
    engine = create_engine(url, poolclass=pool.NullPool, hide_parameters=True, connect_args=connect_args)
    with engine.connect() as connection:
        context.configure(connection=connection)
        with context.begin_transaction():
            context.run_migrations()
    engine.dispose()
