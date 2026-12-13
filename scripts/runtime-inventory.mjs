import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// One ordered inventory for archive packing and CLI template generation.
export const runtimeNames = Object.freeze(['resource', 'core', 'auth', 'permissions', 'plugin-sdk', 'storage', 'queue', 'notifications', 'mail', 'payments', 'nest', 'admin-client', 'prisma']);
const archiveVersion = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

export function readRuntimePackages(root) {
  return Object.fromEntries(runtimeNames.map(name => {
    let pkg;
    try {
      pkg = JSON.parse(readFileSync(join(root, 'packages', name, 'package.json'), 'utf8'));
    } catch (cause) {
      throw new Error('Cannot read runtime manifest: ' + name, { cause });
    }
    if (pkg?.name !== '@openadminjs/' + name || typeof pkg.version !== 'string' || !archiveVersion.test(pkg.version)) {
      throw new Error('Invalid runtime manifest identity or version: ' + name);
    }
    return [name, pkg];
  }));
}

export function runtimeVersions(packages) {
  return Object.fromEntries(runtimeNames.map(name => [packages[name].name, packages[name].version]));
}

// Shared advertised engine metadata; changing this contract requires owner approval.
export function readCliReleaseIdentity(root) {
  const pkg = JSON.parse(readFileSync(join(root, 'packages', 'cli', 'package.json'), 'utf8'));
  const nodeEngine = pkg?.engines?.node;
  if (pkg?.name !== 'openadminjs' || typeof pkg.version !== 'string' || !archiveVersion.test(pkg.version) ||
      typeof nodeEngine !== 'string' || !nodeEngine || nodeEngine.trim() !== nodeEngine) throw Error('Invalid tracked CLI identity or engine');
  return { name: pkg.name, version: pkg.version, nodeEngine };
}

// Release entry points must reject source engine drift rather than silently
// advertising the CLI engine on independently packed runtime packages.
export function readReleaseInventory(root) {
  const cli = readCliReleaseIdentity(root);
  const packages = readRuntimePackages(root);
  for (const name of runtimeNames) {
    if (packages[name].engines?.node !== cli.nodeEngine) throw Error('Runtime engine metadata mismatch: ' + name);
  }
  return { cli, packages, versions: runtimeVersions(packages) };
}
