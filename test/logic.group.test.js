import { test } from 'node:test';
import assert from 'node:assert/strict';
import { limitFor, setLimit, periodTotal, groupByWeek } from '../logic.js';

const D = (y, m, d, h = 12) => new Date(y, m - 1, d, h);
const E = (d, amount, what = 'x') => ({ id: String(Math.random()), ts: d.toISOString(), what, amount });

test('no limit set gives null', () => {
  assert.equal(limitFor([], D(2026, 12, 14)), null);
});

test('a limit change applies from its period on; earlier periods keep theirs', () => {
  let L = setLimit([], D(2026, 12, 14), 120000);
  L = setLimit(L, D(2027, 1, 10), 100000);
  assert.equal(limitFor(L, D(2026, 12, 1)), 120000);
  assert.equal(limitFor(L, D(2027, 2, 10)), 100000);
  assert.equal(limitFor(L, D(2026, 10, 1)), null);
});

test('editing twice in the same period keeps one entry', () => {
  let L = setLimit([], D(2026, 12, 14), 120000);
  L = setLimit(L, D(2026, 12, 20), 90000);
  assert.equal(L.length, 1);
  assert.equal(limitFor(L, D(2026, 12, 14)), 90000);
});

test('setLimit does not mutate its input', () => {
  const L = [];
  setLimit(L, D(2026, 12, 14), 1);
  assert.equal(L.length, 0);
});

test('periodTotal uses the 28th boundary', () => {
  const es = [E(D(2026, 11, 27), 100), E(D(2026, 11, 28, 0), 200), E(D(2026, 12, 27, 23), 300), E(D(2026, 12, 28), 400)];
  assert.equal(periodTotal(es, D(2026, 12, 14)), 500);
});

test('groupByWeek gives labelled weeks with day totals', () => {
  const es = [E(D(2026, 12, 7, 9), 500, 'a'), E(D(2026, 12, 7, 8), 300, 'b'), E(D(2026, 12, 9), 1000)];
  const W = groupByWeek(es, D(2026, 12, 7), D(2026, 12, 20));
  assert.equal(W.length, 2);
  assert.equal(W[0].label, 'Dec, W50');
  assert.equal(W[0].key, '2026-12-07');
  assert.equal(W[0].days.length, 7);
  assert.equal(W[0].days[0].label, 'Dec 7');
  assert.equal(W[0].days[0].dow, 'Mon');
  assert.equal(W[0].days[0].total, 800);
  assert.deepEqual(W[0].days[0].entries.map((e) => e.what), ['b', 'a']);
  assert.equal(W[0].total, W[0].days.reduce((s, d) => s + d.total, 0));
  assert.equal(W[0].total, 1800);
  assert.equal(W[1].total, 0);
});

test('week label uses the Monday month and ISO week at year end', () => {
  const W = groupByWeek([], D(2026, 12, 30), D(2027, 1, 5));
  assert.deepEqual(W.map((w) => w.label), ['Dec, W53', 'Jan, W1']);
});
