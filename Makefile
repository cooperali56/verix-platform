.PHONY: help init doctor dev stop check format test migrate build logs verify \
	backend-dev backend-stop backend-migration-check backend-openapi admin-init \
	app-dev app-dev-stop app-up app-stop app-restart app-status app-upgrade app-admin-init backup restore gateway-start gateway-stop api-generate api-check \
	ci ci-integration security test-e2e test-storybook visual visual-candidates hooks backend-build

ENV_FILE ?= .env
COMPOSE = docker compose --env-file "$(ENV_FILE)" -f compose.yaml
BACKEND_COMPOSE = $(COMPOSE) -f compose.backend.yaml
FRONTEND_COMPOSE = $(BACKEND_COMPOSE) -f compose.frontend.yaml
GATEWAY_COMPOSE = $(BACKEND_COMPOSE) -f compose.gateway.yaml
BACKEND_UV = uv run --locked --package verix
ALEMBIC = alembic -c apps/backend/alembic.ini

help:
	@printf '%s\n' \
		'make init    Check the root toolchain, sync locked environments, and create .env if absent' \
		'make doctor  Check tools, Compose configuration, Docker Engine, and service health' \
		'make app-up / app-stop / app-restart / app-status  Operate local Foundation' \
		'make app-dev / app-dev-stop  Operate the development stack' \
		'make app-upgrade / backup / restore  Migrate, back up or restore local Foundation' \
		'make app-admin-init USERNAME=operator  Initialize the Foundation administrator' \
		'make gateway-start / gateway-stop  Start or stop the local Nginx stack' \
		'make api-generate / api-check  Regenerate or check the OpenAPI types' \
		'make dev     Start infrastructure in the background and wait for health checks' \
		'make stop    Stop infrastructure while retaining containers and volumes' \
		'make logs    Show local Foundation service logs' \
		'make backend-dev   Build and start the backend, Worker and Beat' \
		'make backend-stop  Stop the backend, Worker and Beat' \
		'make admin-init USERNAME=operator  Prompt for the initial administrator password' \
		'make migrate       Upgrade the development database to head' \
		'make backend-migration-check  Check the migration head and schema drift' \
		'make backend-openapi  Export the backend OpenAPI document to stdout' \
		'make check / format / test / build  Run full workspace engineering checks' \
		'make ci    Run local CI gates using an isolated Compose project' \
		'make hooks  Install local pre-commit and commit-msg hooks'

init:
	@sh scripts/check-toolchain.sh
	@test -f uv.lock && test -f pnpm-lock.yaml || { printf '%s\n' 'Missing root lockfile. Restore uv.lock and pnpm-lock.yaml.' >&2; exit 1; }
	uv sync --locked --all-packages --no-python-downloads --python "$$(cat .python-version)"
	pnpm install --frozen-lockfile
	@if [ -e .env ] || [ -L .env ]; then \
		test -f .env && test -r .env || \
			{ printf '%s\n' 'Local .env must be a readable file.' >&2; exit 1; }; \
		printf '%s\n' 'Kept existing .env'; \
	else \
		test -f .env.example || { printf '%s\n' 'Missing .env.example.' >&2; exit 1; }; \
		(umask 077 && set -C && cat .env.example > .env) && printf '%s\n' 'Created .env from .env.example'; \
	fi

doctor:
	@printf 'GNU Make %s\n' '$(MAKE_VERSION)'
	@sh scripts/check-toolchain.sh --docker "$(ENV_FILE)"

dev:
	@python3 scripts/infra-config.py check "$(ENV_FILE)"
	$(COMPOSE) up --detach --wait --wait-timeout 180

stop:
	$(COMPOSE) stop

app-up app-stop app-restart app-status app-upgrade:
	@python3 scripts/local-app.py $(@:app-%=%)

logs:
	@python3 scripts/local-app.py logs

backup:
	@python3 scripts/local-app.py backup $(if $(BACKUP_DIR),--backup-dir "$(BACKUP_DIR)")

restore:
	@python3 scripts/local-app.py restore $(if $(BACKUP),--source "$(BACKUP)") --confirm "$(CONFIRM)"

app-admin-init:
	@python3 scripts/local-app.py admin --username "$(or $(USERNAME),operator)"

app-dev:
	@python3 scripts/infra-config.py check "$(ENV_FILE)"
	$(FRONTEND_COMPOSE) up --detach --build --wait --wait-timeout 180

