#!/bin/sh
set -eu

mode=${1:?Usage: api-types.sh check|generate}
case "$mode" in
    check|generate) ;;
    *) printf '%s\n' 'Usage: api-types.sh check|generate' >&2; exit 2 ;;
esac

generated=apps/frontend/src/api/generated/schema.d.ts
temp_dir=$(mktemp -d)
trap 'rm -rf "$temp_dir"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
cat > "$temp_dir/openapi.json"
pnpm --filter @verix/frontend api:generate "$temp_dir/openapi.json" -o "$temp_dir/schema.d.ts"

if [ "$mode" = generate ]; then
    cp "$temp_dir/schema.d.ts" "$generated"
elif ! diff -u "$generated" "$temp_dir/schema.d.ts"; then
    printf '%s\n' 'OpenAPI types are out of date. Run make api-generate.' >&2
    exit 1
fi
