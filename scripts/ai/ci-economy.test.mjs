import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateContainerPins } from "./check-container-pins.mjs";

const normalizeLines = source => source.replace(/\r\n/g, "\n");
const read = name => normalizeLines(readFileSync(new URL("../../.github/workflows/" + name + ".yml", import.meta.url), "utf8"));
const full = "    if: ${{ github.event_name != 'pull_request' || !github.event.pull_request.draft }}";
function job(source, id) {
  source = normalizeLines(source);
  const start = source.indexOf("\n  " + id + ":\n");
  assert.ok(start >= 0, id);
  const tail = source.slice(start + 1);
  return tail.split(/\n(?=  [a-z][\w-]+:\s*$)/m)[0];
}
test("draft-only economy preserves full non-draft, main and reusable CI", () => {
  const ci = read("ci");
  for (const id of ["cli", "database-matrix", "pack", "runtime-packages", "legacy-migrations", "runtime-scaffold"]) assert.ok(job(ci, id).includes(full), id);
  assert.ok(!job(ci, "checks").includes(full));
  assert.match(ci, /workflow_call:\s+inputs:\s+release_security_gate:\s+type: boolean\s+default: true/);
  assert.ok(ci.includes("github.event_name == 'workflow_dispatch' || inputs.release_security_gate"));
  assert.match(ci, /push:\s+branches: \[main\]/);
  assert.match(ci, /workflow_dispatch:/);
});
test("all four workflows refresh on ready and cancel obsolete PR runs only", () => {
  for (const name of ["ci", "quality-gates", "engineering-baseline", "runtime-codeql-diagnostics"]) {
    const source = read(name);
    assert.match(source, /types: \[opened, synchronize, reopened, ready_for_review, converted_to_draft\]/);
    assert.ok(source.includes("github.event.pull_request.number || github.run_id"));
    assert.ok(source.includes("cancel-in-progress: ${{ github.event_name == 'pull_request' }}"));
  }
});
test("defer duplicate coverage and CodeQL, not Linux policy", () => {
  const baseline = read("engineering-baseline");
  const onDemand = "    if: ${{ github.event_name == 'workflow_dispatch' || (github.event_name == 'pull_request' && !github.event.pull_request.draft) }}";
  for (const id of ["registry", "coverage"]) assert.ok(job(baseline, id).includes(onDemand), id);
  assert.match(baseline, /push:\s+branches: \[feat\/m0-agent-engineering\]\s+paths:/);
  assert.ok(job(baseline, "dependency-triage").includes("if: ${{ github.event_name == 'push' }}"));
  assert.ok(job(baseline, "dependency-triage").includes("for scope in prod dev"));
  assert.ok(job(baseline, "dependency-triage").includes('exit "$result"'));
  assert.ok(!job(baseline, "dependency-triage").includes("id-token: write"));
  assert.ok(job(read("runtime-codeql-diagnostics"), "diagnose").includes(full));
  const quality = read("quality-gates");
  assert.ok(quality.includes("github.event.pull_request.draft && '[\"ubuntu-24.04\"]' || '[\"ubuntu-24.04\",\"windows-latest\"]'"));
  assert.ok(job(quality, "agent-policy").includes("node scripts/ai/check-policy.mjs"));
  assert.ok(job(quality, "agent-policy").includes("node scripts/ai/secret-history.mjs"));
});

test("external runtime acceptance covers all providers using fresh artifacts", () => {
  const source = job(read("ci"), "runtime-scaffold");
  for (const db of ["postgresql", "mysql", "sqlite"]) assert.ok(source.includes("- db: " + db));
  assert.ok(source.includes("needs: [pack, runtime-packages]"));
  for (const artifact of ["openadminjs-candidate", "openadminjs-runtime-packages"]) assert.ok(source.includes("name: " + artifact));
  const verify = source.indexOf("verifiedCandidateEntries");
  const install = source.indexOf("npm install --no-audit");
  const copied = source.indexOf("provider-archive-check.mjs");
  const pnpm = source.indexOf("pnpm install --config.engine-strict=true");
  assert.ok(verify >= 0 && verify < install && install < copied && copied < pnpm);
  assert.ok(source.includes('create runtime-app --pm pnpm --db "$DB" --db-url "$DATABASE_URL"'));
  assert.ok(source.includes("name: smoke-external-runtime-"+'${{ matrix.db }}'));
  assert.ok(source.includes("Disposable database readiness failed"));
  assert.ok(source.includes("scripts/install-crm.mjs --dry-run"));
  assert.ok(source.includes("installed-smoke.mjs"));
});

