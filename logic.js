// LifeApp — pure logic (dates, budget month, grouping, parsing, CSV).
// Works in the browser and in Node (ES module, no dependencies).
// All dates are local time.

const pad = (n) => String(n).padStart(2, '0');
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "YYYY-MM-DD" of a Date (local). */
export function dayKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local midnight Date from "YYYY-MM-DD". */
export function parseDayKey(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** The budget month containing d: 28th 00:00 → following 27th (inclusive). */
export function budgetPeriod(d) {
  const y = d.getFullYear();
  const m = d.getMonth();
  const start = d.getDate() >= 28 ? new Date(y, m, 28) : new Date(y, m - 1, 28);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 27);
  return { start, end };
}

/** Start (the 28th) of the budget month n months away from the one containing d. */
export function shiftPeriod(d, n) {
  const s = budgetPeriod(d).start;
  return new Date(s.getFullYear(), s.getMonth() + n, 28);
}

/** Name of a budget month = the month it ends in ("Dec" for 28 Nov – 27 Dec). */
export function periodName(d) {
  return MONTHS[budgetPeriod(d).end.getMonth()];
}

/**
 * How far `now` is through the budget month containing `view`.
 * Today counts as a passed day. A past month is fully passed, a future one not started.
 * Returns { passed, total, left } in whole days (left excludes today).
 */
export function dayProgress(view, now) {
  const { start, end } = budgetPeriod(view);
  // Math.round absorbs the 1-hour daylight-saving shift in countries that have it
  const days = (a, b) => Math.round((b - a) / 86400000);
  const total = days(start, end) + 1;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const passed = Math.max(0, Math.min(total, days(start, today) + 1));
  return { passed, total, left: total - passed };
}

/** Monday 00:00 of the week containing d. */
export function weekStart(d) {
  const back = (d.getDay() + 6) % 7; // Mon=0 … Sun=6
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
}

/** ISO-8601 week number (weeks start Monday; week 1 holds the first Thursday). */
export function isoWeek(d) {
  const thu = weekStart(d);
  thu.setDate(thu.getDate() + 3);
  const year = thu.getFullYear();
  const days = Math.round((thu - new Date(year, 0, 1)) / 86400000);
  return { year, week: Math.floor(days / 7) + 1 };
}

