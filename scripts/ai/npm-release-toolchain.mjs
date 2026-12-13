// Publication-only toolchain requirements; not the consumer engine contract.
// https://docs.npmjs.com/trusted-publishers/
// https://docs.npmjs.com/staged-publishing/
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function stableVersion(value) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value)) throw Error('Expected stable toolchain version');
  const parts = value.split('.').map(Number);
  if (!parts.every(Number.isSafeInteger)) throw Error('Invalid toolchain version');
  return parts;
}
function atLeast(actual, minimum) {
  for (let i = 0; i < 3; i++) {
    if (actual[i] !== minimum[i]) return actual[i] > minimum[i];
  }
  return true;
}
export function requireReleaseToolchain(mode, node, npm) {
  if (mode !== 'direct' && mode !== 'stage') throw Error('Invalid release toolchain mode');
  if (!atLeast(stableVersion(node), [22,14,0])) throw Error('Release runner requires Node >=22.14.0');
  const minimum = mode === 'direct' ? [11,5,1] : [11,15,0];
  if (!atLeast(stableVersion(npm), minimum)) throw Error('Release runner requires npm >=' + minimum.join('.'));
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [mode, npm, ...extra] = process.argv.slice(2);
    if (extra.length) throw Error('Expected release mode and npm version');
    requireReleaseToolchain(mode, process.versions.node, npm);
    console.log('Release toolchain verified: Node ' + process.versions.node + ', npm ' + npm);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
