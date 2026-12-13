/** Approved Node release lines; kept in sync with package.json engines. */
export const NODE_ENGINE_RANGE = "^22.15.0 || ^24.0.0";
export const MIN_NODE_MAJOR = 22;

export function isSupportedNode(version = process.versions.node): boolean {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(version);
  if (!match || match[0] !== version) return false;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  if (![major, minor, patch].every(Number.isSafeInteger)) return false;
  return (major === MIN_NODE_MAJOR && minor >= 15) || major === 24;
}

export function assertSupportedNode(version = process.versions.node): void {
  if (!isSupportedNode(version)) {
    throw new Error(`Node.js ${NODE_ENGINE_RANGE} is required (found ${version}). Please upgrade to Node.js 22.15.0 or newer within 22.x, or Node.js 24 LTS.`);
  }
}
