// stats.js: pure calculations. No DOM, no storage. Runs in the browser and in Node.
//
// Dates are local calendar days written as 'YYYY-MM-DD' ("date keys").
// A session is { date, startTime: 'HH:MM' | null, minutes, subjectId, bookId, topicId }.
// A session with a start time that runs past midnight is split between the days it covers.

const DAY_MS = 86400000;
const DAY_MINUTES = 1440;

/* ---------- Dates ---------- */

const pad = (n) => String(n).padStart(2, '0');

/** Local calendar day of a Date object. */
export function toDateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local clock time of a Date object, 'HH:MM'. */
export function toTimeKey(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** True for a real calendar date. '2026-02-30' is false. */
export function isDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function isTimeKey(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

// Day arithmetic uses UTC so daylight-saving changes never add or drop a day.
const dayNumber = (key) => Math.round(Date.parse(`${key}T00:00:00Z`) / DAY_MS);
const fromDayNumber = (n) => new Date(n * DAY_MS).toISOString().slice(0, 10);

export function addDays(key, count) {
  return fromDayNumber(dayNumber(key) + count);
}

/** Whole days from a to b. */
export function daysBetween(a, b) {
  return dayNumber(b) - dayNumber(a);
}

/** Monday of the week that contains the date. */
export function weekStart(key) {
  const weekday = new Date(`${key}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(key, -((weekday + 6) % 7));
}

/* ---------- Sessions to daily segments ---------- */

/** Split one session into [{ date, minutes }], one entry per calendar day. */
export function splitSession(session) {
  const total = Number(session.minutes);
  if (!isDateKey(session.date) || !Number.isFinite(total) || total <= 0) return [];
  if (!isTimeKey(session.startTime)) return [{ date: session.date, minutes: total }];

  const [hours, mins] = session.startTime.split(':').map(Number);
  const parts = [];
  let date = session.date;
  let room = DAY_MINUTES - (hours * 60 + mins);
  let left = total;
  while (left > 0) {
    const used = Math.min(left, room);
    parts.push({ date, minutes: used });
    left -= used;
    date = addDays(date, 1);
    room = DAY_MINUTES;
  }
  return parts;
}

const inRange = (date, range) =>
  !range || ((!range.from || date >= range.from) && (!range.to || date <= range.to));

/** Map of date key to minutes studied. Days with no study are absent. */
export function minutesByDay(sessions, range = null) {
  const days = new Map();
  for (const session of sessions) {
    for (const part of splitSession(session)) {
      if (inRange(part.date, range)) days.set(part.date, (days.get(part.date) || 0) + part.minutes);
    }
  }
  return days;
}

/** Minutes of one session that fall inside the range. */
export function sessionMinutes(session, range = null) {
  return splitSession(session).reduce((sum, p) => sum + (inRange(p.date, range) ? p.minutes : 0), 0);
}

/* ---------- Ranges ---------- */

/**
 * preset: '7' | '30' | 'all' | 'custom'. Ranges include both end days.
 * 'all' starts on the first study day and ends today.
 */
export function resolveRange(preset, today, sessions = [], custom = {}) {
  if (preset === '7') return { from: addDays(today, -6), to: today };
  if (preset === '30') return { from: addDays(today, -29), to: today };
  if (preset === 'custom') return { from: custom.from, to: custom.to };
  const days = [...minutesByDay(sessions).keys()].sort();
  if (!days.length) return { from: today, to: today };
  const last = days[days.length - 1];
  return { from: days[0], to: last > today ? last : today };
}

/* ---------- Totals ---------- */

export function totalMinutes(sessions, range = null) {
  return sessions.reduce((sum, s) => sum + sessionMinutes(s, range), 0);
}

function groupMinutes(sessions, range, keyOf) {
  const totals = new Map();
  for (const session of sessions) {
    const minutes = sessionMinutes(session, range);
    if (minutes > 0) {
      const key = keyOf(session);
      totals.set(key, (totals.get(key) || 0) + minutes);
    }
  }
  return totals;
}

/**
 * Hours tree: [{ subject, minutes, books: [{ book, minutes }] }].
 * Every subject and book is listed, even at zero. Sessions whose subject was
 * deleted are collected in a last entry with subject = null. Sessions with no
 * book, or a deleted book, are collected in an entry with book = null.
 */
export function hoursBreakdown(sessions, subjects, books, range = null) {
  const bookById = new Map(books.map((b) => [b.id, b]));
  const subjectIds = new Set(subjects.map((s) => s.id));
  const subjectKey = (s) => (subjectIds.has(s.subjectId) ? s.subjectId : null);
  const bookKey = (s) => {
    const book = bookById.get(s.bookId);
    return book && book.subjectId === s.subjectId ? book.id : null;
  };
  const bySubject = groupMinutes(sessions, range, subjectKey);

  const rows = subjects.map((subject) => {
    const byBook = groupMinutes(sessions.filter((s) => s.subjectId === subject.id), range, bookKey);
    const bookRows = books
      .filter((b) => b.subjectId === subject.id)
      .map((book) => ({ book, minutes: byBook.get(book.id) || 0 }));
    if (bookRows.length && byBook.has(null)) bookRows.push({ book: null, minutes: byBook.get(null) });
    return { subject, minutes: bySubject.get(subject.id) || 0, books: bookRows };
  });
  if (bySubject.has(null)) rows.push({ subject: null, minutes: bySubject.get(null), books: [] });
  return rows;
}

/* ---------- Chart series ---------- */

/** One entry per day in the range, zeros included. */
export function dailySeries(sessions, range) {
  const days = minutesByDay(sessions, range);
  const series = [];
  for (let date = range.from; date <= range.to; date = addDays(date, 1)) {
    series.push({ date, minutes: days.get(date) || 0 });
  }
  return series;
}

/** One entry per week (Monday start). Only days inside the range are counted. */
export function weeklySeries(sessions, range) {
  const weeks = new Map();
  for (let date = weekStart(range.from); date <= range.to; date = addDays(date, 7)) weeks.set(date, 0);
  for (const [date, minutes] of minutesByDay(sessions, range)) {
    const week = weekStart(date);
    weeks.set(week, (weeks.get(week) || 0) + minutes);
  }
  return [...weeks].map(([date, minutes]) => ({ date, minutes }));
}

/* ---------- Streaks and averages ---------- */

/** Sorted days with study time, plus other active days (MCQs, mock tests). No repeats. */
export function activeDays(sessions, otherDays = []) {
  return [...new Set([...minutesByDay(sessions).keys(), ...otherDays])].sort();
}

/**
 * The jar only fills. Each active day adds one sweet; a missed day removes nothing.
 * full: jars completed. inJar: sweets in the current jar (a jar just completed shows full).
 */
export function jarCount(activeDayCount, size) {
  if (!activeDayCount) return { full: 0, inJar: 0 };
  const inJar = ((activeDayCount - 1) % size) + 1;
  return { full: Math.floor(activeDayCount / size), inJar };
}

/**
 * current: consecutive study days ending today. If today has no session yet,
 * the run ending yesterday still counts, because today is not over.
 * longest: longest run ever.
 */
export function streaks(sessions, today, otherDays = []) {
  const days = activeDays(sessions, otherDays);
  let longest = 0;
  let run = 0;
  let previous = null;
  for (const day of days) {
    run = previous !== null && daysBetween(previous, day) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = day;
  }

  const studied = new Set(days);
  let cursor = studied.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (studied.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  return { current, longest };
}

/** Average over days that have study time. Days without study are not counted. */
export function averagePerStudyDay(sessions, range = null) {
  const days = [...minutesByDay(sessions, range).values()];
  const minutes = days.reduce((a, b) => a + b, 0);
  return { studyDays: days.length, minutes: days.length ? minutes / days.length : 0 };
}

/* ---------- Topic completion ---------- */

const summarise = (list) => {
  const completed = list.filter((t) => t.status === 'completed').length;
  return {
    completed,
    total: list.length,
    percent: list.length ? Math.round((completed / list.length) * 100) : 0,
  };
};

/** Topics only. Subtopics are not counted here; see subtopicProgress. */
export function topicProgress(topics, filter = () => true) {
  return summarise(topics.filter((t) => !t.parentId && filter(t)));
}

export function subtopicProgress(topics, topicId) {
  return summarise(topics.filter((t) => t.parentId === topicId));
}

/** [{ subject, completed, total, percent, books: [{ book, ... }] }] */
export function completionBreakdown(topics, subjects, books) {
  return subjects.map((subject) => {
    const own = topics.filter((t) => t.subjectId === subject.id);
    const bookRows = books
      .filter((b) => b.subjectId === subject.id)
      .map((book) => ({ book, ...topicProgress(own, (t) => t.bookId === book.id) }));
    const loose = topicProgress(own, (t) => !t.bookId);
    if (bookRows.length && loose.total) bookRows.push({ book: null, ...loose });
    return { subject, ...topicProgress(own), books: bookRows };
  });
}

/* ---------- Timer ---------- */

/** Study stretches of a timer, without pauses. A running stretch ends now. */
export function timerSegments(timer, now) {
  const running = timer.runningFrom === null ? [] : [{ from: timer.runningFrom, to: Math.max(timer.runningFrom, now) }];
  return [...timer.segments, ...running];
}

export const timerElapsed = (timer, now) =>
  timerSegments(timer, now).reduce((sum, x) => sum + x.to - x.from, 0);

/**
 * Sessions to save: [{ date, startTime, minutes }]. Normally one. When a paused timer
 * runs past midnight there is one per day, so each day gets only the time studied in it.
 */
export function timerSessions(timer, now) {
  const segments = timerSegments(timer, now);
  const started = new Date(timer.startedAt);
  const whole = [{ date: toDateKey(started), startTime: toTimeKey(started),
    minutes: Math.max(1, Math.round(timerElapsed(timer, now) / 60000)) }];
  if (segments.length < 2) return whole;

  const days = new Map();
  for (const { from, to } of segments) {
    let at = from;
    while (at < to) {
      const d = new Date(at);
      const end = Math.min(to, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime());
      const key = toDateKey(d);
      const day = days.get(key) || { date: key, startTime: toTimeKey(d), ms: 0 };
      day.ms += end - at;
      days.set(key, day);
      at = end;
    }
  }
  const parts = [...days.values()].map(({ date, startTime, ms }) => ({ date, startTime, minutes: Math.round(ms / 60000) }))
    .filter((p) => p.minutes > 0);
  return parts.length ? parts : whole;
}

/* ---------- Exam, subjects, MCQs, mock tests ---------- */

/** Whole days to the exam. 0 on the day, negative after it, null when not set. */
export const daysLeft = (examDate, today) => (isDateKey(examDate) ? daysBetween(today, examDate) : null);

/** 0: not started. 1: first read. 2 to 4: revisions 1 to 3. */
export const subjectStage = (subject) => (subject.firstRead ? 1 + (subject.revisions || []).length : 0);

/** INI-CET marking: +1 correct, minus one third wrong. */
export function mcqSummary(entries, range = null) {
  let attempted = 0;
  let correct = 0;
  for (const e of entries) if (inRange(e.date, range)) { attempted += e.attempted; correct += e.correct; }
  return { attempted, correct, accuracy: attempted ? Math.round((correct / attempted) * 100) : 0,
    net: Math.round((correct - (attempted - correct) / 3) * 10) / 10 };
}

/** Subjects with MCQs, lowest accuracy first. subject is null for mixed sets. */
export function mcqBySubject(entries, subjects) {
  const ids = new Set(subjects.map((s) => s.id));
  const rows = subjects.map((subject) => ({ subject, ...mcqSummary(entries.filter((e) => e.subjectId === subject.id)) }));
  rows.push({ subject: null, ...mcqSummary(entries.filter((e) => !ids.has(e.subjectId))) });
  return rows.filter((r) => r.attempted).sort((a, b) => a.correct / a.attempted - b.correct / b.attempted);
}

/**
 * rows: [{ total, done }]. Only subjects with a total count towards what is left.
 * perDay: whole videos a day to finish by the exam, or null when it cannot be known.
 */
export function videoPlan(rows, days) {
  const known = rows.filter((r) => r.total);
  const total = known.reduce((sum, r) => sum + r.total, 0);
  const left = known.reduce((sum, r) => sum + Math.max(0, r.total - r.done), 0);
  return { known: known.length, total, left, done: total - left, watched: rows.reduce((sum, r) => sum + r.done, 0),
    percent: total ? Math.floor(((total - left) / total) * 100) : 0, perDay: left && days > 0 ? Math.ceil(left / days) : null };
}

export const videosIn = (videos, range) => videos.reduce((sum, v) => sum + (inRange(v.date, range) ? v.count : 0), 0);

/** One cup for every 25 minutes studied. */
export const CUP_MINUTES = 25;
export const cupsFor = (minutes) => Math.floor(minutes / CUP_MINUTES);

/* Points come only from what the student entered or studied, so taking a video back takes its points back. */
export const POINTS = { video: 10, cup: 5, crown: 100, revision: 50, mcqs: 1 / 5 };

export function points({ videos, minutes, crowns, revisions, mcqs }) {
  return videos * POINTS.video + cupsFor(minutes) * POINTS.cup + crowns * POINTS.crown
    + revisions * POINTS.revision + Math.floor(mcqs * POINTS.mcqs);
}

/** Level 1 starts at 0. Each level needs 100 points more than the one before: 100, 300, 600, 1000... */
export function levelFor(score) {
  let level = 1;
  while (score >= 50 * level * (level + 1)) level += 1;
  const from = 50 * (level - 1) * level;
  const next = 50 * level * (level + 1);
  return { level, from, next, percent: Math.floor(((score - from) / (next - from)) * 100), left: next - score };
}

/* The candy game is a treat for studying: one free round, then one for each video or cup. */
export const ROUNDS_A_DAY = 3;
export function gameRounds({ videos, minutes, game, today }) {
  const playedToday = game?.day === today ? game.playedToday : 0;
  const earned = Math.max(0, 1 + videos + cupsFor(minutes) - (game?.played || 0));
  return { earned, ready: Math.min(earned, Math.max(0, ROUNDS_A_DAY - playedToday)), playedToday };
}

/** One pearl for every five videos. */
export const pearls = (done, total) => ({ filled: Math.floor(done / 5), total: Math.min(60, Math.ceil(total / 5)) });

/** The unfinished subject with the fewest videos left. rows: [{ subject, done }] */
export const nearestFinish = (rows) => rows.map((r) => ({ ...r, left: (r.subject.videosTotal || 0) - r.done }))
  .filter((r) => r.subject.videosTotal && r.left > 0).sort((a, b) => a.left - b.left)[0] || null;

export const mockPercent = (mock) => Math.round((mock.score / mock.maxScore) * 1000) / 10;

/* ---------- Backup reminder ---------- */

/**
 * Days since the last export, or since first use if never exported.
 * overdue is true from day 30, and only when there is data to lose.
 */
export function exportStatus(lastExportAt, firstUseAt, now, hasData) {
  const base = Date.parse(lastExportAt || firstUseAt || '');
  const days = Number.isNaN(base) ? 0 : Math.max(0, Math.floor((now - base) / DAY_MS));
  return { days, overdue: Boolean(hasData) && days >= 30 };
}

/* ---------- Formatting ---------- */

export function formatMinutes(value) {
  const minutes = Math.round(value);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
