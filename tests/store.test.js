// Run: node tests/store.test.js   or open tests/index.html in a browser.
// Covers the parts of store.js that need no database.

import { test, equal, throws, report } from './harness.js';
import {
  applyStatus, buildBackup, nameError, parseBackup, parseTopicLines, SCHEMA_VERSION, searchTopics, sessionErrors, mcqErrors, mockErrors, syncVideoStage, videoNumbersError, videosDone, withStage, withStartVideos,
} from '../js/store.js';
import { AFFIRMATIONS, CHEERS, START_VIDEOS, STUDY_LINES, SUBJECTS, VIDEO_LINES, dailyMessage } from '../js/content.js';

const DAY = '2026-12-22';
const NOW = new Date(2026, 11, 22, 11, 0);
const T = (id, status, parentId = null, completedDate = null) =>
  ({ id, name: id, status, parentId, completedDate, revisions: [], subjectId: 's', bookId: null, chapterId: null, createdAt: 1 });
const summary = (list) => list.map((t) => [t.id, t.status, t.completedDate]);

/* Validation */
test('names: empty and duplicate are refused, own name is allowed', () => {
  const list = [{ id: '1', name: 'General Surgery' }];
  equal(Boolean(nameError('   ', list)), true);
  equal(Boolean(nameError(' general  surgery ', list)), true);
  equal(nameError('General Surgery', list, '1'), '');
  equal(nameError('Plastic Surgery', list), '');
});
test('session duration must be a positive whole number, 24 hours at most', () => {
  const base = { date: DAY, startTime: null, subjectId: 's' };
  const bad = [0, -5, 1.5, NaN, 1441].map((minutes) => 'minutes' in sessionErrors({ ...base, minutes }, NOW));
  equal(bad, [true, true, true, true, true]);
  equal(sessionErrors({ ...base, minutes: 1440 }, NOW), {});
});
test('sessions need a subject and cannot be in the future', () => {
  equal(Object.keys(sessionErrors({ date: '2026-12-23', minutes: 5 }, NOW)), ['date', 'subjectId']);
  equal(Object.keys(sessionErrors({ date: DAY, startTime: '10:30', minutes: 60, subjectId: 's' }, NOW)), ['minutes']);
  equal(sessionErrors({ date: DAY, startTime: '10:00', minutes: 60, subjectId: 's' }, NOW), {});
});
test('topic lines: a dash makes a subtopic', () => {
  equal(parseTopicLines('Hernia\n- Inguinal\n  - Femoral\n\nHydrocele\n-'),
    [{ name: 'Hernia', subtopics: ['Inguinal', 'Femoral'] }, { name: 'Hydrocele', subtopics: [] }]);
  equal(parseTopicLines('- Alone'), [{ name: 'Alone', subtopics: [] }]);
});

/* Status rules */
test('completing a topic completes its subtopics and keeps earlier dates', () => {
  const list = [T('a', 'in_progress'), T('a1', 'completed', 'a', '2026-12-01'), T('a2', 'not_started', 'a')];
  equal(summary(applyStatus(list, 'a', 'completed', DAY)), [['a', 'completed', DAY], ['a2', 'completed', DAY]]);
});
test('completing the last subtopic completes the topic', () => {
  const list = [T('a', 'in_progress'), T('a1', 'completed', 'a', '2026-12-01'), T('a2', 'in_progress', 'a')];
  equal(summary(applyStatus(list, 'a2', 'completed', DAY)), [['a2', 'completed', DAY], ['a', 'completed', DAY]]);
});
test('reopening a subtopic reopens the topic', () => {
  const list = [T('a', 'completed', null, DAY), T('a1', 'completed', 'a', DAY)];
  equal(summary(applyStatus(list, 'a1', 'not_started', DAY)), [['a1', 'not_started', null], ['a', 'in_progress', null]]);
});
test('starting a subtopic starts the topic', () => {
  const list = [T('a', 'not_started'), T('a1', 'not_started', 'a'), T('a2', 'not_started', 'a')];
  equal(summary(applyStatus(list, 'a1', 'in_progress', DAY)), [['a1', 'in_progress', null], ['a', 'in_progress', null]]);
});

