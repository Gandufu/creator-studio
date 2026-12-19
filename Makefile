.PHONY: install migrate gen-types check test build serve worker dev ui-test
install:
	pnpm install --frozen-lockfile
	cd apps/api && uv sync --frozen
migrate:
	cd apps/api && uv run --frozen alembic upgrade head
gen-types:
	pnpm gen:api-types
	pnpm tokens
check:
	cd apps/api && uv run --frozen ruff check . && uv run --frozen ruff format --check . && uv run --frozen pyright
	cd apps/api && uv run --frozen ruff check ../../packages/skills/image-creation/scripts ../../scripts/check-specs.py
	cd apps/api && uv run --frozen python ../../scripts/check-specs.py
	node scripts/generate-api.mjs --check
	node scripts/tokens.mjs --check
	pnpm typecheck
	pnpm lint
	node scripts/check-design-gates.mjs
test:
	cd apps/api && ENABLE_MOCK_PROVIDERS=true uv run --frozen pytest -q
	pnpm test:unit
build:
	pnpm build
serve:
	cd apps/api && uv run --frozen python -m app.cli serve
worker:
	cd apps/api && uv run --frozen python -m app.cli worker
dev: build serve
ui-test:
	pnpm test:e2e
