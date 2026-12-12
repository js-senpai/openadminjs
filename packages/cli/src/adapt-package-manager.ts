import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export type PackageManager = "pnpm" | "npm" | "yarn";

const WORKSPACE_GLOBS = ["apps/*", "packages/*"];

const ROOT_SCRIPTS: Record<PackageManager, Record<string, string>> = {
  pnpm: {
    dev: "pnpm --parallel --filter @openadminjs/api --filter @openadminjs/admin dev",
    build: "pnpm -r build",
    start: "pnpm --parallel --filter @openadminjs/api --filter @openadminjs/admin start",
    lint: "pnpm -r lint",
    typecheck: "pnpm -r typecheck",
    test: "pnpm -r test",
    "db:migrate": "pnpm --filter @openadminjs/api db:migrate",
    "db:migrate:deploy": "pnpm --filter @openadminjs/api db:migrate:deploy",
    "db:seed": "pnpm --filter @openadminjs/api db:seed",
    "db:studio": "pnpm --filter @openadminjs/api db:studio",
    "db:reset": "pnpm --filter @openadminjs/api db:reset",
    generate: "pnpm --filter @openadminjs/api generate"
  },
  npm: {
    dev: "npm run dev --workspace=@openadminjs/api --workspace=@openadminjs/admin --if-present",
    build: "npm run build --workspaces --if-present",
    start: "npm run start --workspace=@openadminjs/api --workspace=@openadminjs/admin --if-present",
    lint: "npm run lint --workspaces --if-present",
    typecheck: "npm run typecheck --workspaces --if-present",
    test: "npm run test --workspaces --if-present",
    "db:migrate": "npm run db:migrate --workspace=@openadminjs/api",
    "db:migrate:deploy": "npm run db:migrate:deploy --workspace=@openadminjs/api",
    "db:seed": "npm run db:seed --workspace=@openadminjs/api",
    "db:studio": "npm run db:studio --workspace=@openadminjs/api",
    "db:reset": "npm run db:reset --workspace=@openadminjs/api",
    generate: "npm run generate --workspace=@openadminjs/api"
  },
  yarn: {
    dev: "yarn workspace @openadminjs/api dev & yarn workspace @openadminjs/admin dev",
    build: "yarn workspaces run build",
    start: "yarn workspace @openadminjs/api start & yarn workspace @openadminjs/admin start",
    lint: "yarn workspaces run lint",
    typecheck: "yarn workspaces run typecheck",
    test: "yarn workspaces run test",
    "db:migrate": "yarn workspace @openadminjs/api db:migrate",
    "db:migrate:deploy": "yarn workspace @openadminjs/api db:migrate:deploy",
    "db:seed": "yarn workspace @openadminjs/api db:seed",
    "db:studio": "yarn workspace @openadminjs/api db:studio",
    "db:reset": "yarn workspace @openadminjs/api db:reset",
    generate: "yarn workspace @openadminjs/api generate"
  }
};

type PackageJson = Record<string, unknown> & {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
};

function findPackageJsonFiles(dir: string): string[] {
  const files: string[] = [];
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop();
    if (!current) continue;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".next" || entry.name === "dist" || entry.name === ".turbo") {
        continue;
      }
      const path = join(current, entry.name);
      if (entry.isDirectory()) stack.push(path);
      else if (entry.name === "package.json") files.push(path);
    }
  }
  return files;
}

// A wildcard does not match prerelease versions in npm/Yarn semver resolution.
function localWorkspaceVersions(targetDir: string): Map<string, string> {
  const versions = new Map<string, string>();
  for (const folder of ["apps", "packages"]) {
    const directory = join(targetDir, folder);
    if (!existsSync(directory)) continue;
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const file = join(directory, entry.name, "package.json");
      if (!existsSync(file)) continue;
      const pkg = readPackageJson(file);
      if (typeof pkg.name !== "string" || typeof pkg.version !== "string" || !pkg.version) {
        throw new Error("Missing local workspace name or version: " + file);
      }
      if (versions.has(pkg.name)) throw new Error("Duplicate local workspace package: " + pkg.name);
      versions.set(pkg.name, pkg.version);
    }
  }
  return versions;
}

