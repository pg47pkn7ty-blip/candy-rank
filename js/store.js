// store.js: data layer. IndexedDB wrapper, validation, edits, backup and restore.
// Nothing in this file sends data over the network.

import { isDateKey, isTimeKey, toDateKey, addDays } from './stats.js';
import { cleanCare } from './coach.js';
import { START_DATE, START_MODULES, START_VIDEOS, SUBJECTS } from './content.js';

// Both names must differ from any other app on the same web address.
export const APP_ID = 'candy-rank';
export const DB_NAME = 'candy-rank-db';
export const MAX_MINUTES = 1440;
export const MAX_REVISIONS = 3;
/** Tentative July 2027 session date, reported Dec 2026. Editable in the app. */
export const DEFAULT_EXAM_DATE = '2027-05-22';
export const STATUSES = ['not_started', 'in_progress', 'completed'];

/* ================= Schema and migrations =================
   To change the data format later:
   1. Raise SCHEMA_VERSION by one.
   2. Add DB_MIGRATIONS[newVersion]: upgrades the database on the device.
   3. Add BACKUP_MIGRATIONS[newVersion]: upgrades an older backup file.
   Every step from the old version to the new one runs in order.          */

export const SCHEMA_VERSION = 3;

/** Pure. Adds the starting numbers unless the subject already has any video number. */
export function withStartVideos(subject, videos) {
  const start = START_VIDEOS[subject.name];
  if (!start || subject.videosTotal || subject.videosBefore || videos.some((v) => v.subjectId === subject.id)) return subject;
  const [done, total] = start;
  return { ...subject, videosBefore: done, videosTotal: total, firstRead: subject.firstRead || (done >= total ? START_DATE : null) };
}

const DB_MIGRATIONS = {
  1(db, tx) {
    db.createObjectStore('subjects', { keyPath: 'id' });
    db.createObjectStore('books', { keyPath: 'id' });
    db.createObjectStore('topics', { keyPath: 'id' });
    db.createObjectStore('sessions', { keyPath: 'id' });
    db.createObjectStore('mcqs', { keyPath: 'id' });
    db.createObjectStore('mocks', { keyPath: 'id' });
    db.createObjectStore('meta', { keyPath: 'id' });
    const subjects = tx.objectStore('subjects');
    SUBJECTS.forEach((name, i) => subjects.put({
      id: `subject-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`, name, firstRead: null, revisions: [], createdAt: i + 1,
    }));
    tx.objectStore('meta').put({ id: 'firstUseAt', value: new Date().toISOString() });
  },
  // Version 3: starting video numbers for untouched subjects, and MCQ Discussion modules.
  3(db, tx) {
    const videos = tx.objectStore('videos').getAll();
    videos.onsuccess = () => {
      const subjects = tx.objectStore('subjects');
      const all = subjects.getAll();
      all.onsuccess = () => all.result.forEach((s) => {
        const next = withStartVideos(s, videos.result);
        if (next !== s) subjects.put(next);
      });
    };
    tx.objectStore('meta').put({ id: 'modules', value: START_MODULES });
  },
  // Version 2: video tracking, and a preset exam date where none was set.
  2(db, tx) {
    db.createObjectStore('videos', { keyPath: 'id' });
    const subjects = tx.objectStore('subjects');
    const all = subjects.getAll();
    all.onsuccess = () => all.result.forEach((s) => subjects.put({ ...s, videosTotal: null, videosBefore: 0 }));
    const meta = tx.objectStore('meta');
    const exam = meta.get('examDate');
    exam.onsuccess = () => { if (!exam.result) meta.put({ id: 'examDate', value: DEFAULT_EXAM_DATE }); };
  },
};

const BACKUP_MIGRATIONS = {
  2: (data) => ({ ...data, videos: [] }),
  3: (data) => data, // new values sit outside the lists and are optional
};

const DATA_STORES = ['subjects', 'books', 'topics', 'sessions', 'videos', 'mcqs', 'mocks'];
const ALL_STORES = [...DATA_STORES, 'meta'];

/* ================= In-memory copy =================
   The interface reads from here. Every change is written to IndexedDB first,
   and this copy changes only after the write succeeds.                     */

export const state = { subjects: [], books: [], topics: [], sessions: [], videos: [], mcqs: [], mocks: [], meta: {} };

const maps = Object.fromEntries(ALL_STORES.map((name) => [name, new Map()]));

function refreshState() {
  const byCreated = (a, b) => a.createdAt - b.createdAt;
  state.subjects = [...maps.subjects.values()].sort(byCreated);
  state.books = [...maps.books.values()].sort(byCreated);
  state.topics = [...maps.topics.values()].sort(byCreated);
  // Newest first. Same day: by start time, then by time of entry.
  state.sessions = [...maps.sessions.values()].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      (b.startTime || '').localeCompare(a.startTime || '') ||
      b.createdAt - a.createdAt,
  );
  const newest = (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt;
  state.videos = [...maps.videos.values()];
  state.mcqs = [...maps.mcqs.values()].sort(newest);
  state.mocks = [...maps.mocks.values()].sort(newest);
  state.meta = Object.fromEntries([...maps.meta.values()].map((m) => [m.id, m.value]));
}

