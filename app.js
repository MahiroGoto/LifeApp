// LifeApp — screen code. Pure maths lives in logic.js, storage in store.js.
import {
  dayKey, parseDayKey, budgetPeriod, dayProgress, shiftPeriod, periodName, weekStart, fmtHeaderDate, fmtYen, MONTHS,
  limitFor, setLimit, periodTotal, groupByWeek, parseAmount, toCSV, fromCSV, suggestions, mergeEntries,
} from './logic.js';
import { createStore } from './store.js';

const store = createStore();
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDay = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
const pad = (n) => String(n).padStart(2, '0');

let openDay = null;      // dayKey whose popup is open
let editingId = null;    // entry being edited (null = new)
let renderedToday = null;
let viewDate = null;     // null = the current budget month; otherwise a date inside the month on screen

// ---------------- month switching ----------------

function goMonth(n) {
  viewDate = shiftPeriod(viewDate || new Date(), n);
  if (dayKey(budgetPeriod(viewDate).start) === dayKey(budgetPeriod(new Date()).start)) viewDate = null;
  openDay = null;
  slideHeader(n);
  render({ scrollToToday: true });
}

/** Short slide of the header in the direction of travel (dir > 0 = forward in time). */
function slideHeader(dir) {
  const top = $('top');
  top.classList.remove('slide-l', 'slide-r');
  void top.offsetWidth; // restart the animation
  top.classList.add(dir > 0 ? 'slide-l' : 'slide-r');
}

// ---------------- render ----------------

function render({ scrollToToday = false } = {}) {
  const now = new Date();
  renderedToday = dayKey(now);
  const entries = store.entries();
  const limits = store.limits();
  const view = viewDate || now;               // a date inside the budget month on screen
  const isCurrent = !viewDate || dayKey(budgetPeriod(view).start) === dayKey(budgetPeriod(now).start);
  const { start, end } = budgetPeriod(view);
  const startKey = dayKey(start), endKey = dayKey(end);

  // header
  const spent = periodTotal(entries, view);
  const limit = limitFor(limits, view);
  $('monthName').textContent = periodName(view);
  $('today').textContent = fmtHeaderDate(now);
  $('top').classList.toggle('away', !isCurrent);
  $('spent').textContent = fmtYen(spent);
  $('limitBtn').textContent = limit === null ? 'set limit' : fmtYen(limit);
  const ratio = limit ? spent / limit : 0;
  const fill = $('meterFill');
  fill.style.width = Math.min(100, ratio * 100) + '%';
  fill.className = ratio > 1 ? 'over' : ratio >= 0.8 ? 'warn' : '';
  const left = limit === null ? '' : limit - spent >= 0 ? ` · ${fmtYen(limit - spent)} left` : ` · ${fmtYen(spent - limit)} over`;
  // day bar: how far through the month we are (today counts as passed)
  const prog = dayProgress(view, now);
  $('dayFill').style.width = (prog.passed / prog.total) * 100 + '%';
  const daysLeft = !isCurrent ? '' : prog.left === 0 ? ' · last day' : ` · ${prog.left} day${prog.left === 1 ? '' : 's'} left`;
  $('period').textContent = `${fmtDay(start)} – ${fmtDay(end)}${daysLeft}${left}`;

  // weeks of the budget month on screen; days outside it are dimmed and not counted
  const inside = (d) => d.key >= startKey && d.key <= endKey;
  const weeks = groupByWeek(entries, start, end).map((w) => ({ ...w, total: w.days.filter(inside).reduce((s, d) => s + d.total, 0) }));
  const maxDay = Math.max(1, ...weeks.flatMap((w) => w.days.filter(inside).map((d) => d.total)));
  const maxWeek = Math.max(1, ...weeks.map((w) => w.total));
  const thisWeek = dayKey(weekStart(now));

  const box = $('weeks');
  const keepScroll = box.scrollLeft;
  box.innerHTML = weeks.map((w) => `
    <section class="week${w.key === thisWeek ? ' current' : ''}" data-week="${w.key}">
      <div class="whead">
        <div class="wtotal">${w.total ? fmtYen(w.total) : ''}</div>
        <div class="wbar" style="height:${w.total ? Math.max(3, (w.total / maxWeek) * 58) : 0}px"></div>
      </div>
      <div class="wlabel">${w.label}</div>
      ${w.days.map((d) => `
        <button class="day${inside(d) ? '' : ' outside'}${d.key > renderedToday ? ' future' : ''}${d.key === renderedToday ? ' today' : ''}${d.key === openDay ? ' open' : ''}" data-day="${d.key}">
          <span class="dline"><span class="dlabel">${d.label}</span><span class="dtotal">${d.total ? fmtYen(d.total) : ''}</span></span>
          <span class="dbar${d.total ? '' : ' zero'}" style="width:${Math.min(100, (d.total / maxDay) * 100)}%"></span>
        </button>`).join('')}
    </section>`).join('');

  if (scrollToToday) {
    const cur = isCurrent && box.querySelector('.week.current');
    box.scrollLeft = cur ? cur.offsetLeft - box.offsetLeft : 0;
  } else {
    box.scrollLeft = keepScroll;
  }

  // "What" suggestions
  $('whatList').innerHTML = suggestions(entries, '', 30).map((w) => `<option value="${esc(w)}">`).join('');

  if (openDay) showPop(openDay); else hidePop();
}

