# Candy Rank

A colourful, offline study tracker for INI-CET. No account, no server, no tracking. Plain HTML, CSS and JavaScript, with no build step. All records stay on the phone.

Candy Rank is an independent study tool. It is not connected to AIIMS or to any game.

## What it does

- **Today:** the coach card, a progress ring with today's target, the last 7 days, the three subjects nearest to the finish, the timer, mornings, cups and the study jar.
- **Subjects:** the 19 MBBS subjects as sleeping sweets, in no fixed order. The first video wakes a sweet, halfway earns a bow, all videos earn a crown. Each revision (1, 2, 3) fills a heart.
- **Wins:** the record (facts from the log), wins in your own words, and the jewellery box: each finished subject wins a piece of jewellery, and every 5 videos string a pearl.
- **Sweet Swap:** an original match-three game. One free round, then one per video or 25 study minutes, up to 3 a day.
- **Seasons:** winter colours and snow from December to February, New Year fireworks from 25 December to 7 January (`js/season.js`).
- **Stats:** hours, videos, charts, streaks, averages.
- **Practice:** for later. MCQ log with accuracy and net score, and mock test scores.
- **Data:** export, import and a 30-day backup reminder.

## The coach

All words and rules are in `js/coach.js`. It is firm about the plan and kind about the person: no insults, no debt for missed days.

| In the app | Idea | Source |
|---|---|---|
| "Start with 5 minutes" | Shrink the first step | Design choice, not tested here |
| "After my first chai, I open ..." | If-then plans | Toli 2016, doi:10.1111/bjc.12086 |
| Ring, target, last 7 days | Watching progress and writing it down | Harkin 2016, doi:10.1037/bul0000025 |
| Rate a new subject before and after | Checking a fear against what happened | Craske 2014, doi:10.1016/j.brat.2014.04.006 |
| Facts instead of "I am great" lines | Such lines can backfire | Wood 2009, doi:10.1111/j.1467-9280.2009.02370.x |
| No debt after a missed day | Self-compassion raised study time after a failure | Breines 2012, doi:10.1177/0146167212445599 |
| Earlier mornings with light, step by step | Shifting the body clock | Facer-Childs 2019, doi:10.1016/j.sleep.2019.05.001 |

These studies tested the ideas, not this app. It is a study aid, not treatment.

**Forecast:** videos per day over the last 14 full days (or since the first count), where a day one week older counts half. It needs 3 full days. The range holds about 8 in 10 outcomes under a normal approximation, if habits stay the same.

## Rules used

- **Videos:** starting numbers (74 of 271, seen in Marrow on 23 Dec 2026) are in `START_VIDEOS` in `js/content.js`. They fill only subjects without numbers. Everything is editable in the app. This app is not connected to Marrow.
- **Points:** video 10, 25 study minutes 5, crown 100, revision 50, five MCQs 1. Level 2 needs 100 points, level 3 needs 300, level 4 needs 600, and so on.
- **Exam date:** preset to 22 May 2027, a tentative date. Editable on Today.
- **Net score:** 1 mark for correct, minus one third for wrong (AIIMS prospectus Part A, July 2026 session). Check the prospectus of your own session.
- **Subjects:** AIIMS publishes no subject list for INI-CET. The app uses the usual 19 MBBS subjects. You can add, rename or delete any.
- **Jar:** each day with study, a video, MCQs or a mock adds one sweet. A missed day removes nothing. 30 sweets fill a jar.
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