/* ================= IndexedDB wrapper ================= */

let dbPromise = null;

function openDatabase() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error('This browser does not offer on-device storage.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, SCHEMA_VERSION);
    request.onupgradeneeded = (event) => {
      for (let v = event.oldVersion + 1; v <= SCHEMA_VERSION; v += 1) {
        DB_MIGRATIONS[v](request.result, request.transaction);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      const forget = () => { dbPromise = null; };
      db.onclose = forget;
      db.onversionchange = () => { db.close(); forget(); };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close other tabs of this app, then open it again.'));
  });
  dbPromise.catch(() => { dbPromise = null; });
  return dbPromise;
}

/** Run work inside one transaction. Reopens once if the phone dropped the connection. */
async function transact(mode, work) {
  for (let attempt = 0; ; attempt += 1) {
    const db = await openDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(ALL_STORES, mode);
        let result;
        tx.oncomplete = () => resolve(result);
        tx.onabort = () => reject(tx.error || new Error('The change could not be saved.'));
        result = work(tx);
      });
    } catch (error) {
      const lostConnection = ['InvalidStateError', 'UnknownError'].includes(error?.name);
      if (!lostConnection || attempt > 0) throw error;
      dbPromise = null;
    }
  }
}

export async function load() {
  const requests = await transact('readonly', (tx) =>
    Object.fromEntries(ALL_STORES.map((name) => [name, tx.objectStore(name).getAll()])));
  for (const name of ALL_STORES) {
    maps[name] = new Map(requests[name].result.map((record) => [record.id, record]));
  }
  refreshState();
}

/**
 * Apply edits in one transaction: all of them, or none.
 * ops: [{ store, put: record } | { store, del: id }]
 * Returns the ops that reverse the change, for Undo.
 */
export async function commit(ops) {
  const before = new Map();
  for (const op of ops) {
    const id = op.put ? op.put.id : op.del;
    const key = `${op.store}/${id}`;
    if (!before.has(key)) before.set(key, { store: op.store, id, record: maps[op.store].get(id) });
  }
  await transact('readwrite', (tx) => {
    for (const op of ops) {
      const store = tx.objectStore(op.store);
      if (op.put) store.put(op.put);
      else store.delete(op.del);
    }
  });
  for (const op of ops) {
    if (op.put) maps[op.store].set(op.put.id, op.put);
    else maps[op.store].delete(op.del);
  }
  refreshState();
  return [...before.values()].map(({ store, id, record }) =>
    (record ? { store, put: record } : { store, del: id }));
}

export const setMeta = (id, value) => commit([{ store: 'meta', put: { id, value } }]);

/* ================= Helpers ================= */

export function newId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

let lastStamp = 0;
/** Always increasing, so items added together keep their order. */
function stamp() {
  lastStamp = Math.max(Date.now(), lastStamp + 1);
  return lastStamp;
}

export const cleanName = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();

const put = (store, record) => ({ store, put: record });
const del = (store, id) => ({ store, del: id });

export const findSubject = (id) => maps.subjects.get(id) || null;
export const findBook = (id) => maps.books.get(id) || null;
export const findTopic = (id) => maps.topics.get(id) || null;
export const findSession = (id) => maps.sessions.get(id) || null;

/* ================= Validation ================= */

/** Returns an error message, or '' when the name is fine. */
export function nameError(value, siblings = [], selfId = null, label = 'name') {
  const name = cleanName(value);
  if (!name) return `Enter a ${label}.`;
  if (name.length > 200) return 'Use 200 characters or fewer.';
  const lower = name.toLowerCase();
  if (siblings.some((s) => s.id !== selfId && s.name.toLowerCase() === lower)) {
    return `"${name}" already exists here. Use a different ${label}.`;
  }
  return '';
}

/** Returns { field: message } for each problem. Empty object when valid. */
export function sessionErrors(input, now = new Date()) {
  const errors = {};
  const today = toDateKey(now);
  if (!isDateKey(input.date)) errors.date = 'Enter a valid date.';
  else if (input.date > today) errors.date = 'The date is in the future.';
  if (input.startTime && !isTimeKey(input.startTime)) errors.startTime = 'Enter a valid time.';
  if (!Number.isInteger(input.minutes) || input.minutes <= 0) {
    errors.minutes = 'Enter a duration above zero, in whole numbers.';
  } else if (input.minutes > MAX_MINUTES) {
    errors.minutes = 'One session can be 24 hours at most.';
  }
  if (!input.subjectId) errors.subjectId = 'Choose a subject.';
  if (!Object.keys(errors).length && input.startTime) {
    const [y, mo, d] = input.date.split('-').map(Number);
    const [h, mi] = input.startTime.split(':').map(Number);
    const end = new Date(y, mo - 1, d, h, mi + input.minutes);
    if (end.getTime() > now.getTime() + 60000) {
      errors.minutes = 'This session would end in the future. Check the start time and duration.';
    }
  }
  return errors;
}

