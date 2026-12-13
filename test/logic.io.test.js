import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, toCSV, fromCSV, suggestions } from '../logic.js';

test('parseAmount accepts full-width and formatted yen', () => {
  assert.equal(parseAmount('１２００'), 1200);
  assert.equal(parseAmount('¥1,200'), 1200);
  assert.equal(parseAmount('￥１，２００円'), 1200);
  assert.equal(parseAmount(' 850 '), 850);
});

test('parseAmount rejects empty, zero, negative and text', () => {
  for (const s of ['0', '-5', '', 'abc', '12a', '1.5']) assert.equal(parseAmount(s), null, s);
});

test('CSV round trip keeps commas, quotes, newlines and Japanese', () => {
  const es = [
    { id: '1', ts: new Date(2026, 11, 7, 12, 30).toISOString(), what: 'ランチ, "大盛り"\n2人', amount: 1800 },
    { id: '2', ts: new Date(2026, 11, 8, 8, 5).toISOString(), what: 'Konbini', amount: 420 },
  ];
  const csv = toCSV(es);
  assert.ok(csv.startsWith('﻿date,time,what,amount'));
  const { entries, skipped } = fromCSV(csv);
  assert.equal(skipped, 0);
  assert.deepEqual(entries.map((e) => [e.ts, e.what, e.amount]), es.map((e) => [e.ts, e.what, e.amount]));
  assert.ok(entries.every((e) => e.id && e.id !== '1' && e.id !== '2'));
});

test('fromCSV skips a row with a bad amount', () => {
  const { entries, skipped } = fromCSV('date,time,what,amount\n2026-12-07,12:00,a,abc\n2026-12-07,13:00,b,500\n');
  assert.equal(skipped, 1);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].what, 'b');
});

test('suggestions ranks frequent values first, case-insensitive prefix', () => {
  const es = ['Lunch', 'Konbini', 'lunch box', 'Konbini', 'Konbini', 'Lunch'].map((what, i) => ({ id: String(i), ts: '', what, amount: 1 }));
  assert.deepEqual(suggestions(es, 'k'), ['Konbini']);
  assert.deepEqual(suggestions(es, 'LU'), ['Lunch', 'lunch box']);
  assert.deepEqual(suggestions(es, ''), ['Konbini', 'Lunch', 'lunch box']);
});

test('mergeEntries skips entries already present, matching to the minute (CSV has no seconds)', async () => {
  const { mergeEntries } = await import('../logic.js');
  const cur = [{ id: 'a', ts: new Date(2026, 11, 9, 0, 9, 10).toISOString(), what: 'Groceries', amount: 6000 }];
  const inc = [
    { id: 'x', ts: new Date(2026, 11, 9, 0, 9, 0).toISOString(), what: 'Groceries', amount: 6000 },
    { id: 'y', ts: new Date(2026, 11, 9, 0, 9, 0).toISOString(), what: 'Groceries', amount: 600 },
    { id: 'z', ts: new Date(2026, 11, 9, 0, 9, 0).toISOString(), what: 'Groceries', amount: 600 },
  ];
  const { merged, added } = mergeEntries(cur, inc);
  assert.equal(added, 2); // x matches a; y and z are two real same-minute payments
  assert.deepEqual(merged.map((e) => e.id), ['a', 'y', 'z']);
});

test('restoring a backup into an empty store keeps same-minute duplicates; re-import still adds none', async () => {
  const { mergeEntries } = await import('../logic.js');
  const ts = new Date(2026, 11, 14, 9, 30).toISOString();
  const backup = [{ id: '1', ts, what: 'Coffee', amount: 300 }, { id: '2', ts, what: 'Coffee', amount: 300 }];
  const restored = mergeEntries([], backup);
  assert.equal(restored.added, 2);
  assert.equal(mergeEntries(restored.merged, backup).added, 0);
  assert.equal(mergeEntries(backup.slice(0, 1), backup).added, 1);
});
