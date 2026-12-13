import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, parseDayKey, budgetPeriod, weekStart, isoWeek, fmtHeaderDate, fmtYen } from '../logic.js';

const D = (y, m, d) => new Date(y, m - 1, d);

test('dayKey / parseDayKey round trip', () => {
  assert.equal(dayKey(D(2026, 12, 7)), '2026-12-07');
  assert.equal(parseDayKey('2026-12-07').getTime(), D(2026, 12, 7).getTime());
});

test('budget period mid-month runs 28 Nov to 27 Dec', () => {
  const p = budgetPeriod(D(2026, 12, 14));
  assert.equal(dayKey(p.start), '2026-11-28');
  assert.equal(dayKey(p.end), '2026-12-27');
});

test('27th is still in the same period', () => {
  assert.equal(dayKey(budgetPeriod(new Date(2026, 11, 27, 23, 59)).start), '2026-11-28');
});

test('28 Dec starts a period across the year end', () => {
  const p = budgetPeriod(D(2026, 12, 28));
  assert.equal(dayKey(p.start), '2026-12-28');
  assert.equal(dayKey(p.end), '2027-01-27');
});

test('early January belongs to the period from 28 Dec', () => {
  const p = budgetPeriod(D(2027, 1, 5));
  assert.equal(dayKey(p.start), '2026-12-28');
  assert.equal(dayKey(p.end), '2027-01-27');
});

test('ISO weeks incl. year boundary', () => {
  assert.deepEqual(isoWeek(D(2026, 12, 7)), { year: 2026, week: 50 });
  assert.deepEqual(isoWeek(D(2026, 12, 28)), { year: 2026, week: 53 });
  assert.deepEqual(isoWeek(D(2027, 1, 3)), { year: 2026, week: 53 });
  assert.deepEqual(isoWeek(D(2027, 1, 4)), { year: 2027, week: 1 });
});

test('weekStart is Monday', () => {
  assert.equal(dayKey(weekStart(D(2026, 12, 13))), '2026-12-07');
  assert.equal(dayKey(weekStart(D(2026, 12, 7))), '2026-12-07');
});

test('formatters', () => {
  assert.equal(fmtHeaderDate(D(2026, 12, 14)), '14.12.26');
  assert.equal(fmtYen(12300), '¥12,300');
  assert.equal(fmtYen(0), '¥0');
});
