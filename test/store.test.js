import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../store.js';

const fake = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m };
};

test('an added entry is seen by a fresh store on the same storage', () => {
  const s = fake();
  const e = createStore(s).add({ ts: '2026-12-07T03:00:00.000Z', what: 'Lunch', amount: 900 });
  assert.ok(e.id);
  assert.deepEqual(createStore(s).entries(), [e]);
});

test('update and remove', () => {
  const st = createStore(fake());
  const e = st.add({ ts: '2026-12-07T03:00:00.000Z', what: 'Lunch', amount: 900 });
  st.update(e.id, { what: 'Dinner' });
  assert.equal(st.entries()[0].what, 'Dinner');
  assert.equal(st.entries()[0].amount, 900);
  st.remove(e.id);
  assert.deepEqual(st.entries(), []);
});

test('limits are saved', () => {
  const s = fake();
  createStore(s).saveLimits([{ from: '2026-11-28', amount: 120000 }]);
  assert.deepEqual(createStore(s).limits(), [{ from: '2026-11-28', amount: 120000 }]);
});

test('corrupt or missing data reads as empty and is not overwritten by reading', () => {
  const s = fake({ 'lifeapp.entries.v1': '{oops', 'lifeapp.limits.v1': '"str"' });
  const st = createStore(s);
  assert.deepEqual(st.entries(), []);
  assert.deepEqual(st.limits(), []);
  assert.equal(s._m.get('lifeapp.entries.v1'), '{oops');
  assert.deepEqual(createStore(fake()).entries(), []);
});

test('replaceAll swaps the whole list', () => {
  const st = createStore(fake());
  st.add({ ts: 't', what: 'a', amount: 1 });
  st.replaceAll([{ id: 'z', ts: 't', what: 'b', amount: 2 }]);
  assert.deepEqual(st.entries().map((e) => e.id), ['z']);
});
