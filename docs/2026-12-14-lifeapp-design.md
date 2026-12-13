# LifeApp — daily money log (design, 14 Dec 2026)

## Why
Mahiro wants to log each payment with only two inputs (what for, how much) and see at a glance how
the month's spending compares with a limit. A full accounting app is too much work. Phone: **Android**, only Mahiro uses it.

## Goals
- Log an entry in seconds: **What** + **¥ amount**; the date/time are added automatically (the date can be changed).
- Keep the full history on the phone, working offline.
- Header: `dd.MM.yy ‖ ¥spent / ¥limit` for the current budget month.
- **The monthly limit can be edited** (tap the limit → enter a new amount). It applies from the current budget month on; past months keep their own limit.
- Budget month = **28th → 27th** (it ends on the 27th).
- Week columns (Mon–Sun), scrolling sideways, opening on the current week. Above each column there is a small vertical bar
  for the week total. Inside a column there is one row per day, with a horizontal bar for the day total (one scale for the
  whole view).
- Tapping a day bar opens a small window under it listing that day's entries (time, what, ¥). Tapping an entry lets you edit or delete it.
- The "What" field suggests earlier entries.
- Export all entries as CSV (backup); import the CSV again.

## Non-goals
- No bank or card linking, no categories or charts beyond the bars, no accounts, no cloud sync, and no app store.

## Anti-goals
- Entry takes more than a few taps.
- Data leaves the phone without Mahiro doing it (export only).

## Approaches considered
1. **Home-screen web app (PWA)**: plain HTML/CSS/JS, installed from a link through "Add to Home Screen", offline through a service worker,
   data in the browser's storage on the phone. Nothing to install on the PC and no store. **Chosen.**
2. Native Android app (Kotlin / Flutter): it feels the most native, but it needs Android Studio, an APK install and signing. That is too heavy for this.
3. Google Sheet + form: easy to sync, but slow to enter and the custom bar view is hard to build.

## How it is built (Claude's calls)
- One static site with no build step: `index.html`, `style.css`, `app.js`, `logic.js` (pure date/budget/week maths), `manifest.json`,
  `sw.js` and icons.
- Storage: `localStorage` (JSON). Entry = `{id, ts (ISO), what, amount (int ¥)}`. Limits = a list of `{from: "YYYY-MM-28", amount}`.
- The week numbers use the ISO standard (Mon start). Note: Dec 7–13 2026 is ISO **W50**, not W51 as in the sketch.
- `logic.js` is tested with Node's built-in test runner (`node --test`).
- **Code:** a git repo at `C:\Users\mahiro\git\LifeApp` (there is no `.git` in Drive, per the workspace rules). This Drive folder holds the README, this doc
  and a copy of the built site.
- **Hosting:** GitHub Pages from a **public** repo `MahiroGoto/LifeApp`, which gives the HTTPS link that Android needs for install and offline use.
  Only the app's code is public. Spending data never leaves the phone.
- The look is calm and pen-on-paper like the sketch: a navy accent, a light background, Japanese yen formatting (`¥12,300`).

## Left to the builder
- The exact colours and spacing, the icon, and how a new entry is animated in.