/** Throws one Error with all messages when a session is invalid. */
function assertValid(errors) {
  const messages = Object.values(errors).filter(Boolean);
  if (messages.length) throw new Error(messages.join(' '));
}

/* ================= Subjects, books, chapters ================= */

export function saveSubject(id, name) {
  assertValid({ name: nameError(name, state.subjects, id, 'subject name') });
  const record = id
    ? { ...findSubject(id), name: cleanName(name) }
    : { id: newId(), name: cleanName(name), firstRead: null, revisions: [], videosTotal: null, videosBefore: 0, createdAt: stamp() };
  return commit([put('subjects', record)]);
}

/**
 * Pure. Stage 0: not started. 1: first read done. 2, 3, 4: revision 1, 2, 3 done.
 * Dates of stages already reached are kept.
 */
export function withStage(subject, stage, today) {
  const revisions = (subject.revisions || []).slice(0, Math.max(0, stage - 1));
  while (revisions.length < stage - 1) revisions.push(today);
  return { ...subject, firstRead: stage ? subject.firstRead || today : null, revisions };
}

export const setStage = (id, stage, today) => commit([put('subjects', withStage(findSubject(id), stage, today))]);

/** Pure. Videos watched: before using the app, plus every daily count. */
export const videosDone = (subject, videos) =>
  (subject.videosBefore || 0) + videos.reduce((sum, v) => sum + (v.subjectId === subject.id ? v.count : 0), 0);

/**
 * Pure. Finishing the last video marks the videos stage done. Going below the total
 * takes that mark back, unless a revision has already been marked.
 */
export function syncVideoStage(subject, done, today) {
  const complete = subject.videosTotal && done >= subject.videosTotal;
  if (complete && !subject.firstRead) return withStage(subject, 1, today);
  if (subject.videosTotal && !complete && subject.firstRead && !subject.revisions.length) return withStage(subject, 0, today);
  return subject;
}

/** Add or take back one watched video today. Never below zero, never above the total. */
export function countVideo(subjectId, step, today) {
  const subject = findSubject(subjectId);
  const done = videosDone(subject, state.videos);
  if (step > 0 && subject.videosTotal && done >= subject.videosTotal) throw new Error('All videos of this subject are already counted.');
  const id = `${subjectId}|${today}`;
  const entry = maps.videos.get(id);
  const ops = [];
  if (step < 0 && !entry) {
    // Nothing counted today: take it from the latest earlier day, or from the starting number.
    const last = state.videos.filter((v) => v.subjectId === subjectId).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (last) ops.push(last.count > 1 ? put('videos', { ...last, count: last.count - 1 }) : del('videos', last.id));
    else if (!subject.videosBefore) throw new Error('No videos to take back.');
  } else {
    const count = (entry?.count || 0) + step;
    ops.push(count > 0 ? put('videos', { id, date: today, subjectId, count }) : del('videos', id));
  }
  const base = step < 0 && !ops.length ? { ...subject, videosBefore: subject.videosBefore - 1 } : subject;
  ops.push(put('subjects', syncVideoStage(base, done + step, today)));
  return commit(ops);
}

/** Returns an error message or ''. total may be null (not known yet). */
export function videoNumbersError(total, done) {
  if (total !== null && (!Number.isInteger(total) || total < 1 || total > 2000)) return 'Pending: use a whole number, or leave it empty.';
  if (!Number.isInteger(done) || done < 0 || done > 2000) return 'Done: use a whole number.';
  if (total !== null && done > total) return 'Done cannot be more than the total.';
  return '';
}

/** rows: [{ id, total, done }]. The daily counts stay; only the starting number is adjusted. */
export function saveVideoNumbers(rows, today) {
  const ops = [];
  for (const { id, total, done } of rows) {
    const subject = findSubject(id);
    const problem = videoNumbersError(total, done);
    if (problem) throw new Error(`${subject.name}. ${problem}`);
    const daily = state.videos.filter((v) => v.subjectId === id);
    let logged = daily.reduce((sum, v) => sum + v.count, 0);
    // Fewer than the app has counted: trim the newest days first.
    for (const v of [...daily].sort((a, b) => b.date.localeCompare(a.date))) {
      if (logged <= done) break;
      const cut = Math.min(v.count, logged - done);
      logged -= cut;
      ops.push(v.count > cut ? put('videos', { ...v, count: v.count - cut }) : del('videos', v.id));
    }
    ops.push(put('subjects', syncVideoStage({ ...subject, videosTotal: total, videosBefore: done - logged }, done, today)));
  }
  return commit(ops);
}

