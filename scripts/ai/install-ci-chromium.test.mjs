import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isMicrosoftNobleSource, withIsolatedSources } from './install-ci-chromium.mjs';

const microsoft = 'deb [signed-by=/usr/share/keyrings/microsoft-prod.gpg] https://packages.microsoft.com/ubuntu/24.04/prod noble main';
const ubuntu = 'deb http://archive.ubuntu.com/ubuntu noble main';
const source = 'Types: deb\nURIs: https://packages.microsoft.com/ubuntu/24.04/prod/\nSuites: noble\nComponents: main\nSigned-By: /usr/share/keyrings/microsoft-prod.gpg';

test('isolates only an exclusive Microsoft Noble source', () => {
  assert.equal(isMicrosoftNobleSource('microsoft.list', '# comment\n' + microsoft), true);
  assert.equal(isMicrosoftNobleSource('microsoft.sources', source), true);
  for (const value of ['', ubuntu, microsoft + '\n' + ubuntu, microsoft.replace('noble', 'jammy'), microsoft.replace('packages.microsoft.com', 'packages.microsoft.com.example')]) assert.equal(isMicrosoftNobleSource('mixed.list', value), false);
  for (const value of [source + '\n\n' + source.replace('packages.microsoft.com', 'example.com'), source.replace('Suites: noble', 'Suites: noble jammy'), source.replace('Suites: noble', 'Suites: noble\n  jammy')]) assert.equal(isMicrosoftNobleSource('mixed.sources', value), false);
});

test('preserves real installation and restores sources on success and failure', () => {
  for (const fail of [false, true]) {
    const calls = [];
    const operation = () => withIsolatedSources(['a', 'b'], (from, to) => calls.push([from, to]), () => { calls.push('install'); if (fail) throw Error('install failed'); });
    if (fail) assert.throws(operation, /install failed/); else operation();
    assert.deepEqual(calls, [['a', 'a.openadminjs-disabled'], ['b', 'b.openadminjs-disabled'], 'install', ['b.openadminjs-disabled', 'b'], ['a.openadminjs-disabled', 'a']]);
  }
});

test('partial move failure restores earlier sources without installing', () => {
  const calls = [];
  assert.throws(() => withIsolatedSources(['a', 'b'], (from, to) => { calls.push([from, to]); if (from === 'b') throw Error('move failed'); }, () => assert.fail('must not install')), /move failed/);
  assert.deepEqual(calls, [['a', 'a.openadminjs-disabled'], ['b', 'b.openadminjs-disabled'], ['a.openadminjs-disabled', 'a']]);
});

test('restore failure is blocking and still attempts all remaining restores', () => {
  const calls = [];
  assert.throws(() => withIsolatedSources(['a', 'b'], (from, to) => { calls.push([from, to]); if (from === 'b.openadminjs-disabled') throw Error('restore failed'); }, () => {}), /Could not restore/);
  assert.equal(calls.at(-1)[0], 'a.openadminjs-disabled');
});
