import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shiftPeriod, periodName, budgetPeriod, dayKey, dayProgress } from '../logic.js';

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

test('dayProgress counts today as passed, across month and year ends', () => {
  // 28 Nov – 27 Dec 2026 = 30 days
  assert.deepEqual(dayProgress(D(2026, 12, 14), D(2026, 12, 14)), { passed: 17, total: 30, left: 13 });
  assert.deepEqual(dayProgress(D(2026, 12, 14), D(2026, 11, 28)), { passed: 1, total: 30, left: 29 });
  assert.deepEqual(dayProgress(D(2026, 12, 14), D(2026, 12, 27)), { passed: 30, total: 30, left: 0 });
  // 28 Jan – 27 Feb 2027 = 31 days; 28 Feb – 27 Mar 2027 = 28 days
  assert.equal(dayProgress(D(2027, 2, 1), D(2027, 2, 1)).total, 31);
  assert.equal(dayProgress(D(2027, 3, 1), D(2027, 3, 1)).total, 28);
});

test('dayProgress: past month is full, future month is empty', () => {
  assert.deepEqual(dayProgress(D(2026, 11, 10), D(2026, 12, 14)), { passed: 31, total: 31, left: 0 });
  assert.deepEqual(dayProgress(D(2027, 1, 10), D(2026, 12, 14)), { passed: 0, total: 31, left: 31 });
});
