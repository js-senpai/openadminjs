import test from 'node:test';
import assert from 'node:assert/strict';
import { currentConsumerPlan } from './current-registry-consumer.mjs';
import { runtimeNames } from '../runtime-inventory.mjs';
const fixture = () => ({ registryReady: true, packages: ['openadminjs', ...runtimeNames.map(n => '@openadminjs/' + n)].map((name, i) => ({
  name, version: i ? '0.2.0-rc.3' : '0.3.0-rc.3', status: 'match', integrity: 'sha512-' + Buffer.alloc(64, i).toString('base64')
})) });
test('current consumer plan requires all exact verified archive identities', () => {
  const report = fixture();
  const plan = currentConsumerPlan(report);
  assert.equal(plan.length, 14);
  assert.deepEqual(plan[0], { name: 'openadminjs', version: '0.3.0-rc.3', expectedIntegrity: report.packages[0].integrity });
});
test('current consumer plan fails closed for missing, mismatched, unknown or incomplete evidence', () => {
  for (const mutate of [
    r => { r.registryReady = false; },
    r => { r.packages.pop(); },
    r => { r.packages[1] = r.packages[0]; },
    r => { r.packages[0].name = 'other'; },
    r => { r.packages[0].integrity = 'invalid'; },
    ...['missing', 'mismatch', 'unknown'].map(status => r => { r.packages[0].status = status; })
  ]) {
    const report = fixture();
    mutate(report);
    assert.throws(() => currentConsumerPlan(report), /not fully verified/);
  }
});
