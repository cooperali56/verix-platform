#!/bin/sh
set -eu

report=artifacts/security
mkdir -p "$report"
for tool in gitleaks trivy; do
    command -v "$tool" >/dev/null
done

result=0
gitleaks git --redact=100 --no-banner --report-format json --report-path "$report/gitleaks-history.json" || result=1

# Scan tracked and nonignored untracked content before the first commit as well.
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
git ls-files -z --cached --others --exclude-standard > "$scratch/files"
tar -cf "$scratch/source.tar" --null -T "$scratch/files"
mkdir "$scratch/source"
tar -xf "$scratch/source.tar" -C "$scratch/source"
gitleaks dir "$scratch/source" --redact=100 --no-banner --report-format json --report-path "$report/gitleaks-files.json" || result=1

uv export --locked --all-packages --all-groups --no-emit-workspace --no-header --output-file "$scratch/python-requirements.txt" >/dev/null
uv run --locked --group quality pip-audit --require-hashes --disable-pip --format json \
    --output "$report/pip-audit.json" -r "$scratch/python-requirements.txt" || result=1
pnpm audit --json > "$report/pnpm-audit.json" || result=1

backend="${COMPOSE_PROJECT_NAME:-verix-platform}-backend:0.1.0-dev"
gateway="${COMPOSE_PROJECT_NAME:-verix-platform}-gateway:0.1.0"
trivy config --skip-files "**/*.dockerignore" --exit-code 1 --severity HIGH,CRITICAL --format json --output "$report/trivy-config.json" "$scratch/source" || result=1
for image in "$backend" "$gateway"; do
    name=${image%:*}
    trivy image --no-progress --timeout 10m --scanners vuln --exit-code 1 --severity HIGH,CRITICAL --format json \
        --output "$report/trivy-$name.json" "$image" || result=1
done
exit "$result"
