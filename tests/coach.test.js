import { equal, report, test } from './harness.js';
import * as c from '../js/coach.js';
import { addDays } from '../js/stats.js';
import { buildBackup, parseBackup } from '../js/store.js';

const DAY = '2027-01-15';
const videos = (counts) => counts.map((count, i) => ({ date: addDays(DAY, i - counts.length), count })).filter((v) => v.count);
const run = (counts, left = 60) => c.forecast({ videos: videos(counts), left, today: DAY, start: addDays(DAY, -counts.length) });

test('forecast: a steady habit gives an exact date and no range', () => {
  const f = run([2, 2, 2, 2, 2, 2, 2]);
  equal([f.state, f.rate, f.end, f.early, f.late], ['ready', 2, addDays(DAY, 30), addDays(DAY, 30), addDays(DAY, 30)]);
});
test('forecast: recent days count more, the range surrounds the date', () => {
  const up = run([0, 0, 0, 0, 0, 0, 0, 4, 4, 4, 4, 4, 4, 4]);
  const down = run([4, 4, 4, 4, 4, 4, 4, 0, 0, 0, 0, 0, 0, 0]);
  equal(up.rate > 2 && down.rate < 2, true);
  equal(up.early < up.end && up.end < up.late, true);
});
test('forecast: honest when there is too little to say', () => {
  equal([run([]).state, run([1, 2]).state, run([3, ...Array(20).fill(0)]).state, run([1, 1, 1], 0).state], ['empty', 'learning', 'still', 'done']);
});
test('forecast: about 8 in 10 simulated habits end inside the range', () => {
  let seed = 42;
  const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const draw = () => { const r = random(); return r < 0.25 ? 0 : r < 0.5 ? 1 : r < 0.75 ? 3 : 4; };
  let inside = 0;
  for (let i = 0; i < 2000; i += 1) {
    const f = run(Array.from({ length: 14 }, draw), 100);
    if (f.state !== 'ready') continue;
    let left = 100;
    let day = 0;
    while (left > 0) { left -= draw(); day += 1; }
    const end = addDays(DAY, day);
    if (end >= f.early && end <= f.late) inside += 1;
  }
  const share = inside / 2000;
  equal(share > 0.7 && share < 0.9, true, `share ${share}`);
});
test('plan: end date from the target, today included', () => {
  equal([c.planEnd(9, 3, 0, DAY), c.planEnd(9, 3, 3, DAY), c.planEnd(3, 3, 0, DAY), c.planEnd(0, 3, 0, DAY), c.planEnd(197, 3, 0, '2026-12-26')], [addDays(DAY, 2), addDays(DAY, 3), DAY, DAY, '2027-03-01']);
  equal([c.nextGoal(3.4, 3), c.nextGoal(1.2, 3), c.nextGoal(9, 6)], [4, 3, 6]);
  equal(c.weekPlan([{ subject: 'A', left: 10 }, { subject: 'B', left: 2 }, { subject: 'C', left: 0 }], 5), [{ subject: 'B', take: 2, finishes: true }, { subject: 'A', take: 3, finishes: false }]);
});
test('mornings: 15 minutes earlier after three on-time days, never past the aim', () => {
  let wake = { now: '08:00', aim: '07:40', since: null, log: {} };
  const go = (d, t) => { const r = c.logWake(wake, d, t); wake = r.wake; return [r.moved, wake.now]; };
  equal([go('2027-01-01', '08:10'), go('2027-01-02', '07:50'), go('2027-01-03', '08:15')], [[false, '08:00'], [false, '08:00'], [true, '07:45']]);
  equal([go('2027-01-04', '07:45'), go('2027-01-05', '07:45'), go('2027-01-06', '08:30'), go('2027-01-07', '07:40'), go('2027-01-08', '07:40'), go('2027-01-09', '07:40')].map((x) => x[1]), ['07:45', '07:45', '07:45', '07:45', '07:45', '07:40']);
  equal(c.lightsOut('06:30'), '23:00');
});
test('the right card at the right time', () => {
  const card = (o) => c.cardFor({ hour: 9, running: false, wake: null, wokeToday: false, done: 0, goal: 3, credited: false, planned: false, ...o });
  equal([card({}), card({ wake: {} }), card({ wake: {}, wokeToday: true }), card({ done: 3 }), card({ done: 3, credited: true }), card({ hour: 23 }), card({ hour: 23, planned: true }), card({ hour: 2 }), card({ running: true })],
    ['ask', 'wake', 'ask', 'credit', 'extra', 'plan', 'sleep', 'plan', '']);
});
test('words: no repeats, nothing unfilled, no insults', () => {
  const all = [...c.QUESTIONS, ...c.ANSWERS.flatMap((a) => a[2]), ...Object.values(c.PUSH).flat(), ...c.VIDEO_CHEERS, ...c.CREDIT_LINES, ...c.WIN_PROMPTS, ...c.SLEEP_LINES, ...c.LATE_LINES, ...c.EARLY_LINES];
  equal(new Set(all).size, all.length);
  equal(all.filter((x) => /\b(lazy|stupid|useless|loser|failure|pathetic|shame)\b/i.test(x)), []);
  for (const hour of [8, 14, 20]) for (const done of [0, 1, 3]) for (let seed = 0; seed < 6; seed += 1) equal(/[{}]|undefined/.test(c.pushLine({ hour, done, goal: 3, seed })), false);
});
test('settings: damaged data is dropped, good data survives a backup', () => {
  equal(c.cleanCare(null).goal, 3);
  const good = c.cleanCare({ goal: 4, wake: { now: '07:30', aim: '06:30', log: { [DAY]: '07:31', bad: 'x' } }, plan: { day: DAY, cue: c.CUES[1], subjectId: 's' }, wins: [{ date: DAY, text: ' ok ' }, { text: 'no date' }], brave: { s: { before: 4, after: 2, step: 3 }, t: { before: 9 } }, credited: DAY });
  equal([good.goal, Object.keys(good.wake.log), good.wins.length, good.wins[0].text, Object.keys(good.brave)], [4, [DAY], 1, 'ok', ['s']]);
  equal(c.braveCount(good.brave), { rated: 1, easier: 1 });
  const file = JSON.stringify(buildBackup({ subjects: [], books: [], topics: [], sessions: [], videos: [], mcqs: [], mocks: [], meta: { care: good } }));
  equal(parseBackup(file).care, good);
});

report('coach.js');