/** Books and topics go with the subject. Sessions and MCQs are kept or deleted by choice. */
export function deleteSubject(id, { deleteSessions }) {
  return commit([
    del('subjects', id),
    ...state.books.filter((b) => b.subjectId === id).map((b) => del('books', b.id)),
    ...state.topics.filter((t) => t.subjectId === id).map((t) => del('topics', t.id)),
    ...state.sessions.filter((s) => s.subjectId === id).map((s) =>
      (deleteSessions
        ? del('sessions', s.id)
        : put('sessions', { ...s, subjectId: null, bookId: null, topicId: null }))),
    ...state.mcqs.filter((m) => m.subjectId === id).map((m) =>
      (deleteSessions ? del('mcqs', m.id) : put('mcqs', { ...m, subjectId: null }))),
    ...state.videos.filter((v) => v.subjectId === id).map((v) => del('videos', v.id)),
  ]);
}

export function saveBook(id, subjectId, name) {
  const siblings = state.books.filter((b) => b.subjectId === subjectId);
  assertValid({ name: nameError(name, siblings, id, 'book title') });
  const record = id
    ? { ...findBook(id), name: cleanName(name) }
    : { id: newId(), subjectId, name: cleanName(name), chapters: [], createdAt: stamp() };
  return commit([put('books', record)]);
}

/** Topics go with the book. Sessions stay under the subject. */
export function deleteBook(id) {
  return commit([
    del('books', id),
    ...state.topics.filter((t) => t.bookId === id).map((t) => del('topics', t.id)),
    ...state.sessions.filter((s) => s.bookId === id)
      .map((s) => put('sessions', { ...s, bookId: null, topicId: null })),
  ]);
}

/** Split text into clean, non-empty lines. */
export const splitLines = (text) => String(text ?? '').split(/\r?\n/).map(cleanName).filter(Boolean);

export function addChapters(bookId, text) {
  const book = findBook(bookId);
  const chapters = [...book.chapters];
  const names = splitLines(text);
  if (!names.length) throw new Error('Enter at least one chapter name.');
  for (const name of names) {
    assertValid({ name: nameError(name, chapters, null, 'chapter name') });
    chapters.push({ id: newId(), name });
  }
  return commit([put('books', { ...book, chapters })]);
}

export function renameChapter(bookId, chapterId, name) {
  const book = findBook(bookId);
  assertValid({ name: nameError(name, book.chapters, chapterId, 'chapter name') });
  const chapters = book.chapters.map((c) => (c.id === chapterId ? { ...c, name: cleanName(name) } : c));
  return commit([put('books', { ...book, chapters })]);
}

/** Topics of a deleted chapter stay in the book, without a chapter. */
export function deleteChapter(bookId, chapterId) {
  const book = findBook(bookId);
  return commit([
    put('books', { ...book, chapters: book.chapters.filter((c) => c.id !== chapterId) }),
    ...state.topics.filter((t) => t.chapterId === chapterId)
      .map((t) => put('topics', { ...t, chapterId: null })),
  ]);
}

/* ================= Search ================= */

/**
 * Text as compared by search: lower case, no accents or punctuation, and one form
 * for British and American spellings (oesophagus/esophagus, tumour/tumor).
 */
export const searchKey = (text) => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/ae|oe/g, 'e').replace(/our/g, 'or').trim();

/**
 * Pure. Topics where every word typed is found in the chapter, topic or subtopic
 * name. Grouped by book and chapter, in list order:
 * [{ subjectId, book, chapter, number, topics }]. Subtopics come with their topic.
 */
export function searchTopics(query, books, topics) {
  const words = searchKey(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const matches = (...names) => {
    const text = searchKey(names.join(' '));
    return words.every((w) => text.includes(w));
  };
  const children = new Map();
  for (const t of topics) if (t.parentId) children.set(t.parentId, [...(children.get(t.parentId) || []), t]);

  const collect = (list, chapterName = '') => list.filter((t) => !t.parentId).flatMap((t) => {
    const subs = children.get(t.id) || [];
    return matches(chapterName, t.name, ...subs.map((c) => c.name)) ? [t, ...subs] : [];
  });
  const groups = [];
  const add = (group, chapterMatches) => { if (group.topics.length || chapterMatches) groups.push(group); };
  for (const book of books) {
    const own = topics.filter((t) => t.bookId === book.id);
    book.chapters.forEach((chapter, i) => add({ subjectId: book.subjectId, book, chapter, number: i + 1,
      topics: collect(own.filter((t) => t.chapterId === chapter.id), chapter.name) }, matches(chapter.name)));
    add({ subjectId: book.subjectId, book, chapter: null, number: null, topics: collect(own.filter((t) => !t.chapterId)) });
  }
  const direct = topics.filter((t) => !t.bookId);
  for (const subjectId of new Set(direct.map((t) => t.subjectId))) {
    add({ subjectId, book: null, chapter: null, number: null, topics: collect(direct.filter((t) => t.subjectId === subjectId)) });
  }
  return groups;
}

/* ================= Topics ================= */

/**
 * One topic per line. A line that starts with "-", "*" or a bullet is a subtopic
 * of the topic above it.
 */
export function parseTopicLines(text) {
  const topics = [];
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const isSub = /^\s*[-*•–]\s*/.test(raw);
    const name = cleanName(raw.replace(/^\s*[-*•–]\s*/, ''));
    if (!name) continue;
    if (isSub && topics.length) topics[topics.length - 1].subtopics.push(name);
    else topics.push({ name, subtopics: [] });
  }
  return topics;
}

