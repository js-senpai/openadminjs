#!/usr/bin/env bash
# Disposable CI runner only. Fixed loopback ports and synthetic databases.
set -euo pipefail
: "${RUNNER_TEMP:?}" "${GITHUB_WORKSPACE:?}" "${QA_ADMIN_PASSWORD:?}"
[[ "${GITHUB_ACTIONS:-}" == true && "${OPENADMIN_RELEASE_SECURITY_GATE:-}" == true ]] || { echo "CI release probe only"; exit 1; }
provider="${1:-}"
case "$provider" in
  postgresql) image='postgres:16@sha256:ce81150802644ddfac1db4da9e63be6f2a3818aa6ee98a7a28838aeea65dc37a'; port=5432 ;;
  mysql) image='mysql:8@sha256:8c233bad33d520a7aae1c1e619c3a9775f4a1ba2d463d692fada04ec7f40be00'; port=3306 ;;
  *) echo "Unsupported provider"; exit 1 ;;
esac
name="openadminjs-ci-$provider-${GITHUB_RUN_ID:?}"
repo="$GITHUB_WORKSPACE"
runner="$RUNNER_TEMP/test-runner"
evidence="$RUNNER_TEMP/provider-smoke/$provider"
archives="$RUNNER_TEMP/verified-candidate/openadminjs/openadminjs/runtime-artifacts"
mkdir -p "$evidence"
node "$repo/scripts/ai/provider-archive-check.mjs" reference "$archives" >"$evidence/archive-preflight.log" 2>&1
cleanup(){ docker rm -f "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT
start_db(){
  local database="$1"
  if [[ "$provider" == postgresql ]]; then
    docker run -d --name "$name" -p "127.0.0.1:$port:5432" -e POSTGRES_USER=fixture -e POSTGRES_PASSWORD=fixture -e "POSTGRES_DB=$database" "$image" >/dev/null || return 1
    for _ in $(seq 1 60); do
      if docker exec "$name" pg_isready -h 127.0.0.1 -U fixture -d "$database" >/dev/null 2>&1; then return; fi
      sleep 2
    done
  else
    docker run -d --name "$name" -p "127.0.0.1:$port:3306" -e MYSQL_ROOT_PASSWORD=local -e MYSQL_USER=fixture -e MYSQL_PASSWORD=fixture -e "MYSQL_DATABASE=$database" "$image" >/dev/null || return 1
    for _ in $(seq 1 60); do
      if docker exec "$name" mysql --protocol=TCP -h 127.0.0.1 -ufixture -pfixture -D "$database" -e 'SELECT 1' >/dev/null 2>&1; then return; fi
      sleep 2
    done
  fi
  echo "Disposable database readiness failed"; return 1
}
db_url(){
  if [[ "$provider" == postgresql ]]; then printf 'postgresql://fixture:fixture@localhost:5432/%s?schema=public' "$1"
  else printf 'mysql://fixture:fixture@localhost:3306/%s' "$1"; fi
}
# Failures are accumulated: legacy migration cannot hide a fresh-install failure.
result=0
if (start_db legacy && cd "$repo" && export LEGACY_DATABASE_URL="$(db_url legacy)" && timeout 180s node scripts/test-legacy-migration.mjs "$provider") >"$evidence/legacy.log" 2>&1; then
  echo "$provider legacy migration passed"
else
  result=1
  echo "$provider legacy migration failed"
fi
tail -n 80 "$evidence/legacy.log"
cleanup
if (
  set -e
  start_db openadminjs || exit 1
  export DATABASE_URL="$(db_url openadminjs)"
  cd "$RUNNER_TEMP" || exit 1
  "$runner/node_modules/.bin/openadminjs" create "provider-$provider" --pm pnpm --db "$provider" --db-url "$DATABASE_URL" --admin-email admin@example.test --admin-password-env QA_ADMIN_PASSWORD --skip-redis --no-git --non-interactive --no-install || exit 1
  cd "provider-$provider" || exit 1
  "$runner/node_modules/.bin/openadminjs" runtime --archives "$archives" --apply || exit 1
  node "$repo/scripts/ai/provider-archive-check.mjs" scaffold "$PWD" "$archives" || exit 1
  timeout 180s pnpm install --config.engine-strict=true --registry=https://registry.npmjs.org || exit 1
  node "$repo/scripts/ai/scaffold-audit.mjs" "$PWD" || exit 1
  pnpm exec prisma validate --schema prisma/schema.prisma || exit 1
  pnpm db:init || exit 1
  pnpm db:seed || exit 1
  pnpm schema:check || exit 1
  node scripts/install-crm.mjs --dry-run || exit 1
  timeout 360s pnpm build || exit 1
  RUNNER_TEMP="$evidence" timeout --signal=TERM --kill-after=15s 480s node "$runner/installed-smoke.mjs" "$PWD" || exit 1
) >"$evidence/installed.log" 2>&1; then
  echo "$provider installed application passed"
else
  result=1
  echo "$provider installed application failed"
fi
tail -n 100 "$evidence/installed.log"
exit "$result"