function replaceWorkspaceProtocol(pkg: PackageJson, versions: Map<string, string>): void {
  for (const section of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"] as const) {
    const deps = pkg[section];
    if (!deps) continue;
    for (const [name, version] of Object.entries(deps)) {
      if (!version.startsWith("workspace:")) continue;
      const local = versions.get(name);
      if (!local) throw new Error("Missing local workspace dependency: " + name);
      deps[name] = local;
    }
  }
}

function readPackageJson(path: string): PackageJson {
  return JSON.parse(readFileSync(path, "utf8")) as PackageJson;
}

function writePackageJson(path: string, pkg: PackageJson): void {
  writeFileSync(path, `${JSON.stringify(pkg, null, 2)}\n`);
}


// pnpm's parent>child selectors are not npm package names. Keep range
// selectors intact and merge scoped children with any existing parent pin.
type NpmOverride = string | { [key: string]: NpmOverride };
const parentSelector = /^((?:@[\w.-]+\/)?[\w.-]+(?:@[^<>=\s]+)?)>((?:@[\w.-]+\/)?[\w.-]+(?:@[^<>=\s]+)?)$/;
const bareSelector = /^(?:@[\w.-]+\/)?[\w.-]+$/;

export function toNpmOverrides(overrides: Record<string, string>): Record<string, NpmOverride> {
  const result: Record<string, NpmOverride> = Object.create(null);
  for (const [key, version] of Object.entries(overrides)) {
    if (!parentSelector.test(key)) result[key] = version;
  }
  for (const [key, version] of Object.entries(overrides)) {
    const match = parentSelector.exec(key);
    if (!match) continue;
    const [, parent, child] = match;
    const existing = result[parent!];
    const nested: Record<string, NpmOverride> = Object.assign(Object.create(null),
      typeof existing === "string" ? { ".": existing } : existing ?? {});
    nested[child!] = version;
    result[parent!] = nested;
  }
  return result;
}

// Yarn Classic cannot represent arbitrary version-qualified pnpm selectors.
// Its policy must be reviewed explicitly rather than widened to every major.
function yarnPolicy(root: PackageJson, overrides: Record<string, string>): Record<string, string> {
  const policy = root.openadminDependencyPolicy as { yarnResolutions?: Record<string, string> } | undefined;
  if (policy?.yarnResolutions) return { ...policy.yarnResolutions };
  const result: Record<string, string> = Object.create(null);
  for (const [key, version] of Object.entries(overrides)) {
    if (!bareSelector.test(key)) throw new Error("Yarn requires explicit resolutions for selector: " + key);
    result[key] = version;
  }
  return result;
}

type NpmPeerCompatibility = { graphqlUtils: string; next: string; nextIntl: string; sharp: string };
type Manifest = { file: string; pkg: PackageJson };