/** "14.12.26" */
export function fmtHeaderDate(d) {
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${String(d.getFullYear()).slice(-2)}`;
}

/** "¥12,300" */
export function fmtYen(n) {
  return '¥' + Math.round(n).toLocaleString('en-US');
}

// ---------- limits and totals ----------

/** The limit in force for the budget month containing d (latest `from` ≤ period start), or null. */
export function limitFor(limits, d) {
  const startKey = dayKey(budgetPeriod(d).start);
  let best = null;
  for (const l of limits) {
    if (l.from <= startKey && (!best || l.from > best.from)) best = l;
  }
  return best ? best.amount : null;
}

/** New limits array: `amount` applies from the budget month containing d onward. */
export function setLimit(limits, d, amount) {
  const from = dayKey(budgetPeriod(d).start);
  return [...limits.filter((l) => l.from !== from), { from, amount }].sort((a, b) => a.from.localeCompare(b.from));
}

/** Sum of amounts whose ts lies in the budget month containing d. */
export function periodTotal(entries, d) {
  const { start, end } = budgetPeriod(d);
  const endExcl = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1);
  return entries.reduce((s, e) => {
    const t = new Date(e.ts);
    return t >= start && t < endExcl ? s + e.amount : s;
  }, 0);
}

// ---------- week grouping ----------

/**
 * Weeks (Mon–Sun) from weekStart(from) to weekStart(to), empty weeks included.
 * Week = {key, label: "Dec, W50", total, days[7]}; Day = {key, label: "Dec 7", dow: "Mon", total, entries}.
 */
export function groupByWeek(entries, from, to) {
  const byDay = new Map();
  for (const e of entries) {
    const k = dayKey(new Date(e.ts));
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(e);
  }
  const weeks = [];
  const last = weekStart(to).getTime();
  for (let ws = weekStart(from); ws.getTime() <= last; ws = new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + 7)) {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + i);
      const key = dayKey(d);
      const es = (byDay.get(key) || []).slice().sort((a, b) => new Date(a.ts) - new Date(b.ts));
      days.push({ key, date: d, label: `${MONTHS[d.getMonth()]} ${d.getDate()}`, dow: DOW[i], total: es.reduce((s, e) => s + e.amount, 0), entries: es });
    }
    weeks.push({
      key: dayKey(ws),
      label: `${MONTHS[ws.getMonth()]}, W${isoWeek(ws).week}`,
      total: days.reduce((s, d) => s + d.total, 0),
      days,
    });
  }
  return weeks;
}

// ---------- input parsing, CSV, suggestions ----------

/** A new unique id. */
export function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** "１，２００円" / "¥1,200" / "1200" → 1200. Anything else (incl. 0, negatives, decimals) → null. */
export function parseAmount(s) {
  const t = String(s ?? '')
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[¥￥,，円\s]/g, '');
  if (!/^\d+$/.test(t)) return null;
  const n = parseInt(t, 10);
  return n > 0 ? n : null;
}

const csvCell = (v) => {
  const s = String(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

/** CSV (UTF-8 BOM, header date,time,what,amount), oldest first. */
export function toCSV(entries) {
  const rows = entries
    .slice()
    .sort((a, b) => new Date(a.ts) - new Date(b.ts))
    .map((e) => {
      const d = new Date(e.ts);
      return [dayKey(d), `${pad(d.getHours())}:${pad(d.getMinutes())}`, e.what, e.amount].map(csvCell).join(',');
    });
  return '﻿' + ['date,time,what,amount', ...rows].join('\r\n') + '\r\n';
}

/** Split CSV text into rows of cells (RFC 4180 quoting). */
function parseCSVRows(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** CSV text → {entries (new ids), skipped (bad rows)}. */
export function fromCSV(text) {
  const rows = parseCSVRows(String(text).replace(/^﻿/, ''));
  const entries = [];
  let skipped = 0;
  rows.forEach((r, i) => {
    if (i === 0 && r[0] === 'date') return; // header
    if (r.length === 1 && r[0] === '') return; // blank line
    const [date, time, what, amt] = r;
    const amount = parseAmount(amt);
    const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
    const tm = /^(\d{1,2}):(\d{2})$/.exec(time || '');
    if (!dm || !tm || amount === null || !what) { skipped++; return; }
    const ts = new Date(+dm[1], +dm[2] - 1, +dm[3], +tm[1], +tm[2]).toISOString();
    entries.push({ id: makeId(), ts, what, amount });
  });
  return { entries, skipped };
}

/** Distinct `what` values starting with prefix (case-insensitive), most frequent first. */
export function suggestions(entries, prefix, n = 5) {
  const p = String(prefix || '').toLowerCase();
  const count = new Map();
  for (const e of entries) {
    if (e.what && e.what.toLowerCase().startsWith(p)) count.set(e.what, (count.get(e.what) || 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([w]) => w);
}

/**
 * Append incoming entries that are not already present (same day, hour:minute, what, amount).
 * Matching counts copies: two identical same-minute entries in a backup both come back,
 * and importing the same file twice adds nothing the second time.
 */
export function mergeEntries(current, incoming) {
  const sig = (e) => {
    const d = new Date(e.ts);
    return `${dayKey(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}|${e.what}|${e.amount}`;
  };
  const have = new Map();
  for (const e of current) have.set(sig(e), (have.get(sig(e)) || 0) + 1);
  const fresh = [];
  for (const e of incoming) {
    const s = sig(e);
    if (have.get(s) > 0) have.set(s, have.get(s) - 1);
    else fresh.push(e);
  }
  return { merged: [...current, ...fresh], added: fresh.length };
}
