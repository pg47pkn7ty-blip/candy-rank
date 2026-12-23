// Run: node tests/stats.test.js   or open tests/index.html in a browser.

import { test, equal, report } from './harness.js';
import {
  addDays, averagePerStudyDay, completionBreakdown, dailySeries, daysBetween, exportStatus,
  formatMinutes, hoursBreakdown, isDateKey, minutesByDay, resolveRange, splitSession, streaks,
  cupsFor, daysLeft, gameRounds, nearestFinish, pearls, levelFor, points, jarCount, videoPlan, videosIn, mcqBySubject, mcqSummary, mockPercent, subjectStage, timerElapsed, timerSessions,
  subtopicProgress, toDateKey, topicProgress, totalMinutes, weekStart, weeklySeries,
} from '../js/stats.js';

const TODAY = '2026-12-22'; // a Tuesday
const S = (date, minutes, extra = {}) =>
  ({ date, minutes, startTime: null, subjectId: 'ps', bookId: null, topicId: null, ...extra });
const subjects = [{ id: 'ps', name: 'Pediatric Surgery' }, { id: 'gs', name: 'General Surgery' }];
const books = [{ id: 'b1', subjectId: 'gs', name: 'Book 1' }, { id: 'b2', subjectId: 'gs', name: 'Book 2' }];
const T = (id, status, extra = {}) =>
  ({ id, status, subjectId: 'gs', bookId: null, parentId: null, ...extra });