function newTopic(place, name, parentId = null) {
  return {
    id: newId(),
    subjectId: place.subjectId,
    bookId: place.bookId || null,
    chapterId: place.chapterId || null,
    parentId,
    name,
    status: 'not_started',
    completedDate: null,
    revisions: [],
    createdAt: stamp(),
  };
}

export function addTopics(place, text) {
  const parsed = parseTopicLines(text);
  if (!parsed.length) throw new Error('Enter at least one topic name.');
  const ops = [];
  for (const { name, subtopics } of parsed) {
    for (const n of [name, ...subtopics]) assertValid({ name: nameError(n, [], null, 'topic name') });
    const topic = newTopic(place, name);
    ops.push(put('topics', topic));
    for (const sub of subtopics) ops.push(put('topics', newTopic(place, sub, topic.id)));
  }
  return commit(ops);
}

export function addSubtopics(topicId, text, today) {
  const parent = findTopic(topicId);
  const names = splitLines(text).map((n) => cleanName(n.replace(/^[-*•–]\s*/, ''))).filter(Boolean);
  if (!names.length) throw new Error('Enter at least one subtopic name.');
  for (const n of names) assertValid({ name: nameError(n, [], null, 'subtopic name') });
  const added = names.map((n) => newTopic(parent, n, parent.id));
  const all = [...state.topics, ...added];
  const synced = syncParent(all, parent.id, today);
  return commit([...added, ...synced].map((t) => put('topics', t)));
}

const withStatus = (topic, status, date) => ({
  ...topic,
  status,
  completedDate: status !== 'completed' ? null
    : topic.status === 'completed' && topic.completedDate ? topic.completedDate : date,
});

/**
 * Keep a topic in step with its subtopics:
 * all completed: topic completed, on the latest subtopic date;
 * one reopened: a completed topic goes back to in progress;
 * one started: a not-started topic becomes in progress.
 * Returns the changed topic in a list, or an empty list.
 */
export function syncParent(topics, parentId, today) {
  const parent = topics.find((t) => t.id === parentId);
  const children = topics.filter((t) => t.parentId === parentId);
  if (!parent || !children.length) return [];
  if (children.every((c) => c.status === 'completed')) {
    if (parent.status === 'completed') return [];
    const latest = children.map((c) => c.completedDate || today).sort().pop();
    return [withStatus(parent, 'completed', latest)];
  }
  if (parent.status === 'completed') return [withStatus(parent, 'in_progress', today)];
  if (parent.status === 'not_started' && children.some((c) => c.status !== 'not_started')) {
    return [withStatus(parent, 'in_progress', today)];
  }
  return [];
}

/**
 * Pure: returns every topic record that changes when one status is set.
 * Completing or resetting a topic does the same to its subtopics.
 */
export function applyStatus(topics, id, status, today) {
  const target = topics.find((t) => t.id === id);
  if (!target || !STATUSES.includes(status)) return [];
  const changed = [withStatus(target, status, today)];
  if (!target.parentId && status !== 'in_progress') {
    for (const child of topics.filter((t) => t.parentId === id && t.status !== status)) {
      changed.push(withStatus(child, status, today));
    }
  }
  if (target.parentId) {
    const after = topics.map((t) => (t.id === id ? changed[0] : t));
    changed.push(...syncParent(after, target.parentId, today));
  }
  return changed;
}

/** Returns { undo, count }. count is the number of records that changed. */
export async function setStatus(id, status, today) {
  const changed = applyStatus(state.topics, id, status, today);
  return { undo: await commit(changed.map((t) => put('topics', t))), count: changed.length };
}

/** Edit name, status, completed date and, for topics, the book and chapter. */
export function saveTopic(id, input, today) {
  const topic = findTopic(id);
  assertValid({ name: nameError(input.name, [], null, 'topic name') });
  if (input.status === 'completed') {
    if (!isDateKey(input.completedDate)) throw new Error('Enter a valid completed date.');
    if (input.completedDate > today) throw new Error('The completed date is in the future.');
  }
  const changes = new Map();
  const edited = {
    ...topic,
    name: cleanName(input.name),
    bookId: topic.parentId ? topic.bookId : input.bookId || null,
    chapterId: topic.parentId ? topic.chapterId : input.chapterId || null,
  };
  const records = state.topics.map((t) => (t.id === id ? edited : t));
  const statusChanged = input.status !== topic.status;
  for (const t of statusChanged ? applyStatus(records, id, input.status, today) : [edited]) {
    changes.set(t.id, t);
  }
  changes.set(id, {
    ...changes.get(id),
    completedDate: input.status === 'completed' ? input.completedDate : null,
    revisions: input.status === 'completed' ? withStage(topic, 1 + (input.revisions || 0), today).revisions : [],
  });

  const ops = [];
  const moved = edited.bookId !== topic.bookId || edited.chapterId !== topic.chapterId;
  if (moved) {
    const family = new Set([id]);
    for (const child of state.topics.filter((t) => t.parentId === id)) {
      family.add(child.id);
      const base = changes.get(child.id) || child;
      changes.set(child.id, { ...base, bookId: edited.bookId, chapterId: edited.chapterId });
    }
    for (const s of state.sessions.filter((x) => family.has(x.topicId))) {
      ops.push(put('sessions', { ...s, bookId: edited.bookId }));
    }
  }
  for (const t of changes.values()) ops.push(put('topics', t));
  return commit(ops);
}