// ---------------- popup under a day bar ----------------

function showPop(key) {
  const row = document.querySelector(`.day[data-day="${key}"]`);
  if (!row) return hidePop();
  const entries = store.entries().filter((e) => dayKey(new Date(e.ts)) === key).sort((a, b) => new Date(a.ts) - new Date(b.ts));
  const total = entries.reduce((s, e) => s + e.amount, 0);
  const d = parseDayKey(key);
  const pop = $('pop');
  pop.innerHTML = `
    <div class="ph"><span>${d.getDate()} ${MONTHS[d.getMonth()]}</span><span>${fmtYen(total)}</span></div>
    ${entries.length ? entries.map((e) => {
      const t = new Date(e.ts);
      return `<button class="it" data-id="${e.id}"><span class="t">${pad(t.getHours())}:${pad(t.getMinutes())}</span><span class="w">${esc(e.what)}</span><span>${fmtYen(e.amount)}</span></button>`;
    }).join('') : '<div class="empty">No entries</div>'}
    <button class="addhere" data-add="${key}">＋ Add on this day</button>`;
  const r = row.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const w = Math.min(300, vw - 16);
  pop.style.width = w + 'px';
  pop.style.left = Math.max(8, Math.min(r.left, vw - w - 8)) + 'px';
  pop.hidden = false;
  // under the bar; flip above it if there is no room below
  const h = pop.offsetHeight;
  const below = r.bottom + 4;
  pop.style.top = (below + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 4) : below) + 'px';
}

function hidePop() {
  $('pop').hidden = true;
}

function toggleDay(key) {
  openDay = openDay === key ? null : key;
  document.querySelectorAll('.day.open').forEach((el) => el.classList.remove('open'));
  if (openDay) document.querySelector(`.day[data-day="${openDay}"]`)?.classList.add('open');
  openDay ? showPop(openDay) : hidePop();
}

// ---------------- entry dialog ----------------

function openEntry({ id = null, day = null } = {}) {
  editingId = id;
  const e = id ? store.entries().find((x) => x.id === id) : null;
  $('entryTitle').textContent = e ? 'Edit entry' : 'New entry';
  $('fWhat').value = e ? e.what : '';
  $('fAmount').value = e ? String(e.amount) : '';
  $('fDate').value = e ? dayKey(new Date(e.ts)) : day || dayKey(new Date());
  $('fDelete').hidden = !e;
  validateEntry();
  $('entryDlg').showModal();
  if (!e) $('fWhat').focus();
}

function validateEntry() {
  $('fSave').disabled = !($('fWhat').value.trim() && parseAmount($('fAmount').value) && $('fDate').value);
}

function saveEntry() {
  const what = $('fWhat').value.trim();
  const amount = parseAmount($('fAmount').value);
  const date = parseDayKey($('fDate').value);
  if (!what || !amount || isNaN(date)) return;
  const old = editingId ? store.entries().find((x) => x.id === editingId) : null;
  // keep the original time of day when editing; new entries use the time now
  const clock = old ? new Date(old.ts) : new Date();
  const ts = new Date(date.getFullYear(), date.getMonth(), date.getDate(), clock.getHours(), clock.getMinutes(), clock.getSeconds()).toISOString();
  if (old) store.update(old.id, { what, amount, ts });
  else store.add({ ts, what, amount });
  if (openDay) openDay = dayKey(date);
  render();
  toast(old ? 'Saved' : `Added ${fmtYen(amount)}`);
}

// ---------------- limit dialog ----------------

function openLimit() {
  const view = viewDate || new Date();
  const cur = limitFor(store.limits(), view);
  $('fLimit').value = cur === null ? '' : String(cur);
  $('limitHint').textContent = `${periodName(view)} month: applies from ${fmtDay(budgetPeriod(view).start)} onward. Earlier months keep their own limit.`;
  $('lSave').disabled = !parseAmount($('fLimit').value);
  $('limitDlg').showModal();
  $('fLimit').select();
}

// ---------------- export / import ----------------