test("job extraction is identical for LF and Windows CRLF checkouts", () => {
  const source = "jobs:\n  first:\n    name: First\n  second:\n    name: Second\n";
  assert.equal(job(source.replace(/\n/g, "\r\n"), "first"), job(source, "first"));
  assert.ok(!job(source, "first").includes("second:"));
});

test("external runtime database commands satisfy unchanged digest policy", () => {
  const source = job(read("ci"), "runtime-scaffold");
  assert.deepEqual(validateContainerPins(".github/workflows/ci.yml", source), []);
  const commands = source.split("\n").filter(line => line.trimStart().startsWith("docker run "));
  assert.equal(commands.length, 2);
  for (const command of commands) assert.match(command, /@sha256:[a-f0-9]{64}$/);
  assert.equal(validateContainerPins(".github/workflows/ci.yml", 'docker run -d "$IMAGE"').length, 1);
});

test("coverage tools install outside the workspace with exact versions", () => {
  const source = job(read("engineering-baseline"), "coverage");
  assert.ok(source.includes('tooling=$(mktemp -d "$RUNNER_TEMP/openadminjs-coverage.XXXXXX")'));
  assert.ok(source.includes('> "$tooling/package.json"'));
  assert.ok(source.includes('cd "$tooling"'));
  assert.ok(source.includes('pnpm add --save-exact --ignore-scripts --config.engine-strict=true'));
  assert.ok(source.includes('"@vitest/coverage-v8@$version" "vitest@$version"'));
  assert.ok(source.includes("Coverage tooling version mismatch"));
  assert.ok(source.includes('ln -s "$tooling/node_modules/@vitest/coverage-v8"'));
  assert.ok(source.includes("git diff --exit-code -- package.json pnpm-lock.yaml"));
  assert.ok(!source.includes('npm install --prefix "$tooling"'));
  for (const scope of ["prod", "dev"]) assert.ok(source.includes("pnpm audit --" + scope));
});

test("fresh candidate collision check runs once and preserves the report", () => {
  const source = job(read("ci"), "runtime-scaffold");
  const step = source.split("      - name: Read-only npm version collision preflight for fresh candidate\n")[1]?.split("\n      - name:")[0] ?? "";
  assert.ok(step.includes("if: matrix.db == 'sqlite'"));
  assert.ok(step.includes("set -euo pipefail"));
  assert.ok(step.includes('node scripts/ai/candidate-registry.mjs "$GITHUB_WORKSPACE" "$RUNNER_TEMP/candidate" "$RUNNER_TEMP/runtime" --prepublication'));
  assert.ok(step.includes('tee "$RUNNER_TEMP/smoke-results/registry-preflight.json"'));
  assert.ok(source.includes("path: "+'${{ runner.temp }}/smoke-results'));
  assert.ok(source.indexOf("verifiedCandidateEntries") < source.indexOf("--prepublication"));
  assert.ok(source.indexOf("--prepublication") < source.indexOf("npm install --no-audit"));
});

test("CLI publication requires a fresh matching runtime inventory", () => {
  const source = job(read("publish-cli"), "publish");
  assert.ok(source.includes("name: openadminjs-runtime-packages"));
  const gate = source.indexOf("--cli-publication");
  const publish = source.indexOf("npm publish ");
  assert.ok(gate >= 0 && gate < publish);
  assert.ok(source.includes('test "$disposition" = publish'));
  assert.ok(source.includes("Identical CLI version already published; no tag mutation"));
  assert.ok(source.includes("inputs.publish == true"));
  assert.ok(source.includes("refs/heads/main"));
});