/* Backup */
const sample = () => ({
  subjects: [{ id: 's', name: 'General Surgery', firstRead: DAY, revisions: [DAY], videosTotal: 20, videosBefore: 4, createdAt: 1 }],
  books: [{ id: 'b', subjectId: 's', name: 'S Das', chapters: [{ id: 'c', name: 'Breast' }], createdAt: 2 }],
  topics: [
    { ...T('t', 'completed', null, DAY), bookId: 'b', chapterId: 'c' },
    { ...T('t1', 'completed', 't', DAY), bookId: 'b', chapterId: 'c' },
  ],
  sessions: [{ id: 'x', date: DAY, startTime: '09:00', minutes: 45, subjectId: 's', bookId: 'b', topicId: 't', notes: 'n', createdAt: 3 }],
  videos: [{ id: `s|${DAY}`, date: DAY, subjectId: 's', count: 2 }],
  mcqs: [{ id: 'q', date: DAY, subjectId: 's', attempted: 50, correct: 30, createdAt: 4 }],
  mocks: [{ id: 'm', date: DAY, name: 'Mock 1', score: 99.5, maxScore: 200, createdAt: 5 }],
  meta: { examDate: '2027-05-22' },
});
const fileWith = (change) => {
  const backup = JSON.parse(JSON.stringify(buildBackup(sample(), NOW)));
  change(backup);
  return JSON.stringify(backup);
};
const sorted = (v) => JSON.parse(JSON.stringify(v), (k, x) =>
  (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x));
test('export then import returns the same data', () => {
  const result = parseBackup(fileWith(() => {}), NOW);
  const { meta, ...data } = sample();
  equal(sorted(result.data), sorted(data));
  equal(result.examDate, meta.examDate);
  equal(result.exportedAt, NOW.toISOString());
});
test('a version 1 backup still imports', () => {
  const result = parseBackup(fileWith((f) => { f.schemaVersion = 1; delete f.data.videos; delete f.data.subjects[0].videosTotal; delete f.data.subjects[0].videosBefore; }), NOW);
  equal([result.data.videos, result.data.subjects[0].videosTotal, result.data.subjects[0].videosBefore, result.data.sessions.length], [[], null, 0, 1]);
});
test('unusable files are refused with a clear reason', () => {
  throws(() => parseBackup('{oops'), /not valid JSON/);
  throws(() => parseBackup('{}'), /not exported from this app/);
  throws(() => parseBackup(fileWith((f) => { f.schemaVersion = SCHEMA_VERSION + 1; }), NOW), /newer version/);
  throws(() => parseBackup(fileWith((f) => { delete f.data.topics; }), NOW), /no list of topics/);
  throws(() => parseBackup(fileWith((f) => { f.data.sessions[0].minutes = -1; }), NOW), /no valid duration/);
  throws(() => parseBackup(fileWith((f) => { f.data.subjects.push({ id: 'z', name: 'general surgery' }); }), NOW), /repeats/);
  throws(() => parseBackup(fileWith((f) => { f.data.mcqs[0].correct = 99; }), NOW), /MCQ entry number 1/);
  throws(() => parseBackup(fileWith((f) => { f.app = 'study-tracker'; }), NOW), /not exported from this app/);
  throws(() => parseBackup(fileWith((f) => { f.data.topics[1].parentId = 'gone'; }), NOW), /missing topic/);
});
test('sessions that point to deleted items are kept', () => {
  const { data } = parseBackup(fileWith((f) => { f.data.sessions[0].topicId = 'gone'; f.data.sessions[0].bookId = 'gone'; }), NOW);
  equal([data.sessions[0].minutes, data.sessions[0].bookId, data.sessions[0].topicId], [45, null, null]);
});

/* Search */
test('search finds topics by chapter, topic or subtopic, in either spelling', () => {
  const books = [{ id: 'b', subjectId: 's', name: 'B', chapters: [{ id: 'c1', name: 'Oesophagus' }, { id: 'c2', name: 'Oncology' }, { id: 'c3', name: 'Empty one' }] }];
  const topics = [
    { ...T('Achalasia', 'not_started'), bookId: 'b', chapterId: 'c1' },
    { ...T('Wilms tumour', 'not_started'), bookId: 'b', chapterId: 'c2' },
    { ...T('Staging', 'not_started', 'Wilms tumour'), bookId: 'b', chapterId: 'c2' },
    T('Hernia', 'not_started'),
  ];
  const find = (q) => searchTopics(q, books, topics).map((g) => [g.number, g.topics.map((t) => t.id)]);
  equal(find('esophag'), [[1, ['Achalasia']]], 'American spelling');
  equal(find('WILMS tumor'), [[2, ['Wilms tumour', 'Staging']]], 'case and spelling');
  equal(find('stag'), [[2, ['Wilms tumour', 'Staging']]], 'subtopic brings its topic');
  equal(find('hern'), [[null, ['Hernia']]], 'topic without a book');
  equal(find('empty'), [[3, []]], 'empty chapter');
  equal([find('zzz'), find('  '), find('-')], [[], [], []]);
});