function exportCSV() {
  const blob = new Blob([toCSV(store.entries())], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  const d = new Date();
  a.href = URL.createObjectURL(blob);
  a.download = `lifeapp_${String(d.getFullYear()).slice(-2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast(`Exported ${store.entries().length} entries`);
}

async function importCSV(file) {
  const { entries: incoming, skipped } = fromCSV(await file.text());
  const { merged, added } = mergeEntries(store.entries(), incoming);
  store.replaceAll(merged);
  render({ scrollToToday: true });
  toast(`Imported ${added} · ${incoming.length - added} already there${skipped ? ` · ${skipped} unreadable rows` : ''}`);
}

// ---------------- toast ----------------

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 2600);
}

// ---------------- wiring ----------------

$('weeks').addEventListener('click', (ev) => {
  const day = ev.target.closest('.day');
  if (day) toggleDay(day.dataset.day);
});
$('weeks').addEventListener('scroll', () => { if (openDay) toggleDay(openDay); }, { passive: true });
$('pop').addEventListener('click', (ev) => {
  const it = ev.target.closest('.it');
  if (it) return openEntry({ id: it.dataset.id });
  const add = ev.target.closest('[data-add]');
  if (add) openEntry({ day: add.dataset.add });
});
document.addEventListener('click', (ev) => {
  if (openDay && !ev.target.closest('.pop, .day, dialog')) toggleDay(openDay);
});

$('addBtn').addEventListener('click', () => openEntry());
['fWhat', 'fAmount', 'fDate'].forEach((id) => $(id).addEventListener('input', validateEntry));
$('entryForm').addEventListener('submit', saveEntry);
$('fCancel').addEventListener('click', () => $('entryDlg').close());
$('fDelete').addEventListener('click', () => {
  const e = store.entries().find((x) => x.id === editingId);
  if (e && confirm(`Delete "${e.what}" ${fmtYen(e.amount)}?`)) {
    store.remove(e.id);
    $('entryDlg').close();
    render();
    toast('Deleted');
  }
});

$('limitBtn').addEventListener('click', openLimit);
$('fLimit').addEventListener('input', () => ($('lSave').disabled = !parseAmount($('fLimit').value)));
$('limitForm').addEventListener('submit', () => {
  const amount = parseAmount($('fLimit').value);
  if (!amount) return;
  store.saveLimits(setLimit(store.limits(), viewDate || new Date(), amount));
  render();
  toast(`Limit set to ${fmtYen(amount)}`);
});
$('lCancel').addEventListener('click', () => $('limitDlg').close());

$('menuBtn').addEventListener('click', () => $('menuDlg').showModal());
$('exportBtn').addEventListener('click', exportCSV);
$('importBtn').addEventListener('click', () => $('importFile').click());
$('importFile').addEventListener('change', async (ev) => {
  const f = ev.target.files[0];
  ev.target.value = '';
  if (!f) return;
  $('menuDlg').close();
  try { await importCSV(f); } catch { toast('Could not read that file'); }
});

// the date may change while the app sits in the background
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && dayKey(new Date()) !== renderedToday) render({ scrollToToday: true });
});

// month switching: swipe the header, tap ‹ ›, or tap today's date to come back
$('prevMonth').addEventListener('click', () => goMonth(-1));
$('nextMonth').addEventListener('click', () => goMonth(1));
$('today').addEventListener('click', () => {
  if (!viewDate) return;
  const forward = viewDate < budgetPeriod(new Date()).start;
  viewDate = null;
  openDay = null;
  slideHeader(forward ? 1 : -1);
  render({ scrollToToday: true });
});
let swipe = null;
let swipedAt = 0;
$('top').addEventListener('pointerdown', (e) => { swipe = { x: e.clientX, y: e.clientY, t: Date.now() }; });
$('top').addEventListener('pointerup', (e) => {
  if (!swipe) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y, quick = Date.now() - swipe.t < 800;
  swipe = null;
  if (quick && Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
    swipedAt = Date.now();
    goMonth(dx < 0 ? 1 : -1); // swipe left → next month, swipe right → previous month
  }
});
$('top').addEventListener('pointercancel', () => { swipe = null; });
// a swipe that starts on the limit or ⋯ button must not also open its dialog
$('top').addEventListener('click', (e) => { if (Date.now() - swipedAt < 400) { e.stopPropagation(); e.preventDefault(); } }, true);
window.addEventListener('resize', () => openDay && showPop(openDay));

render({ scrollToToday: true });

// offline support (needs https or localhost) + "new version ready" banner
if ('serviceWorker' in navigator) {
  // a controller already present means this page runs an installed version;
  // when a newer service worker takes over, the new files are cached and ready
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) $('updateBar').hidden = false;
  });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    // also look for updates when the app comes back to the front (it may stay open for days)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  });
  $('updateBar').addEventListener('click', () => location.reload());
}

// ask Android not to clear this app's storage when space runs low (the phone holds the only copy)
navigator.storage?.persist?.().catch(() => {});
