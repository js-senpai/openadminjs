const NAME = /^(?:openadminjs|@openadminjs\/[a-z][a-z0-9-]*)$/;
const VERSION = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const MAX_BYTES = 1024 * 1024;

function validIntegrity(value) {
  return typeof value === 'string' && /^sha512-[A-Za-z0-9+/]{86}==$/.test(value) && Buffer.from(value.slice(7), 'base64').toString('base64') === value.slice(7);
}
function assertCandidate(entry) {
  if (!entry || typeof entry.name !== 'string' || !NAME.test(entry.name) || typeof entry.version !== 'string' || !VERSION.test(entry.version) || !validIntegrity(entry.integrity)) throw Error('Invalid candidate identity or integrity');
}

export function compareRegistryIntegrity(entry, metadata) {
  assertCandidate(entry);
  if (metadata?.name !== entry.name || metadata.version !== entry.version || !validIntegrity(metadata.dist?.integrity)) return 'unknown';
  return metadata.dist.integrity === entry.integrity ? 'match' : 'mismatch';
}

async function boundedJson(response) {
  const reader = response.body?.getReader();
  if (!reader) throw Error('Missing response body');
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) throw Error('Registry response too large');
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks, size).toString('utf8'));
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

// Read-only metadata lookup; missing is evidence, never authorization to publish.
export async function lookupRegistryIntegrity(entry, { request = fetch } = {}) {
  assertCandidate(entry);
  const url = 'https://registry.npmjs.org/' + encodeURIComponent(entry.name) + '/' + encodeURIComponent(entry.version);
  try {
    const response = await request(url, { redirect: 'error', credentials: 'omit', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    if (response.status !== 200) {
      await response.body?.cancel();
      return response.status === 404 ? 'missing' : 'unknown';
    }
    return compareRegistryIntegrity(entry, await boundedJson(response));
  } catch {
    return 'unknown';
  }
}
