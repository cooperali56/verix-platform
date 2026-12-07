#!/bin/sh
set -eu

mode=${1:-all}
case "$mode" in all|integration) ;; *) exit 2 ;; esac
if [ "${CI:-}" = true ] && [ "$(uname -sm)" != 'Linux x86_64' ]; then
    echo 'CI must run on a native Linux x86_64 runner.' >&2
    exit 1
fi
if [ "$mode" = all ]; then
    make check
    make test
    make test-e2e
    make visual
fi

temp_dir=$(mktemp -d)
umask 077
export COMPOSE_PROJECT_NAME="verix-qa-$(openssl rand -hex 6)"
export ENV_FILE="$temp_dir/compose.env"
export VERIX_GATEWAY_PORT=${VERIX_CI_PORT:-18087}
printf '%s\n' 'POSTGRES_DB=verix' 'POSTGRES_USER=verix' 'RABBITMQ_DEFAULT_USER=verix' > "$ENV_FILE"
for key in POSTGRES_PASSWORD REDIS_PASSWORD RABBITMQ_DEFAULT_PASS VERIX_AUTH_SIGNING_KEY; do
    printf '%s=%s\n' "$key" "$(openssl rand -hex 32)" >> "$ENV_FILE"
done
export VERIX_PROJECT_PROBE_URL="http://gateway:8080/api/v1/"
export VERIX_GATEWAY_URL="http://127.0.0.1:$VERIX_GATEWAY_PORT"
printf 'VERIX_AUTH_ORIGIN=%s\n' "$VERIX_GATEWAY_URL" >> "$ENV_FILE"
compose() {
    docker compose --env-file "$ENV_FILE" -f compose.yaml -f compose.backend.yaml -f compose.gateway.yaml "$@"
}
mkdir -p artifacts/integration
cleanup() {
    result=$?
    trap - EXIT
    compose ps --all > artifacts/integration/compose-status.txt 2>&1 || :
    compose logs --no-color --tail=120 2>&1 |
        python3 scripts/quality/redact-compose.py "$ENV_FILE" > artifacts/integration/compose.log || :
    compose down --volumes > artifacts/integration/cleanup.log 2>&1 || result=1
    rm -rf "$temp_dir"
    exit "$result"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

if [ "$mode" = all ]; then
    make build
fi
# Explicit stack identity and disposable volumes keep the restart probe isolated.
compose up --detach --build --wait --wait-timeout 180

make migrate backend-migration-check api-check
compose exec -T backend python - write < scripts/quality/infra-probe.py
compose restart postgres redis rabbitmq
compose up --detach --wait --wait-timeout 180
compose exec -T backend python - read < scripts/quality/infra-probe.py
make backend-migration-check
export VERIX_E2E_PASSWORD="$(openssl rand -hex 24)"
compose exec -T -e VERIX_E2E_PASSWORD backend python - < scripts/quality/identity-probe.py
# Real login/session/logout flow against the production gateway build.
VERIX_E2E_URL="http://127.0.0.1:$VERIX_GATEWAY_PORT" \
VERIX_REAL_AUTH_USER=p05-chromium \
VERIX_REAL_AUTH_PASSWORD="$VERIX_E2E_PASSWORD" \
    pnpm --filter @verix/frontend exec playwright test e2e/login-real.spec.ts --project=chromium
compose exec -T -e VERIX_E2E_PASSWORD backend python - < scripts/quality/rbac-probe.py
# Real home project data through the production gateway and a super-admin fixture.
VERIX_E2E_URL="http://127.0.0.1:$VERIX_GATEWAY_PORT" \
VERIX_REAL_AUTH_USER=rbac-chromium \
VERIX_REAL_AUTH_PASSWORD="$VERIX_E2E_PASSWORD" \
    pnpm --filter @verix/frontend exec playwright test e2e/home-real.spec.ts --project=chromium
VERIX_E2E_URL="http://127.0.0.1:$VERIX_GATEWAY_PORT" \
VERIX_REAL_AUTH_USER=rbac-chromium \
VERIX_REAL_AUTH_PASSWORD="$VERIX_E2E_PASSWORD" \
    pnpm --filter @verix/frontend exec playwright test e2e/users-real.spec.ts --project=chromium
compose exec -T -e VERIX_E2E_PASSWORD backend python - < scripts/quality/accounts-probe.py
result=0
compose exec -T -e VERIX_E2E_PASSWORD backend python - < scripts/quality/configuration-probe.py
compose restart backend redis
compose up --detach --wait --wait-timeout 180
compose exec -T backend python - restart < scripts/quality/configuration-probe.py
compose exec -T -e VERIX_E2E_PASSWORD backend python - < scripts/quality/audit-probe.py
compose exec -T backend python - < scripts/quality/transaction-probe.py
compose exec -T -e VERIX_E2E_PASSWORD -e VERIX_PROJECT_PROBE_URL backend python - < scripts/quality/projects-probe.py
probe_tasks() {
    compose exec -T -e VERIX_E2E_PASSWORD backend python - "$1" < scripts/quality/tasks-probe.py
}
probe_tasks basic
compose stop rabbitmq
probe_tasks broker-down
compose start rabbitmq
probe_tasks broker-up
compose stop redis
probe_tasks redis-down
compose start redis
probe_tasks redis-up
probe_tasks worker-running
compose kill -s SIGKILL worker
compose start worker
probe_tasks worker-up
if [ "$mode" = all ]; then
    make security || result=1
fi
exit "$result"