/* Subjects, MCQs, mocks */
test('stages keep dates already earned', () => {
  const s = { id: 's', firstRead: '2026-12-01', revisions: ['2026-12-10'] };
  equal(withStage(s, 4, DAY), { id: 's', firstRead: '2026-12-01', revisions: ['2026-12-10', DAY, DAY] });
  equal(withStage(s, 1, DAY), { id: 's', firstRead: '2026-12-01', revisions: [] });
  equal(withStage(s, 0, DAY), { id: 's', firstRead: null, revisions: [] });
});
test('MCQ and mock entries are checked', () => {
  const m = (attempted, correct, date = DAY) => Object.keys(mcqErrors({ attempted, correct, date }, DAY));
  equal([m(50, 35), m(0, 0), m(10, 11), m(10, -1), m(1.5, 1), m(10, 5, '2026-12-23')], [[], ['attempted'], ['correct'], ['correct'], ['attempted'], ['date']]);
  const k = (score, maxScore, name = 'Mock 1') => Object.keys(mockErrors({ score, maxScore, name, date: DAY }, DAY));
  equal([k(120.67, 200), k(-10, 200), k(201, 200), k(-70, 200), k(NaN, 200), k(1, 0), k(1, 2, ' ')], [[], [], ['score'], ['score'], ['score'], ['maxScore'], ['name']]);
});

/* Videos */
test('starting numbers match the Marrow screen: 74 of 271', () => {
  equal(Object.keys(START_VIDEOS).sort(), [...SUBJECTS].sort());
  equal(Object.values(START_VIDEOS).reduce(([a, b], [d, t]) => [a + d, b + t], [0, 0]), [74, 271]);
  const s = { id: 'x', name: 'Biochemistry', firstRead: null, revisions: [] };
  equal([withStartVideos(s, []).videosBefore, withStartVideos(s, []).firstRead], [11, '2026-12-23']);
  equal(withStartVideos({ ...s, videosTotal: 9 }, []).videosTotal, 9, 'own numbers stay');
  equal(withStartVideos(s, [{ subjectId: 'x', count: 1 }]).videosTotal, undefined, 'own counts stay');
});
test('videos watched adds the starting number and daily counts', () => {
  equal(videosDone({ id: 's', videosBefore: 4 }, [{ subjectId: 's', count: 2 }, { subjectId: 'x', count: 9 }, { subjectId: 's', count: 1 }]), 7);
  equal(videosDone({ id: 's' }, []), 0);
});
test('the last video marks videos done; going back removes it only before revisions', () => {
  const s = { id: 's', firstRead: null, revisions: [], videosTotal: 10 };
  equal(syncVideoStage(s, 9, DAY).firstRead, null);
  equal(syncVideoStage(s, 10, DAY).firstRead, DAY);
  equal(syncVideoStage({ ...s, firstRead: DAY }, 9, DAY).firstRead, null);
  equal(syncVideoStage({ ...s, firstRead: DAY, revisions: [DAY] }, 9, DAY).firstRead, DAY);
  equal(syncVideoStage({ ...s, videosTotal: null, firstRead: DAY }, 3, DAY).firstRead, DAY);
});
test('video numbers are checked', () => {
  equal([[null, 0], [20, 20], [20, 21], [0, 0], [NaN, 0], [5, NaN]].map(([a, b]) => Boolean(videoNumbersError(a, b))), [false, false, true, true, true, true]);
});

/* Messages */
test('daily messages: valid, no repeats, same all day, exam week differs', () => {
  for (const list of [AFFIRMATIONS, STUDY_LINES, VIDEO_LINES, CHEERS, SUBJECTS]) equal(new Set(list).size, list.length);
  equal(SUBJECTS.length, 19);
  equal(dailyMessage(20000), dailyMessage(20000));
  equal(dailyMessage(20000).affirmation === dailyMessage(20001).affirmation, false);
  equal(/Today is the day/.test(dailyMessage(20000, 0).study), true);
  equal(dailyMessage(20000, 90), dailyMessage(20000));
  const pairs = new Set(Array.from({ length: 365 }, (_, i) => JSON.stringify(dailyMessage(20000 + i))));
  equal(pairs.size, 365, 'pairs in a year');
  equal(VIDEO_LINES.includes(dailyMessage(20000, 90, true).study), true);
  equal(/Today is the day/.test(dailyMessage(20000, 0, true).study), true);
});

report('store.js');
