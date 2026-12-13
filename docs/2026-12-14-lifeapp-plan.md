# LifeApp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An installable, offline Android home-screen web app that logs payments (what + ¥) and shows week columns of day bars against an editable monthly limit.

**Architecture:** A static site with no build step. `logic.js` holds the pure date / budget / grouping / CSV functions (an ES module, tested with
`node --test`). `store.js` wraps localStorage. `app.js` renders the DOM. `sw.js` caches the files for offline use. It is hosted on GitHub Pages.

**Tech Stack:** HTML, CSS, vanilla JS (ES modules), Node 24 `node:test` for tests, GitHub Pages.

**Spec:** `G:\My Drive\kuraha_with_claude\Projects\002_KURAHA CODE\003_LifeApp_MobileApp\docs\2026-12-14-lifeapp-design.md`

## Global Constraints
- Repo: `C:\Users\mahiro\git\LifeApp`, public GitHub `MahiroGoto/LifeApp`, Pages from `main` root. No `.git` in Drive.
- Budget month = 28th → 27th. Week = Mon–Sun, ISO week numbers. Column label `Dec, W50`; day label `Dec 7`, weekday `Mon`.
- Header date format `dd.MM.yy` (e.g. `14.12.26`). Money: integer yen, shown `¥12,300`.
- Entry `{id: string, ts: ISO string (local time), what: string, amount: int > 0}`. Limits `[{from: "YYYY-MM-28", amount: int}]`.
- A limit edit applies from the current budget month on; earlier months keep theirs.
- No data leaves the phone except by the user's Export.
- git user.name / email are set in the repo only: MahiroGoto <MahiroGoto@users.noreply.github.com>.

## Review Focus
1. **Full-width or formatted amounts** (`１２００`, `1,200`, `¥1200`) from a Japanese keyboard are accepted as 1200. Empty, 0, negative or text is rejected. (Task 3)
2. **"What" with commas, quotes, newlines or Japanese text** round-trips through CSV export → import unchanged. (Task 3)
3. **Budget month across the year end** (28 Dec 2026 → 27 Jan 2027), and on the 27th vs the 28th. (Task 1)
4. **ISO week at the year boundary:** 28 Dec 2026 = W53 and 4 Jan 2027 = W1, with the label using the Monday's month. (Task 1)
5. **No limit set yet / empty or corrupt storage:** the header shows `¥0 / set limit` and nothing crashes. (Tasks 2, 4)

---

### Task 1: Repo + date maths

**Files:** Create `logic.js`, `test/logic.dates.test.js`, `package.json` (`{"type":"module","scripts":{"test":"node --test"}}`), `.gitignore`.

**Interfaces — Produces** (all take/return local `Date`s):
- `dayKey(d: Date) -> "YYYY-MM-DD"`, `parseDayKey(k) -> Date` (local midnight)
- `budgetPeriod(d: Date) -> {start: Date, end: Date}` (start = 28th 00:00, end = 27th, inclusive)
- `weekStart(d: Date) -> Date` (Monday 00:00)
- `isoWeek(d: Date) -> {year: number, week: number}`
- `fmtHeaderDate(d) -> "14.12.26"`, `fmtYen(n) -> "¥12,300"`

- [ ] Step 1: Run `git init` in `C:\Users\mahiro\git\LifeApp` and set the local user.
- [ ] Step 2: Write failing tests:
  - `budgetPeriod(14 Dec 2026)` = 28 Nov → 27 Dec
  - `budgetPeriod(27 Dec)` is the same
  - `budgetPeriod(28 Dec 2026)` = 28 Dec → 27 Jan 2027
  - `budgetPeriod(5 Jan 2027)` = 28 Dec 2026 → 27 Jan
  - `isoWeek(7 Dec 2026)` = {2026, 50}
  - `isoWeek(28 Dec 2026)` = {2026, 53}
  - `isoWeek(4 Jan 2027)` = {2027, 1}
  - `weekStart(13 Dec 2026)` = 7 Dec
  - `fmtHeaderDate(14 Dec 2026)` = `"14.12.26"`
  - `fmtYen(12300)` = `"¥12,300"`
- [ ] Step 3: Run `npm test`. Expect FAIL (no exports).
- [ ] Step 4: Implement them in `logic.js`.
- [ ] Step 5: Run `npm test`. Expect PASS.
- [ ] Step 6: Commit with the message "date maths".

### Task 2: Limits, totals, week grouping

**Files:** Modify `logic.js`; create `test/logic.group.test.js`.

**Interfaces — Produces:**
- `limitFor(limits, d) -> number|null`: the limit with the latest `from` ≤ the period start of `d`.
- `setLimit(limits, d, amount) -> limits`: a new array. It sets `{from: dayKey(periodStart), amount}` and replaces any entry with the same `from`.
- `periodTotal(entries, d) -> number`: the sum of amounts whose ts falls in `budgetPeriod(d)`.
- `groupByWeek(entries, from: Date, to: Date) -> Week[]`:
  - `Week = {key, label: "Dec, W50", total, days: Day[7]}`
  - `Day = {key, label: "Dec 7", dow: "Mon", total, entries (sorted by ts)}`
  - It covers every week from `weekStart(from)` to `weekStart(to)`, empty weeks included.

- [ ] Step 1: Write failing tests:
  - `limitFor([], d)` = null
  - set 120000 in Dec, then 100000 in Jan: `limitFor(Dec)` = 120000, `limitFor(Feb)` = 100000
  - `setLimit` twice in the same period leaves 1 entry
  - `periodTotal` excludes an entry on 27 Nov and includes one on 28 Nov
  - `groupByWeek` for 7–20 Dec gives 2 weeks
  - the first week's label is `"Dec, W50"`
  - day totals add up to the week total
  - an empty week has total 0
