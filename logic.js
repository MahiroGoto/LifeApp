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
