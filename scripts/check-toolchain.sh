#!/bin/sh
set -eu

result=0
fail() {
    printf 'ERROR: %s\n' "$1" >&2
    result=1
}

git --version || fail 'Git is required. On macOS, run xcode-select --install.'

python_pin=$(cat .python-version)
if uv --version; then
    if ! { python_path=$(uv python find --no-python-downloads --system "$python_pin") &&
        "$python_path" --version; }; then
        fail "Python $python_pin and the uv version in pyproject.toml are required. See README.md."
    fi
else
    fail 'uv is required. See README.md for the pinned version.'
fi

node_pin=$(cat .nvmrc)
node_version=$(node -p 'process.release.lts ? process.versions.node : process.versions.node + " (non-LTS)"' 2>/dev/null) || node_version=missing
printf 'Node.js %s\n' "$node_version"
if [ "$node_version" != "$node_pin" ]; then
    fail "Node.js LTS $node_pin is required. Run nvm install and nvm use, or see README.md."
else
    pnpm_pin=$(node -p 'require("./package.json").packageManager.split("@")[1]')
    pnpm_version=$(npm_config_manage_package_manager_versions=false pnpm --version 2>/dev/null) || pnpm_version=unavailable
    printf 'pnpm %s\n' "$pnpm_version"
    if [ "$pnpm_version" != "$pnpm_pin" ]; then
        fail "pnpm $pnpm_pin is required. See README.md."
    fi
fi

if [ "${1:-}" = --docker ]; then
    if docker --version && docker compose version; then
        env_file=${2:-.env}
        config_ready=0
        if python3 scripts/infra-config.py check "$env_file"; then
            printf '%s\n' 'Compose configuration is valid'
            config_ready=1
        else
            result=1
        fi
        if docker_server=$(docker info --format '{{.ServerVersion}}' 2>/dev/null) && [ -n "$docker_server" ]; then
            printf 'Docker Engine %s\n' "$docker_server"
            if [ "$config_ready" -eq 1 ]; then
                if states=$(docker compose --env-file "$env_file" -f compose.yaml ps --all \
                    --format '{{.Service}} {{.State}} {{.Health}}' 2>/dev/null); then
                    for service in postgres redis rabbitmq; do
                        if printf '%s\n' "$states" | grep -qx "$service running healthy"; then
                            printf '%s is healthy\n' "$service"
                        else
                            fail "$service is not healthy. Run make dev or inspect make logs."
                        fi
                    done
                else
                    fail 'Unable to read Compose service health.'
                fi
            fi
        else
            fail 'Docker Engine is unreachable. Start Docker Desktop or check the current Docker context.'
        fi
    else
        fail 'Docker and Docker Compose are required for infrastructure. See README.md.'
    fi
fi

exit "$result"
