#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
unset POSTGRES_DB POSTGRES_USER POSTGRES_PASSWORD REDIS_PASSWORD RABBITMQ_DEFAULT_USER RABBITMQ_DEFAULT_PASS VERIX_AUTH_SIGNING_KEY VERIX_AUTH_ORIGIN
export COMPOSE_PROJECT_NAME=verix-dev
env_file=.env.dev
if [ -L "$env_file" ]; then
    echo "Expected a regular .env.dev file." >&2
    exit 2
fi
if [ "$1" = up ] && [ ! -e "$env_file" ]; then
    (
        umask 077
        set -C
        {
            printf '%s\n' POSTGRES_DB=verix POSTGRES_USER=verix RABBITMQ_DEFAULT_USER=verix
            printf '%s\n' VERIX_AUTH_ORIGIN=http://127.0.0.1:8080
            for name in POSTGRES_PASSWORD REDIS_PASSWORD RABBITMQ_DEFAULT_PASS VERIX_AUTH_SIGNING_KEY; do
                value=$(openssl rand -hex 32)
                printf '%s=%s\n' "$name" "$value"
            done
        } > "$env_file"
    )
fi
test -f "$env_file"
compose() {
    docker compose -p verix-dev --env-file "$env_file" -f compose.yaml -f compose.backend.yaml -f compose.frontend.yaml -f compose.dev.yaml "$@"
}
case "$1" in
    up) compose up --detach --build --wait --wait-timeout 180 ;;
    down) compose down ;;
    restart) shift; compose restart "$@" ;;
    logs) shift; compose logs --tail=100 --follow "$@" ;;
    status) compose ps --all ;;
    migrate) compose run --rm --no-deps -T backend alembic -c apps/backend/alembic.ini upgrade head ;;
    admin) shift; compose exec backend python -m verix.admin --username "${1:-operator}" ;;
    *) exit 2 ;;
esac