/** Subtopics go with the topic. Sessions keep their hours, subject and book. */
export function deleteTopic(id, today) {
  const topic = findTopic(id);
  const gone = new Set([id, ...state.topics.filter((t) => t.parentId === id).map((t) => t.id)]);
  const rest = state.topics.filter((t) => !gone.has(t.id));
  return commit([
    ...[...gone].map((x) => del('topics', x)),
    ...(topic.parentId ? syncParent(rest, topic.parentId, today) : []).map((t) => put('topics', t)),
    ...state.sessions.filter((s) => gone.has(s.topicId))
      .map((s) => put('sessions', { ...s, topicId: null })),
  ]);
}

/* ================= Sessions ================= */

/** Create (id = null) or edit a session. stopTimer clears the timer in the same write. */
export function saveSession(id, input, { stopTimer = false, skipFutureCheck = false } = {}) {
  const now = skipFutureCheck ? new Date(Date.now() + 120000) : new Date();
  assertValid(sessionErrors(input, now));
  const old = id ? findSession(id) : null;
  const record = {
    id: id || newId(),
    date: input.date,
    startTime: input.startTime || null,
    minutes: input.minutes,
    subjectId: input.subjectId,
    bookId: input.bookId || null,
    topicId: input.topicId || null,
    notes: String(input.notes ?? '').trim().slice(0, 5000),
    createdAt: old ? old.createdAt : stamp(),
  };
  const ops = [put('sessions', record)];
  if (stopTimer) ops.push(del('meta', 'timer'));
  return commit(ops).then((undo) => ({ undo, record }));
}

export const deleteSession = (id) => commit([del('sessions', id)]);

/* ================= Timer =================
   { startedAt, segments: [{ from, to }], runningFrom }. runningFrom is null while paused. */

export const startTimer = () => {
  const now = Date.now();
  return setMeta('timer', { startedAt: now, segments: [], runningFrom: now });
};

/** drink: 'tea' or 'coffee', for the break screen. */
export function pauseTimer(drink) {
  const { timer } = state.meta;
  const segments = [...timer.segments, { from: timer.runningFrom, to: Math.max(timer.runningFrom, Date.now()) }];
  return setMeta('timer', { ...timer, segments, runningFrom: null, drink });
}

export const resumeTimer = () => setMeta('timer', { ...state.meta.timer, runningFrom: Date.now() });
export const discardTimer = () => commit([del('meta', 'timer')]);

/** Save the timer. parts comes from timerSessions: one entry, or one per day after a pause past midnight. */
export function saveTimer(pick, parts) {
  const records = parts.map((part) => ({ id: newId(), ...part, ...pick, notes: '', createdAt: stamp() }));
  return commit([...records.map((r) => put('sessions', r)), del('meta', 'timer')])
    .then((undo) => ({ undo, record: records[0] }));
}

/* ================= MCQs and mock tests ================= */

/** Returns { field: message }. Empty when valid. */
export function mcqErrors(input, today) {
  const errors = {};
  if (!isDateKey(input.date)) errors.date = 'Enter a valid date.';
  else if (input.date > today) errors.date = 'The date is in the future.';
  if (!Number.isInteger(input.attempted) || input.attempted <= 0) errors.attempted = 'Enter a number above zero.';
  else if (input.attempted > 5000) errors.attempted = 'Use 5000 or fewer.';
  if (!Number.isInteger(input.correct) || input.correct < 0) errors.correct = 'Enter zero or more.';
  else if (!errors.attempted && input.correct > input.attempted) errors.correct = 'Correct cannot be more than attempted.';
  return errors;
}

export function saveMcq(id, input, today) {
  assertValid(mcqErrors(input, today));
  return commit([put('mcqs', {
    id: id || newId(), date: input.date, subjectId: input.subjectId || null, attempted: input.attempted,
    correct: input.correct, createdAt: id ? maps.mcqs.get(id).createdAt : stamp(),
  })]);
}
export const deleteMcq = (id) => commit([del('mcqs', id)]);

/** The lowest possible score is minus one third of the maximum: every answer wrong. */
export function mockErrors(input, today) {
  const errors = {};
  const name = nameError(input.name, [], null, 'test name');
  if (name) errors.name = name;
  if (!isDateKey(input.date)) errors.date = 'Enter a valid date.';
  else if (input.date > today) errors.date = 'The date is in the future.';
  if (!Number.isFinite(input.maxScore) || input.maxScore <= 0 || input.maxScore > 5000) errors.maxScore = 'Enter a number above zero.';
  if (!Number.isFinite(input.score)) errors.score = 'Enter your score.';
  else if (!errors.maxScore && input.score > input.maxScore) errors.score = 'The score is above the maximum.';
  else if (!errors.maxScore && input.score < -input.maxScore / 3 - 0.01) errors.score = 'The score is too low for this maximum.';
  return errors;
}