// Apply only the reviewed built-in scaffold policy. npm's Arborist can create
// conflicting peer contexts for redundant direct pins and nested overrides.
// Preserve all other security rules and fail closed on template drift.
function applyNpmPeerCompatibility(targetDir: string, root: PackageJson, manifests: Manifest[], policy: NpmPeerCompatibility): void {
  const overrides = root.overrides as Record<string, NpmOverride>;
  function app(name: "api" | "admin" | "web"): PackageJson {
    const pkg = manifests.find(m => m.file === join(targetDir, "apps", name, "package.json"))?.pkg;
    if (!pkg?.dependencies) throw new Error("Missing npm peer policy manifest: " + name);
    return pkg;
  }
  for (const parent of ["@nestjs/graphql", "@graphql-tools/schema", "@graphql-tools/merge"]) {
    const entry = overrides[parent];
    if (!entry || typeof entry === "string" || entry["@graphql-tools/utils"] !== policy.graphqlUtils) {
      throw new Error("Unexpected GraphQL override: " + parent);
    }
    delete entry["@graphql-tools/utils"];
    const keys = Object.keys(entry);
    if (!keys.length) delete overrides[parent];
    else if (keys.length === 1 && keys[0] === ".") overrides[parent] = entry["."]!;
  }
  if (Object.hasOwn(overrides, "@graphql-tools/utils") && overrides["@graphql-tools/utils"] !== policy.graphqlUtils) {
    throw new Error("Conflicting GraphQL utils override");
  }
  overrides["@graphql-tools/utils"] = policy.graphqlUtils;

  const api = app("api");
  const removed = new Set<string>();
  for (const [name, value] of Object.entries(overrides)) {
    if (!name.startsWith("@nestjs/") || typeof value !== "string" || api.dependencies?.[name] !== value) continue;
    delete overrides[name];
    removed.add(name);
  }
  if (!removed.has("@nestjs/graphql") || !removed.has("@nestjs/apollo")) throw new Error("Expected exact Nest pins not found");

  const nextRange = "next@>=15.0.0 <" + policy.next;
  const next = overrides.next;
  if (overrides[nextRange] !== policy.next || !next || typeof next === "string" || next.sharp !== policy.sharp ||
      Object.keys(next).length !== 1 || (Object.hasOwn(overrides, "sharp") && overrides.sharp !== policy.sharp)) {
    throw new Error("Unexpected Next override policy");
  }
  delete overrides[nextRange];
  delete overrides.next;
  overrides.sharp = policy.sharp;
  for (const name of ["admin", "web"] as const) {
    const deps = app(name).dependencies!;
    if (deps.next !== "^" + policy.next) throw new Error("Unexpected direct Next range");
    deps.next = policy.next;
    if (name === "admin") {
      if (deps["next-intl"] !== "^" + policy.nextIntl) throw new Error("Unexpected next-intl range");
      deps["next-intl"] = policy.nextIntl;
    }
  }
}

/** Rewrites a scaffolded monorepo for npm or yarn (template ships pnpm-first). */
export function adaptProjectForPackageManager(targetDir: string, packageManager: PackageManager): void {
  if (packageManager === "pnpm") return;

  const rootPath = join(targetDir, "package.json");
  if (!existsSync(rootPath)) return;

  const root = readPackageJson(rootPath);
  const pnpmOverrides =
    typeof root.pnpm === "object" && root.pnpm !== null && "overrides" in root.pnpm
      ? (root.pnpm as { overrides?: Record<string, string> }).overrides
      : undefined;

  root.workspaces = WORKSPACE_GLOBS;
  root.scripts = { ...(root.scripts as Record<string, string>), ...ROOT_SCRIPTS[packageManager] };
  delete root.packageManager;
  delete root.pnpm;

  if (pnpmOverrides) {
    if (packageManager === "npm") {
      root.overrides = { ...(root.overrides as Record<string, NpmOverride> | undefined), ...toNpmOverrides(pnpmOverrides) };
    } else {
      root.resolutions = { ...(root.resolutions as Record<string, string> | undefined), ...yarnPolicy(root, pnpmOverrides) };
    }
  }
  const npmCompatibility = (root.openadminDependencyPolicy as { npmPeerCompatibility?: NpmPeerCompatibility } | undefined)?.npmPeerCompatibility;
  delete root.openadminDependencyPolicy;

  // Validate every local link before modifying any manifest on disk.
  const versions = localWorkspaceVersions(targetDir);
  const manifests = findPackageJsonFiles(targetDir).map(file => ({
    file, pkg: file === rootPath ? root : readPackageJson(file)
  }));
  for (const { pkg } of manifests) replaceWorkspaceProtocol(pkg, versions);
  if (packageManager === "npm" && npmCompatibility) applyNpmPeerCompatibility(targetDir, root, manifests, npmCompatibility);
  for (const { file, pkg } of manifests) writePackageJson(file, pkg);

  const pnpmWorkspaceFile = join(targetDir, "pnpm-workspace.yaml");
  if (existsSync(pnpmWorkspaceFile)) rmSync(pnpmWorkspaceFile);
}
