import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareRegistryIntegrity, lookupRegistryIntegrity } from './registry-integrity.mjs';

const expected = 'sha512-' + Buffer.alloc(64, 1).toString('base64');
const other = 'sha512-' + Buffer.alloc(64, 2).toString('base64');
const entry = { name: '@openadminjs/core', version: '0.2.0-rc.1', integrity: expected };
const metadata = { name: entry.name, version: entry.version, dist: { integrity: expected } };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status });

test('exact version metadata matches only canonical SHA-512', () => {
  assert.equal(compareRegistryIntegrity(entry, metadata), 'match');
  assert.equal(compareRegistryIntegrity(entry, { ...metadata, dist: { integrity: other } }), 'mismatch');
  for (const integrity of [undefined, 'sha1-deadbeef', expected + ' ', expected.slice(0, -3) + 'B==']) {
    assert.equal(compareRegistryIntegrity(entry, { ...metadata, dist: { integrity } }), 'unknown');
  }
});
test('wrong name, version, or malformed metadata is unknown', () => {
  for (const value of [null, [], {}, { ...metadata, name: 'other' }, { ...metadata, version: 'latest' }]) {
    assert.equal(compareRegistryIntegrity(entry, value), 'unknown');
  }
});
test('uses fixed HTTPS origin, exact encoded version, no redirects or credentials', async () => {
  const result = await lookupRegistryIntegrity(entry, { request: async (url, options) => {
    assert.equal(url, 'https://registry.npmjs.org/%40openadminjs%2Fcore/0.2.0-rc.1');
    assert.equal(options.redirect, 'error');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.headers.accept, 'application/json');
    assert.ok(options.signal instanceof AbortSignal);
    return json(metadata);
  } });
  assert.equal(result, 'match');
});
test('only an exact registry HTTP 404 is missing', async () => {
  for (const status of [401, 403, 429, 500, 503]) {
    assert.equal(await lookupRegistryIntegrity(entry, { request: async () => json({ error: 'E404' }, status) }), 'unknown');
  }
  assert.equal(await lookupRegistryIntegrity(entry, { request: async () => json({ error: 'not found' }, 404) }), 'missing');
  assert.equal(await lookupRegistryIntegrity(entry, { request: async () => json({ error: 'E404' }) }), 'unknown');
});
test('network failures, malformed and oversized bodies are unknown', async () => {
  for (const request of [async () => { throw Error('network'); }, async () => new Response('{'), async () => new Response('x'.repeat(1024 * 1024 + 1))]) {
    assert.equal(await lookupRegistryIntegrity(entry, { request }), 'unknown');
  }
});
test('invalid local identity and digest fail before network access', async () => {
  let calls = 0;
  for (const patch of [{ name: '../other' }, { name: '@openadminjs/../core' }, { version: 'latest' }, { version: '../1.0.0' }, { integrity: 'bad' }]) {
    await assert.rejects(lookupRegistryIntegrity({ ...entry, ...patch }, { request: async () => { calls++; return json(metadata); } }), /Invalid candidate/);
  }
  assert.equal(calls, 0);
});