export function saveMock(id, input, today) {
  assertValid(mockErrors(input, today));
  return commit([put('mocks', {
    id: id || newId(), date: input.date, name: cleanName(input.name), score: input.score, maxScore: input.maxScore,
    createdAt: id ? maps.mocks.get(id).createdAt : stamp(),
  })]);
}
export const deleteMock = (id) => commit([del('mocks', id)]);

export function saveExamDate(date) {
  if (date && !isDateKey(date)) throw new Error('Enter a valid date.');
  return date ? setMeta('examDate', date) : commit([del('meta', 'examDate')]);
}

/* ================= Backup and restore ================= */

/** Keep an object of whole numbers from a file, or null when anything is wrong. */
function counts(value, keys, extra = {}) {
  if (!value || keys.some((k) => !Number.isInteger(value[k]) || value[k] < 0)) return null;
  return { ...Object.fromEntries(keys.map((k) => [k, value[k]])), ...extra };
}

export function buildBackup(source = state, now = new Date()) {
  return {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    examDate: source.meta?.examDate || null,
    modules: source.meta?.modules || null,
    game: source.meta?.game || null,
    giftOn: source.meta?.giftOn || null,
    care: source.meta?.care || null,
    data: Object.fromEntries(DATA_STORES.map((name) => [name, source[name]])),
  };
}

/**
 * Read a backup file. Throws an Error with a plain message when the file cannot
 * be trusted. Nothing is written here; call restoreBackup with the result.
 */
