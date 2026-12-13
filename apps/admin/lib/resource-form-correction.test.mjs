import assert from 'node:assert/strict';
import { test } from 'vitest';
import * as form from './resource-form-payload.ts';
const title = { type: 'text', required: true };
const metadata = { type: 'json' };
test('corrected required field clears only its own error', () => {
  const previous = { title: ['Required'], metadata: ['Enter valid JSON.'] };
  assert.deepEqual(form.refreshFieldError(previous, 'title', title, 'create', 'Post'), { metadata: ['Enter valid JSON.'] });
  assert.deepEqual(previous, { title: ['Required'], metadata: ['Enter valid JSON.'] });
});
test('still-invalid correction replaces server error with current local error', () => {
  assert.deepEqual(form.refreshFieldError({ title: ['Already exists'] }, 'title', title, 'create', ' '), { title: ['Required'] });
  assert.deepEqual(form.refreshFieldError({ metadata: ['Server error'] }, 'metadata', metadata, 'create', '{'), { metadata: ['Enter valid JSON.'] });
});
test('corrected server error and valid JSON clear without a request', () => {
  assert.deepEqual(form.refreshFieldError({ title: ['Already exists'] }, 'title', title, 'create', 'Different'), {});
  assert.deepEqual(form.refreshFieldError({ metadata: ['Enter valid JSON.'] }, 'metadata', metadata, 'create', 'null'), {});
});
test('untouched errors and unchanged edit values retain existing validation policy', () => {
  const previous = { metadata: ['Enter valid JSON.'] };
  assert.equal(form.refreshFieldError(previous, 'title', title, 'create', ''), previous);
  assert.deepEqual(form.refreshFieldError({ title: ['Server error'] }, 'title', title, 'edit', 'Original', { title: 'Original' }), {});
});
