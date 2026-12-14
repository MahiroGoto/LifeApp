# LifeApp

A small home-screen web app for logging daily spending: type **what** and **how much**. It shows a column for each week
and a bar for each day, measured against a monthly limit you can edit. The budget month runs from the 28th to the 27th.
Under the money bar at the top, a grey day bar shows how much of the month has passed, so the two can be compared.

- Open it at https://mahirogoto.github.io/LifeApp/
- Data stays on the phone (browser storage). Back it up with ⋯ → Export CSV.
- It works offline after the first visit.

## Install on Android
1. Open the link in Chrome.
2. Open the ⋮ menu and choose **Add to Home screen** (or **Install app**).

## Develop
- `npm test` runs the logic and storage tests (Node 18+, no dependencies).
- Serve the folder locally, e.g. `npx http-server -p 8123 -c-1`.
- `node tools/make-icons.mjs` redraws the icons.
- **After changing any app file, bump `VERSION` in `sw.js`** so installed phones fetch the new files.
  Phones download it in the background and show a "New version ready — tap to update" banner.

## Files
| file | role |
|---|---|
| `logic.js` | date maths, budget month, week grouping, amount parsing, CSV |
| `store.js` | localStorage wrapper |
| `app.js` | screens and events |
| `sw.js`, `manifest.json`, `icons/` | offline use and install |
| `docs/` | design and plan |