- [ ] Step 2: Run `npm test`. Expect FAIL.
- [ ] Step 3: Implement.
- [ ] Step 4: Run `npm test`. Expect PASS.
- [ ] Step 5: Commit with the message "limits and grouping".

### Task 3: Input parsing, CSV, suggestions

**Files:** Modify `logic.js`; create `test/logic.io.test.js`.

**Interfaces — Produces:**
- `parseAmount(s: string) -> number|null`: it normalises full-width digits and removes `¥ ￥ , 円` and spaces. It returns an int > 0, otherwise null.
- `toCSV(entries) -> string`: header `date,time,what,amount`, RFC 4180 quoting, UTF-8 with a BOM so Excel reads the Japanese.
- `fromCSV(text) -> entries`: new ids; it skips bad rows and returns `{entries, skipped}`.
- `suggestions(entries, prefix, n = 5) -> string[]`: distinct `what` values that start with the prefix (case-insensitive), the most frequent first.

- [ ] Step 1: Write failing tests:
  - `parseAmount("１２００")` = 1200
  - `parseAmount("¥1,200")` = 1200
  - `parseAmount("0")`, `("-5")`, `("")` and `("abc")` = null
  - a round trip of `{what: 'ランチ, "大盛り"\n2人'}` keeps `what` and `amount` equal
  - `fromCSV` skips a row with a bad amount (skipped = 1)
  - `suggestions` ranks the more frequent value first
- [ ] Step 2: Run `npm test`. Expect FAIL.
- [ ] Step 3: Implement.
- [ ] Step 4: Run `npm test`. Expect PASS.
- [ ] Step 5: Commit with the message "parsing, csv, suggestions".

### Task 4: Storage

**Files:** Create `store.js`, `test/store.test.js`.

**Interfaces — Produces:** `createStore(storage = localStorage)` returns:
- `{entries(), add({ts, what, amount}) -> entry, update(id, patch), remove(id), limits(), saveLimits(limits), replaceAll(entries)}`
- The keys are `lifeapp.entries.v1` and `lifeapp.limits.v1`.
- If JSON is corrupt or missing, it returns `[]` and does not overwrite the data until the next write.

- [ ] Step 1: Write failing tests with a fake `{getItem, setItem}`:
  - add, then a fresh store reading the same storage sees the entry
  - update changes `what`
  - remove deletes it
  - corrupt JSON gives `entries()` = `[]`
- [ ] Step 2: Run `npm test`. Expect FAIL.
- [ ] Step 3: Implement.
- [ ] Step 4: Run `npm test`. Expect PASS.
- [ ] Step 5: Commit with the message "storage".

### Task 5: UI

**Files:** Create `index.html`, `style.css`, `app.js`.

**Interfaces — Consumes:** everything above.

**Screen (top to bottom):**
- **Header:** `14.12.26 ‖ ¥84,300 / ¥120,000` plus a thin progress bar. The bar is navy, orange at ≥80% and red above 100%. When no limit is set it shows `set limit`.
- **Editing the limit:** tapping the limit opens a dialog with a number input prefilled with the current limit. Save calls `setLimit`.
- **Week columns:** they scroll sideways (scroll-snap) and cover the current budget month plus everything earlier that has entries. They open scrolled to the current week.
  - Each column has its week-total vertical bar above it, labelled with the total.
  - Each column has 7 day rows: the weekday on the left, then `Dec 7` and a horizontal bar. The bar width is the day total ÷ the largest day total in the view, and the amount sits next to it.
  - Days in the future are dimmed.
- **Day details:** tapping a day row toggles a panel under it listing `HH:mm  what  ¥amount`. Tapping an item opens the entry dialog for edit/delete.
- **Floating ＋ button:** it opens the entry dialog.
  - The fields are: What (text, with a `<datalist>` from `suggestions`), Amount (`inputmode="numeric"`) and Date (default today).
  - Save is disabled until `parseAmount` is valid and What is non-empty.
- **Menu (⋯):**
  - Export CSV: downloads `lifeapp_YYMMDD.csv`.
  - Import CSV: merges the entries, skipping exact duplicates (same ts + what + amount). It reports how many were added or skipped.

- [ ] Step 1: Build it.
- [ ] Step 2: Serve it with `npx http-server -p 8123` (or `python -m http.server`) and open it in the browser pane at mobile size (375×812). Check:
  - add 3 entries over 2 days
  - the bars and totals match
  - tapping a bar opens the list
  - editing and deleting an entry works
  - changing the limit updates the header
  - Export → Import of the file adds 0 (all duplicates)
  - a reload keeps the data
- [ ] Step 3: Commit with the message "ui".

### Task 6: Offline install, hosting, Drive copy

**Files:** Create `manifest.json`, `sw.js`, `icons/icon-192.png`, `icons/icon-512.png`, `README.md`.

- `manifest.json`: name "LifeApp", `display: standalone`, `start_url: "./"`, navy theme.
- `sw.js`: precaches every app file under a `lifeapp-v1` cache. It serves cache-first and falls back to the network.
- `app.js`: registers the service worker.

- [ ] Step 1: Build them. Confirm in the browser pane that the service worker activates and that a reload works offline.
- [ ] Step 2: Run `gh repo create MahiroGoto/LifeApp --public --source . --push`, then enable Pages (`gh api repos/MahiroGoto/LifeApp/pages -X POST -f "source[branch]=main" -f "source[path]=/"`). Open `https://mahirogoto.github.io/LifeApp/` and check that it loads.
- [ ] Step 3: Copy the site files into `003_LifeApp_MobileApp\site\`, then write the Drive `README.md` (URL, Android install steps, backup advice, how to update) and update the workspace `CLAUDE.md` layout and status.
- [ ] Step 4: Commit and push.
