# Candy Rank

A colourful, offline study tracker for INI-CET. No account, no server, no tracking. Plain HTML, CSS and JavaScript, with no build step. All records stay on the phone.

Candy Rank is an independent study tool. It is not connected to AIIMS or to any game.

## What it does

- **Today:** exam countdown, one affirmation and one study line a day, timer with pause, one-tap logging, and the study jar.
- **Path:** the 19 MBBS subjects as sleeping sweets. The first read wakes a sweet. Each revision (1, 2, 3) fills a heart. Books and topics are optional.
- **Practice:** MCQ log with accuracy per subject and net score, and mock test scores with a trend.
- **Stats:** hours by subject and book, daily and weekly charts, streaks, averages.
- **Data:** export, import and a 30-day backup reminder.

## Rules used

- **Net score:** 1 mark for correct, minus one third for wrong (AIIMS prospectus Part A, July 2026 session). Check the prospectus of your own session.
- **Subjects:** AIIMS publishes no subject list for INI-CET. The app uses the usual 19 MBBS subjects. You can add, rename or delete any.
- **Jar:** each day with study, MCQs or a mock adds one sweet. A missed day removes nothing. 30 sweets fill a jar.
- **Messages:** change at midnight and work offline. Edit them in `js/content.js`. Each line returns after about seven weeks, but the same pair does not repeat within a year. The last week before the exam has its own study lines.
- **Pause:** paused time is not counted. After a pause past midnight, each day gets its own session.

## Run and test on a computer

1. In this folder run `python3 -m http.server 8080` (Windows: `py -m http.server 8080`).
2. Open `http://localhost:8080`.
3. Tests: `npm test`, or open `http://localhost:8080/tests/`.

## Put it online with GitHub Pages

1. Create a public repository named `candy-rank`.
2. Upload everything in this folder, with `index.html` at the top level.
3. Settings > Pages > Deploy from a branch > `main` > `/ (root)` > Save.
4. Open `https://YOUR-USERNAME.github.io/candy-rank/`.

It can share a web address with Study Tracker. The database (`candy-rank-db`) and offline cache have their own names.

## Install

- **iPhone (Safari):** Share > Add to Home Screen. Leave **Open as Web App** on. Log only in the installed app, because Safari keeps separate data.
- **Android (Chrome):** menu > Install app.

Open it once online from the icon. After that it works offline.

## Change it later

Edit the files, raise `VERSION` in `sw.js`, and upload again. Format changes need a step in `DB_MIGRATIONS` and `BACKUP_MIGRATIONS` in `js/store.js`.

## Credits

Font: Baloo 2 by Ek Type, SIL Open Font License (`fonts/OFL.txt`). Drawings and messages were made for this app.
