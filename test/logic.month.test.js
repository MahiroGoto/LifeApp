import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shiftPeriod, periodName, budgetPeriod, dayKey } from '../logic.js';

const D = (y, m, d) => new Date(y, m - 1, d);

test('shiftPeriod moves whole budget months, across the year end', () => {
  assert.equal(dayKey(shiftPeriod(D(2026, 12, 14), -1)), '2026-10-28');
  assert.equal(dayKey(shiftPeriod(D(2026, 12, 14), 0)), '2026-11-28');
  assert.equal(dayKey(shiftPeriod(D(2026, 12, 14), 1)), '2026-12-28');
  assert.equal(dayKey(shiftPeriod(D(2026, 12, 14), 2)), '2027-01-28');
  assert.equal(dayKey(shiftPeriod(D(2027, 1, 5), -12)), '2025-12-28');
});

test('a shifted date lies inside the target budget month', () => {
  const p = budgetPeriod(shiftPeriod(D(2026, 12, 14), 1));
  assert.equal(dayKey(p.start), '2026-12-28');
  assert.equal(dayKey(p.end), '2027-01-27');
});

test('periodName is the month the budget month ends in', () => {
  assert.equal(periodName(D(2026, 12, 14)), 'Dec');
  assert.equal(periodName(D(2026, 11, 28)), 'Dec');
  assert.equal(periodName(D(2026, 11, 27)), 'Nov');
  assert.equal(periodName(D(2026, 12, 28)), 'Jan');
});
