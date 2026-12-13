#!/usr/bin/env bash
# Read-only registry acceptance. Run ONLY on a disposable Linux CI VM.
set -euo pipefail
if [[ $# != 4 || "${OA_DISPOSABLE_RUNNER:-}" != 1 ]]; then
  echo 'Usage: OA_DISPOSABLE_RUNNER=1 bash scripts/ai/public-scaffold-browser.sh <candidate-dir> <runtime-dir> <postgresql|mysql|sqlite> <new-evidence-dir>' >&2
  exit 1
fi
root="$(cd "$(dirname "$0")/../.." && pwd)"
cli_dir="$(realpath "$1")"
runtime_dir="$(realpath "$2")"
db="$3"
evidence="$(realpath -m "$4")"
case "$db" in postgresql|mysql|sqlite) ;; *) exit 1 ;; esac
[[ ! -e "$evidence" ]] || { echo 'Evidence directory already exists' >&2; exit 1; }
scratch="$(mktemp -d)"
container=""
cleanup() {
  if [[ -n "$container" ]]; then docker rm -f "$container" >/dev/null 2>&1 || true; fi
  rm -rf -- "$scratch"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
unset NODE_AUTH_TOKEN NPM_TOKEN DATABASE_URL JWT_SECRET
export NPM_CONFIG_REGISTRY=https://registry.npmjs.org
export NPM_CONFIG_USERCONFIG="$scratch/user.npmrc"
export NPM_CONFIG_GLOBALCONFIG="$scratch/global.npmrc"
export NPM_CONFIG_CACHE="$scratch/npm-cache"
export NPM_CONFIG_ENGINE_STRICT=true
touch "$NPM_CONFIG_USERCONFIG" "$NPM_CONFIG_GLOBALCONFIG"
mkdir -p "$evidence"
export RUNNER_TEMP="$evidence"
# Verify all 14 original archives and exact public integrity before installing anything.
cd "$root"
node --input-type=module -e '
import {writeFileSync} from "node:fs";
import {inspectCandidateRegistry} from "./scripts/ai/candidate-registry.mjs";
import {currentConsumerPlan} from "./scripts/ai/current-registry-consumer.mjs";
const [root,cli,runtime,out]=process.argv.slice(1);
const report=await inspectCandidateRegistry(root,cli,runtime);
const packages=currentConsumerPlan(report);
writeFileSync(out, JSON.stringify({packages},null,2)+"\n");
' "$root" "$cli_dir" "$runtime_dir" "$evidence/verified-registry.json"
runner="$scratch/runner"
mkdir "$runner"
cd "$runner"
node --input-type=module -e '
import {readFileSync,writeFileSync} from "node:fs";
const {packages}=JSON.parse(readFileSync(process.argv[1],"utf8"));
const cli=packages.find(p=>p.name==="openadminjs");
writeFileSync("package.json",JSON.stringify({private:true,type:"module",dependencies:{openadminjs:cli.version,playwright:"1.56.1","js-yaml":"4.3.2"}}));
' "$evidence/verified-registry.json"
npm install --package-lock-only --ignore-scripts --no-audit --no-fund
cd "$root"
node --input-type=module -e '
import {readFileSync} from "node:fs";
import {verifyConsumerLock} from "./scripts/ai/recovery-lib.mjs";
const {packages}=JSON.parse(readFileSync(process.argv[1],"utf8"));
verifyConsumerLock(JSON.parse(readFileSync(process.argv[2],"utf8")),packages.filter(p=>p.name==="openadminjs"));
' "$evidence/verified-registry.json" "$runner/package-lock.json"
cd "$runner"
npm ci --ignore-scripts --no-audit --no-fund
cp "$root/scripts/installed-smoke.mjs" .
npx --no-install playwright install --with-deps chromium
# Only new disposable loopback databases; no caller-supplied connection strings.
if [[ "$db" == postgresql ]]; then
  container="$(docker run -d -p 127.0.0.1::5432 -e POSTGRES_USER=openadminjs -e POSTGRES_PASSWORD=openadminjs -e POSTGRES_DB=openadminjs postgres:16@sha256:ce81150802644ddfac1db4da9e63be6f2a3818aa6ee98a7a28838aeea65dc37a)"
  port="$(docker port "$container" 5432/tcp | awk -F: '{print $NF}')"
  export DATABASE_URL="postgresql://openadminjs:openadminjs@127.0.0.1:$port/openadminjs?schema=public"
  ready=0
  for i in $(seq 1 60); do if docker exec "$container" pg_isready -h 127.0.0.1 -U openadminjs -d openadminjs; then ready=1; break; fi; sleep 2; done
  [[ "$ready" == 1 ]]
elif [[ "$db" == mysql ]]; then
  container="$(docker run -d -p 127.0.0.1::3306 -e MYSQL_ROOT_PASSWORD=root -e MYSQL_USER=openadminjs -e MYSQL_PASSWORD=openadminjs -e MYSQL_DATABASE=openadminjs mysql:8@sha256:8c233bad33d520a7aae1c1e619c3a9775f4a1ba2d463d692fada04ec7f40be00)"
  port="$(docker port "$container" 3306/tcp | awk -F: '{print $NF}')"
  export DATABASE_URL="mysql://openadminjs:openadminjs@127.0.0.1:$port/openadminjs"
  ready=0
  for i in $(seq 1 60); do if docker exec "$container" mysql --protocol=TCP -h 127.0.0.1 -uopenadminjs -popenadminjs -Dopenadminjs -e 'SELECT 1'; then ready=1; break; fi; sleep 2; done
  [[ "$ready" == 1 ]]
else
  export DATABASE_URL=file:./dev.db
fi
export QA_ADMIN_PASSWORD="$(node -e 'process.stdout.write(require("node:crypto").randomBytes(24).toString("hex"))')"
cd "$scratch"
"$runner/node_modules/.bin/openadminjs" create registry-app --pm pnpm --db "$db" --db-url "$DATABASE_URL" --admin-email admin@example.test --admin-password-env QA_ADMIN_PASSWORD --skip-redis --no-git --non-interactive --no-install --runtime registry >/dev/null
app="$scratch/registry-app"
cd "$root"
node --input-type=module -e '
import {readFileSync} from "node:fs";
import {readScaffoldContract,validateScaffoldContract} from "./scripts/ai/scaffold-contract.mjs";
const [app,report]=process.argv.slice(1);
const {packages}=JSON.parse(readFileSync(report,"utf8"));
const versions=Object.fromEntries(packages.filter(p=>p.name!=="openadminjs").map(p=>[p.name,p.version]));
validateScaffoldContract(readScaffoldContract(app,versions),versions);
' "$app" "$evidence/verified-registry.json"
cd "$app"
pnpm install --lockfile-only --ignore-scripts --config.engine-strict=true --store-dir "$scratch/pnpm-store"
cd "$root"
node --input-type=module -e '
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {join} from "node:path";
import {verifyPublicScaffoldLock} from "./scripts/ai/public-scaffold-lock.mjs";
const [runner,app,report]=process.argv.slice(1);
const yaml=createRequire(join(runner,"package.json"))("js-yaml");
const {packages}=JSON.parse(readFileSync(report,"utf8"));
console.log("Verified public runtime lock entries:",verifyPublicScaffoldLock(yaml.load(readFileSync(join(app,"pnpm-lock.yaml"),"utf8")),packages));
' "$runner" "$app" "$evidence/verified-registry.json"
cd "$app"
cp pnpm-lock.yaml "$evidence/pnpm-lock.yaml"
pnpm install --frozen-lockfile --config.engine-strict=true --store-dir "$scratch/pnpm-store"
cmp pnpm-lock.yaml "$evidence/pnpm-lock.yaml"
node "$root/scripts/ai/scaffold-audit.mjs" "$app"
pnpm exec prisma validate --schema prisma/schema.prisma
pnpm db:init
pnpm db:seed
pnpm schema:check
node scripts/install-crm.mjs --dry-run
pnpm build
node "$runner/installed-smoke.mjs" "$app"
printf '%s\n' "{\"provider\":\"$db\",\"scope\":\"public-registry-scaffold\",\"status\":\"passed\"}" > "$evidence/result.json"