export function parseBackup(text, now = new Date()) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON. Choose a file exported from this app.');
  }
  if (!file || file.app !== APP_ID || !file.data) {
    throw new Error('This file was not exported from this app.');
  }
  const version = file.schemaVersion;
  if (!Number.isInteger(version) || version < 1) throw new Error('The file has no valid schema version.');
  if (version > SCHEMA_VERSION) {
    throw new Error('This file comes from a newer version of the app. Update the app first.');
  }
  let data = file.data;
  for (let v = version + 1; v <= SCHEMA_VERSION; v += 1) {
    if (BACKUP_MIGRATIONS[v]) data = BACKUP_MIGRATIONS[v](data);
  }
  for (const name of DATA_STORES) {
    if (!Array.isArray(data[name])) throw new Error(`The file has no list of ${name}.`);
  }

  const fail = (kind, index, reason) => {
    throw new Error(`Nothing was imported. ${kind} number ${index + 1} in the file ${reason}.`);
  };
  const seen = new Set();
  const base = (r, i, kind) => {
    if (!r || typeof r !== 'object') fail(kind, i, 'is not readable');
    if (typeof r.id !== 'string' || !r.id || seen.has(r.id)) fail(kind, i, 'has a missing or repeated id');
    seen.add(r.id);
    return { id: r.id, createdAt: Number.isFinite(r.createdAt) ? r.createdAt : i };
  };
  const named = (r, i, kind, siblings) => {
    const name = cleanName(r.name);
    const problem = nameError(name, siblings);
    if (problem) fail(kind, i, siblings.length && name ? 'repeats an existing name' : 'has no valid name');
    return name;
  };

  const whole = (n) => (Number.isInteger(n) && n > 0 && n <= 2000 ? n : 0);
  const dates = (list) => (Array.isArray(list) ? list : []).filter(isDateKey).slice(0, MAX_REVISIONS);

  const subjects = [];
  data.subjects.forEach((r, i) => {
    const core = base(r, i, 'Subject');
    subjects.push({ ...core, name: named(r, i, 'Subject', subjects), firstRead: isDateKey(r.firstRead) ? r.firstRead : null,
      revisions: isDateKey(r.firstRead) ? dates(r.revisions) : [], videosTotal: whole(r.videosTotal) || null, videosBefore: whole(r.videosBefore) });
  });
  const subjectIds = new Set(subjects.map((s) => s.id));

  const books = [];
  data.books.forEach((r, i) => {
    const core = base(r, i, 'Book');
    if (!subjectIds.has(r.subjectId)) fail('Book', i, 'belongs to a missing subject');
    const name = named(r, i, 'Book', books.filter((b) => b.subjectId === r.subjectId));
    const chapters = (Array.isArray(r.chapters) ? r.chapters : []).map((c) => {
      if (!c || typeof c.id !== 'string' || !cleanName(c.name)) fail('Book', i, 'has an unreadable chapter');
      return { id: c.id, name: cleanName(c.name) };
    });
    books.push({ ...core, subjectId: r.subjectId, name, chapters });
  });
  const bookById = new Map(books.map((b) => [b.id, b]));

  const topics = data.topics.map((r, i) => {
    const core = base(r, i, 'Topic');
    if (!subjectIds.has(r.subjectId)) fail('Topic', i, 'belongs to a missing subject');
    const book = bookById.get(r.bookId);
    if (r.bookId && (!book || book.subjectId !== r.subjectId)) fail('Topic', i, 'belongs to a missing book');
    if (!STATUSES.includes(r.status)) fail('Topic', i, 'has an unknown status');
    const chapterId = book?.chapters.some((c) => c.id === r.chapterId) ? r.chapterId : null;
    return {
      ...core,
      subjectId: r.subjectId,
      bookId: book ? book.id : null,
      chapterId,
      parentId: r.parentId || null,
      name: named(r, i, 'Topic', []),
      status: r.status,
      completedDate: r.status === 'completed' && isDateKey(r.completedDate) ? r.completedDate : null,
      revisions: r.status === 'completed' ? dates(r.revisions) : [],
    };
  });
  const topicById = new Map(topics.map((t) => [t.id, t]));
  topics.forEach((t, i) => {
    if (!t.parentId) return;
    const parent = topicById.get(t.parentId);
    if (!parent || parent.parentId || parent.subjectId !== t.subjectId || parent.bookId !== t.bookId) {
      fail('Topic', i, 'belongs to a missing topic');
    }
  });

  const latest = addDays(toDateKey(now), 1); // allows for a backup made in another time zone
  const sessions = data.sessions.map((r, i) => {
    const core = base(r, i, 'Session');
    if (!isDateKey(r.date) || r.date > latest) fail('Session', i, 'has no valid date');
    if (!Number.isInteger(r.minutes) || r.minutes <= 0 || r.minutes > MAX_MINUTES) {
      fail('Session', i, 'has no valid duration');
    }
    const subjectId = subjectIds.has(r.subjectId) ? r.subjectId : null;
    const book = bookById.get(r.bookId);
    const bookId = book && book.subjectId === subjectId ? book.id : null;
    const topic = topicById.get(r.topicId);
    return {
      ...core,
      date: r.date,
      startTime: isTimeKey(r.startTime) ? r.startTime : null,
      minutes: r.minutes,
      subjectId,
      bookId,
      topicId: topic && topic.subjectId === subjectId && topic.bookId === bookId ? topic.id : null,
      notes: typeof r.notes === 'string' ? r.notes.slice(0, 5000) : '',
    };
  });

  const videos = data.videos.map((r, i) => {
    const core = base(r, i, 'Video count');
    if (!isDateKey(r.date) || r.date > latest || !whole(r.count) || !subjectIds.has(r.subjectId) || r.id !== `${r.subjectId}|${r.date}`) fail('Video count', i, 'is not valid');
    return { id: core.id, date: r.date, subjectId: r.subjectId, count: r.count };
  });
  const mcqs = data.mcqs.map((r, i) => {
    const core = base(r, i, 'MCQ entry');
    if (Object.keys(mcqErrors(r, latest)).length) fail('MCQ entry', i, 'has invalid numbers or date');
    return { ...core, date: r.date, subjectId: subjectIds.has(r.subjectId) ? r.subjectId : null, attempted: r.attempted, correct: r.correct };
  });
  const mocks = data.mocks.map((r, i) => {
    const core = base(r, i, 'Mock test');
    if (Object.keys(mockErrors(r, latest)).length) fail('Mock test', i, 'has an invalid name, score or date');
    return { ...core, date: r.date, name: cleanName(r.name), score: r.score, maxScore: r.maxScore };
  });

  const exported = Date.parse(file.exportedAt);
  return {
    data: { subjects, books, topics, sessions, videos, mcqs, mocks },
    examDate: isDateKey(file.examDate) ? file.examDate : null,
    modules: counts(file.modules, ['done', 'total']),
    game: counts(file.game, ['played', 'best', 'playedToday'], isDateKey(file.game?.day) ? { day: file.game.day } : { day: '' }),
    giftOn: isDateKey(file.giftOn) ? file.giftOn : null,
    care: file.care ? cleanCare(file.care) : null,
    exportedAt: Number.isNaN(exported) || exported > now.getTime()
      ? null : new Date(exported).toISOString(),
  };
}

/** Replace everything on the device with a parsed backup, in one transaction. */
export function restoreBackup({ data, exportedAt, examDate, modules, game, giftOn, care }) {
  const ops = [];
  for (const name of DATA_STORES) {
    for (const id of maps[name].keys()) ops.push(del(name, id));
    for (const record of data[name]) ops.push(put(name, record));
  }
  ops.push(examDate ? put('meta', { id: 'examDate', value: examDate }) : del('meta', 'examDate'));
  if (modules) ops.push(put('meta', { id: 'modules', value: modules }));
  if (game) ops.push(put('meta', { id: 'game', value: game }));
  if (care) ops.push(put('meta', { id: 'care', value: care }));
  if (giftOn) ops.push(put('meta', { id: 'giftOn', value: giftOn }));
  if (exportedAt) ops.push(put('meta', { id: 'lastExportAt', value: exportedAt }));
  return commit(ops);
}