app-dev-stop:
	$(FRONTEND_COMPOSE) stop

gateway-start: export VERIX_GATEWAY_PORT ?= 8081
gateway-start:
	@python3 scripts/infra-config.py check "$(ENV_FILE)"
	$(GATEWAY_COMPOSE) up --detach --build --wait --wait-timeout 180

gateway-stop:
	$(GATEWAY_COMPOSE) stop

backend-dev:
	@python3 scripts/infra-config.py check "$(ENV_FILE)"
	$(BACKEND_COMPOSE) up --detach --build --wait --wait-timeout 180 backend worker beat

backend-stop:
	$(BACKEND_COMPOSE) stop backend worker beat

migrate:
	$(BACKEND_COMPOSE) run --rm --no-deps -T backend $(ALEMBIC) upgrade head

admin-init:
	$(BACKEND_COMPOSE) run --rm --no-deps backend python -m verix.admin --username "$(USERNAME)"

backend-migration-check:
	$(BACKEND_COMPOSE) run --rm --no-deps -T backend $(ALEMBIC) current --check-heads
	$(BACKEND_COMPOSE) run --rm --no-deps -T backend $(ALEMBIC) check

backend-openapi:
	@$(BACKEND_COMPOSE) run --rm --no-deps -T backend python -m verix.openapi

api-generate api-check:
	@set -eu; schema=$$(mktemp); trap 'rm -f "$$schema"' EXIT; \
		$(MAKE) --no-print-directory backend-openapi > "$$schema"; \
		sh scripts/api-types.sh $(@:api-%=%) < "$$schema"

check:
	cd apps/backend && $(BACKEND_UV) ruff check . ../../scripts/new-backend-module.py ../../scripts/quality
	cd apps/backend && $(BACKEND_UV) ruff format --check . ../../scripts/new-backend-module.py ../../scripts/quality
	cd apps/backend && $(BACKEND_UV) pyright
	cd apps/backend && $(BACKEND_UV) lint-imports --no-cache
	pnpm --filter @verix/frontend check

format:
	cd apps/backend && $(BACKEND_UV) ruff format . ../../scripts/new-backend-module.py ../../scripts/quality
	pnpm --filter @verix/frontend format

test:
	@mkdir -p artifacts/backend artifacts/frontend
	cd apps/backend && $(BACKEND_UV) pytest --junitxml=../../artifacts/backend/junit.xml \
		--cov=verix --cov-report=term --cov-report=xml:../../artifacts/backend/coverage.xml \
		--cov-report=html:../../artifacts/backend/coverage
	pnpm --filter @verix/frontend test --coverage

backend-build:
	$(BACKEND_COMPOSE) build backend

build:
	pnpm --filter @verix/frontend build
	pnpm --filter @verix/frontend storybook:build
	$(GATEWAY_COMPOSE) build backend gateway

test-storybook:
	pnpm --filter @verix/frontend exec playwright test --config storybook-playwright.config.ts

test-e2e:
	@test -n "$$VERIX_E2E_URL" || { echo 'Set VERIX_E2E_URL to a running VERIX gateway.' >&2; exit 2; }
	pnpm --filter @verix/frontend test:e2e --project=chromium --project=firefox --project=webkit

visual:
	@test -n "$$VERIX_E2E_URL" || { echo 'Set VERIX_E2E_URL to a running VERIX gateway.' >&2; exit 2; }
	VERIX_VISUAL_REPORT=1 pnpm --filter @verix/frontend test:e2e --project=visual

visual-candidates:
	@test -n "$$VERIX_E2E_URL" || { echo 'Set VERIX_E2E_URL to a running VERIX gateway.' >&2; exit 2; }
	VERIX_VISUAL_REPORT=1 VERIX_VISUAL_CANDIDATES=1 pnpm --filter @verix/frontend test:e2e --project=visual

security:
	sh scripts/quality/security.sh

hooks:
	uv run --locked --group quality pre-commit install

ci:
	sh scripts/quality/ci.sh

ci-integration:
	sh scripts/quality/ci.sh integration

verify: ci

.PHONY: dev-up dev-down dev-restart dev-logs dev-status dev-migrate dev-admin
dev-up dev-down dev-restart dev-logs dev-status dev-migrate:
	@sh scripts/dev-compose.sh $(@:dev-%=%) $(SERVICES)

dev-admin:
	@sh scripts/dev-compose.sh admin "$(or $(USERNAME),operator)"