/* Dates */
test('date keys use the local day, not UTC', () => {
  equal(toDateKey(new Date(2026, 0, 5, 0, 1)), '2026-01-05');
  equal(toDateKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});
test('day arithmetic crosses months, years and leap days', () => {
  equal(addDays('2026-12-31', 1), '2027-01-01');
  equal(addDays('2028-02-28', 1), '2028-02-29');
  equal(addDays('2027-03-01', -1), '2027-02-28');
  equal(daysBetween('2026-12-30', '2027-01-02'), 3);
});
test('impossible dates are rejected', () => {
  equal([isDateKey('2026-02-30'), isDateKey('2026-13-01'), isDateKey(''), isDateKey(null)],
    [false, false, false, false]);
  equal(isDateKey('2028-02-29'), true);
});
test('weeks start on Monday', () => {
  equal(weekStart('2026-12-22'), '2026-12-21');
  equal(weekStart('2026-12-21'), '2026-12-21');
  equal(weekStart('2026-12-27'), '2026-12-21');
});

/* Zero sessions */
test('zero sessions: every figure is zero, nothing is NaN', () => {
  equal(totalMinutes([]), 0);
  equal(streaks([], TODAY), { current: 0, longest: 0 });
  equal(averagePerStudyDay([]), { studyDays: 0, minutes: 0 });
  equal(resolveRange('all', TODAY, []), { from: TODAY, to: TODAY });
  equal(dailySeries([], { from: TODAY, to: TODAY }), [{ date: TODAY, minutes: 0 }]);
  equal(hoursBreakdown([], subjects, []).map((r) => r.minutes), [0, 0]);
  equal(completionBreakdown([], subjects, []).map((r) => r.percent), [0, 0]);
});

/* Midnight */
test('a session crossing midnight is split between both days', () => {
  equal(splitSession(S('2026-12-21', 90, { startTime: '23:30' })),
    [{ date: '2026-12-21', minutes: 30 }, { date: '2026-12-22', minutes: 60 }]);
});
test('a session ending exactly at midnight stays on one day', () => {
  equal(splitSession(S('2026-12-21', 30, { startTime: '23:30' })), [{ date: '2026-12-21', minutes: 30 }]);
});
test('a session crossing the new year is split', () => {
  equal(splitSession(S('2026-12-31', 60, { startTime: '23:15' })),
    [{ date: '2026-12-31', minutes: 45 }, { date: '2027-01-01', minutes: 15 }]);
});
test('24 hours from midday covers two days', () => {
  equal(splitSession(S('2026-12-20', 1440, { startTime: '12:00' })).map((p) => p.minutes), [720, 720]);
});
test('without a start time, all minutes belong to the given date', () => {
  equal(splitSession(S('2026-12-21', 600)), [{ date: '2026-12-21', minutes: 600 }]);
});
test('a range edge counts only the minutes inside it', () => {
  const list = [S('2026-12-15', 90, { startTime: '23:30' })];
  equal(totalMinutes(list, resolveRange('7', TODAY)), 60);
});
test('both days of a midnight session count for the streak', () => {
  equal(streaks([S('2026-12-21', 90, { startTime: '23:30' })], TODAY), { current: 2, longest: 2 });
});
test('invalid sessions are ignored', () => {
  equal(totalMinutes([S(TODAY, 0), S(TODAY, -5), S(TODAY, NaN), S('bad', 60), S(TODAY, 10)]), 10);
});

/* Ranges */
test('7 and 30 day ranges include today', () => {
  equal(resolveRange('7', TODAY), { from: '2026-12-16', to: TODAY });
  equal(resolveRange('30', TODAY), { from: '2026-11-23', to: TODAY });
  equal(dailySeries([], resolveRange('30', TODAY)).length, 30);
});
test('range edges are inclusive', () => {
  const list = [S('2026-12-15', 1), S('2026-12-16', 2), S(TODAY, 4)];
  equal(totalMinutes(list, resolveRange('7', TODAY)), 6);
  equal(totalMinutes(list, resolveRange('custom', TODAY, list, { from: '2026-12-15', to: '2026-12-15' })), 1);
  equal(totalMinutes(list, resolveRange('all', TODAY, list)), 7);
});

/* Breakdown and deleted items */
test('hours are grouped by subject and by book', () => {
  const list = [
    S(TODAY, 30), S(TODAY, 60, { subjectId: 'gs', bookId: 'b1' }),
    S(TODAY, 15, { subjectId: 'gs', bookId: 'b1' }), S(TODAY, 5, { subjectId: 'gs' }),
  ];
  const rows = hoursBreakdown(list, subjects, books);
  equal(rows.map((r) => r.minutes), [30, 80]);
  equal(rows[1].books.map((b) => [b.book?.id ?? null, b.minutes]), [['b1', 75], ['b2', 0], [null, 5]]);
});
test('hours survive a deleted topic, book or subject', () => {
  const list = [
    S(TODAY, 10, { topicId: 'deleted-topic' }),
    S(TODAY, 20, { subjectId: 'gs', bookId: 'deleted-book' }),
    S(TODAY, 40, { subjectId: 'deleted-subject' }),
  ];
  const rows = hoursBreakdown(list, subjects, books);
  equal(rows.map((r) => [r.subject?.id ?? null, r.minutes]), [['ps', 10], ['gs', 20], [null, 40]]);
  equal(rows[1].books.find((b) => b.book === null).minutes, 20);
  equal(rows.reduce((sum, r) => sum + r.minutes, 0), totalMinutes(list), 'parts equal the total');
});
test('deleting a topic changes completion, not hours', () => {
  const before = [T('a', 'completed'), T('b', 'not_started')];
  equal(topicProgress(before).percent, 50);
  equal(topicProgress(before.filter((t) => t.id !== 'b')), { completed: 1, total: 1, percent: 100 });
  equal(topicProgress([]), { completed: 0, total: 0, percent: 0 });
});

/* Topics */
test('completion counts topics; subtopics have their own count', () => {
  const list = [
    T('a', 'in_progress', { bookId: 'b1' }), T('a1', 'completed', { bookId: 'b1', parentId: 'a' }),
    T('a2', 'not_started', { bookId: 'b1', parentId: 'a' }), T('c', 'completed', { bookId: 'b1' }),
    T('d', 'completed'),
  ];
  equal(subtopicProgress(list, 'a'), { completed: 1, total: 2, percent: 50 });
  const gs = completionBreakdown(list, subjects, books)[1];
  equal([gs.completed, gs.total, gs.percent], [2, 3, 67]);
  equal(gs.books.map((b) => [b.book?.id ?? null, b.completed, b.total]), [['b1', 1, 2], ['b2', 0, 0], [null, 1, 1]]);
});

/* Series */
test('daily series fills empty days with zero', () => {
  const series = dailySeries([S('2026-12-20', 60), S(TODAY, 30)], { from: '2026-12-20', to: TODAY });
  equal(series.map((d) => d.minutes), [60, 0, 30]);
});
test('weekly series groups by Monday and includes empty weeks', () => {
  const list = [S('2026-12-06', 10), S('2026-12-07', 20), S(TODAY, 30)];
  equal(weeklySeries(list, { from: '2026-12-06', to: TODAY }), [
    { date: '2026-11-30', minutes: 10 }, { date: '2026-12-07', minutes: 20 },
    { date: '2026-12-14', minutes: 0 }, { date: '2026-12-21', minutes: 30 },
  ]);
});
test('several sessions on one day add up', () => {
  equal([...minutesByDay([S(TODAY, 30), S(TODAY, 45)])], [[TODAY, 75]]);
});

/* Streaks */
test('one missing day breaks the streak', () => {
  const list = ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-21', TODAY].map((d) => S(d, 30));
  equal(streaks(list, TODAY), { current: 2, longest: 3 });
});
test('today without a session keeps the streak that ended yesterday', () => {
  equal(streaks([S('2026-12-20', 30), S('2026-12-21', 30)], TODAY), { current: 2, longest: 2 });
});
test('yesterday also missing: the streak is zero', () => {
  equal(streaks([S('2026-12-19', 30), S('2026-12-20', 30)], TODAY), { current: 0, longest: 2 });
});
test('two sessions on one day count once', () => {
  equal(streaks([S(TODAY, 30), S(TODAY, 30)], TODAY), { current: 1, longest: 1 });
});
test('streak order does not depend on entry order', () => {
  equal(streaks([S(TODAY, 1), S('2026-12-20', 1), S('2026-12-21', 1)], TODAY), { current: 3, longest: 3 });
});

/* Average */
test('average uses study days only', () => {
  equal(averagePerStudyDay([S('2026-12-01', 60), S('2026-12-01', 60), S(TODAY, 30)]),
    { studyDays: 2, minutes: 75 });
});

/* Backup reminder */
test('export reminder starts at 30 days', () => {
  const now = Date.parse('2026-12-31T00:00:00Z');
  equal(exportStatus('2026-12-02T00:00:00Z', null, now, true), { days: 29, overdue: false });
  equal(exportStatus('2026-12-01T00:00:00Z', null, now, true), { days: 30, overdue: true });
  equal(exportStatus(null, '2026-11-01T00:00:00Z', now, true).overdue, true, 'never exported');
  equal(exportStatus(null, '2026-11-01T00:00:00Z', now, false).overdue, false, 'no data');
});

/* Timer with pauses */
const at = (d, h, m) => new Date(2026, 11, d, h, m).getTime();
test('paused time is not counted', () => {
  const timer = { startedAt: at(22, 10, 0), segments: [{ from: at(22, 10, 0), to: at(22, 10, 20) }], runningFrom: at(22, 11, 0) };
  equal(timerElapsed(timer, at(22, 11, 10)) / 60000, 30);
  equal(timerSessions(timer, at(22, 11, 10)), [{ date: '2026-12-22', startTime: '10:00', minutes: 30 }]);
  equal(timerElapsed({ ...timer, runningFrom: null }, at(23, 11, 0)) / 60000, 20, 'stays still while paused');
});
test('a pause across midnight gives each day its own time', () => {
  const timer = { startedAt: at(21, 23, 30), segments: [{ from: at(21, 23, 30), to: at(21, 23, 45) }], runningFrom: at(22, 0, 30) };
  equal(timerSessions(timer, at(22, 1, 0)), [
    { date: '2026-12-21', startTime: '23:30', minutes: 15 }, { date: '2026-12-22', startTime: '00:30', minutes: 30 }]);
});
test('no pause: one session, one minute at least', () => {
  const timer = { startedAt: at(21, 23, 30), segments: [], runningFrom: at(21, 23, 30) };
  equal(timerSessions(timer, at(22, 0, 30)), [{ date: '2026-12-21', startTime: '23:30', minutes: 60 }]);
  equal(timerSessions(timer, at(21, 23, 30))[0].minutes, 1);
  equal(timerSessions({ ...timer, segments: [{ from: at(21, 23, 30), to: at(21, 23, 30) + 9000 }], runningFrom: null }, at(22, 5, 0))[0].minutes, 1);
});

/* Exam, jar, MCQs, mocks */
test('days left', () => {
  equal([daysLeft('2027-05-22', TODAY), daysLeft(TODAY, TODAY), daysLeft('2026-12-20', TODAY), daysLeft(null, TODAY)], [151, 0, -2, null]);
});
test('the jar only fills, and a full jar starts a new one', () => {
  equal([0, 1, 29, 30, 31, 60].map((n) => { const j = jarCount(n, 30); return [j.full, j.inJar]; }), [[0, 0], [0, 1], [0, 29], [1, 30], [1, 1], [2, 30]]);
});
test('MCQ-only days count for the streak, once', () => {
  equal(streaks([S('2026-12-20', 30), S(TODAY, 30)], TODAY, ['2026-12-21', TODAY]), { current: 3, longest: 3 });
});
test('MCQ accuracy and net score with one-third negative marking', () => {
  equal(mcqSummary([]), { attempted: 0, correct: 0, accuracy: 0, net: 0 });
  equal(mcqSummary([{ date: TODAY, attempted: 50, correct: 35 }]), { attempted: 50, correct: 35, accuracy: 70, net: 30 });
  equal(mcqSummary([{ date: '2026-01-01', attempted: 50, correct: 35 }], resolveRange('7', TODAY)).attempted, 0);
});
test('MCQs by subject: weakest first, deleted subject counted as mixed', () => {
  const rows = mcqBySubject([{ date: TODAY, subjectId: 'ps', attempted: 10, correct: 9 }, { date: TODAY, subjectId: 'gs', attempted: 10, correct: 4 },
    { date: TODAY, subjectId: 'gone', attempted: 10, correct: 6 }], subjects);
  equal(rows.map((r) => [r.subject?.id ?? null, r.accuracy]), [['gs', 40], [null, 60], ['ps', 90]]);
});
test('video plan: pace, unknown totals, nothing left', () => {
  const plan = videoPlan([{ total: 20, done: 5 }, { total: 11, done: 0 }, { total: null, done: 3 }], 10);
  equal([plan.known, plan.total, plan.left, plan.done, plan.watched, plan.percent, plan.perDay], [2, 31, 26, 5, 8, 16, 3]);
  equal(videoPlan([], 10), { known: 0, total: 0, left: 0, done: 0, watched: 0, percent: 0, perDay: null });
  equal([videoPlan([{ total: 5, done: 5 }], 10).perDay, videoPlan([{ total: 5, done: 1 }], 0).perDay, videoPlan([{ total: 5, done: 1 }], null).perDay], [null, null, null]);
  equal(videosIn([{ date: TODAY, count: 3 }, { date: '2026-12-01', count: 9 }], resolveRange('7', TODAY)), 3);
});
test('points and levels follow the entered numbers', () => {
  const none = { videos: 0, minutes: 0, crowns: 0, revisions: 0, mcqs: 0 };
  equal(points(none), 0);
  equal(points({ videos: 12, minutes: 60, crowns: 1, revisions: 2, mcqs: 52 }), 120 + 10 + 100 + 100 + 10);
  equal([0, 99, 100, 299, 300, 600].map((n) => levelFor(n).level), [1, 1, 2, 2, 3, 4]);
  equal(levelFor(150), { level: 2, from: 100, next: 300, percent: 25, left: 150 });
});
test('game rounds are earned by study and limited per day', () => {
  const r = (o) => gameRounds({ videos: 0, minutes: 0, game: null, today: TODAY, ...o });
  equal(r({}), { earned: 1, ready: 1, playedToday: 0 });
  equal(r({ videos: 4, minutes: 50 }).ready, 3, 'daily limit');
  equal(r({ videos: 4, game: { played: 2, playedToday: 2, day: TODAY } }), { earned: 3, ready: 1, playedToday: 2 });
  equal(r({ videos: 4, game: { played: 3, playedToday: 3, day: '2026-12-01' } }).ready, 2, 'a new day');
  equal(r({ game: { played: 9, playedToday: 0, day: '' } }).ready, 0);
});
test('pearls and the nearest jewel', () => {
  equal([pearls(74, 271), pearls(0, 0)], [{ filled: 14, total: 55 }, { filled: 0, total: 0 }]);
  const rows = [{ subject: { id: 'a', videosTotal: 9 }, done: 7 }, { subject: { id: 'b', videosTotal: 5 }, done: 5 }, { subject: { id: 'c', videosTotal: null }, done: 1 }];
  equal([nearestFinish(rows).subject.id, nearestFinish(rows).left, nearestFinish([])], ['a', 2, null]);
});
test('a cup for every 25 minutes', () => { equal([0, 24, 25, 49.9, 125].map(cupsFor), [0, 0, 1, 1, 5]); });
test('stages and mock percentages', () => {
  equal([{ firstRead: null, revisions: [] }, { firstRead: TODAY, revisions: [] }, { firstRead: TODAY, revisions: [TODAY, TODAY] }].map(subjectStage), [0, 1, 3]);
  equal([mockPercent({ score: 101.33, maxScore: 200 }), mockPercent({ score: -5, maxScore: 200 })], [50.7, -2.5]);
});

test('durations are readable', () => {
  equal([0, 45, 60, 135, 59.6].map(formatMinutes), ['0 min', '45 min', '1 h', '2 h 15 min', '1 h']);
});

report('stats.js');
