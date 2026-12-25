// app.js: screens, dialogs and events. All text is inserted as text, never as HTML.

import * as store from './store.js';
import * as stats from './stats.js';
import { CHEERS, COFFEE_LINES, LEVEL_NAMES, START_DATE, TEA_LINES, studyLine } from './content.js';
import { JAR_SIZE, cup, jar, sweet } from './sweets.js';
import { PIECES, gemToken, jewel, pearlStrand, snowflake } from './jewels.js';
import { greeting, scene, seasonOf, yearLine } from './season.js';
import * as coach from './coach.js';
import * as game from './game.js';

const { state } = store;
const fmt = stats.formatMinutes;
const LONG_TIMER_MINUTES = 12 * 60;
const today = () => stats.toDateKey(new Date());
const season = () => seasonOf(today());
const care = () => coach.cleanCare(state.meta.care);
const saveCare = (patch) => store.setMeta('care', { ...care(), ...patch });
const dayNumber = () => stats.daysBetween('1970-01-01', today());

/* ================= DOM helpers ================= */

const SVG_NS = 'http://www.w3.org/2000/svg';

function build(element, props, children) {
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) element.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'value') element.value = value;
    else element.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child !== null && child !== undefined && child !== false) element.append(child);
  }
  return element;
}
const h = (tag, props, ...children) => build(document.createElement(tag), props, children);
const s = (tag, props, ...children) => build(document.createElementNS(SVG_NS, tag), props, children);

const ICONS = {
  today: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3.5 2',
  subjects: 'M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5V5.5ZM12 6v13.5',
  stats: 'M5 20v-7M12 20V4M19 20v-10',
  data: 'M12 4v10m0 0-4-4m4 4 4-4M4 16v4h16v-4',
  jewels: 'M7 4h10l4 6-9 10L3 10ZM3 10h18M9 10l3 10 3-10M9 10l3-6 3 6',
  practice: 'M9 6h11M9 12h11M9 18h11M3.5 6l1 1 2-2.5M3.5 12l1 1 2-2.5M3.5 18l1 1 2-2.5',
  back: 'M15 5l-7 7 7 7',
  down: 'M6 9.5l6 6 6-6',
  up: 'M6 14.5l6-6 6 6',
  close: 'M6 6l12 12M18 6L6 18',
};
const icon = (name) => s('svg', {
  viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8,
  'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
}, s('path', { d: ICONS[name] }));

/** Build a drawing from sweets.js. label: text for screen readers, or none when decorative. */
const drawing = (parts, viewBox, props = {}, label = '') => s('svg', {
  viewBox, ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }), ...props,
}, parts.map(([tag, attributes]) => s(tag, attributes)));

const doneOf = (subject) => store.videosDone(subject, state.videos);

/** Position in the subject list decides which sweet a subject is. The first video wakes it. */
const sweetOf = (subject, props = {}) => {
  const done = doneOf(subject);
  const stage = stats.subjectStage(subject);
  const awake = done > 0 || stage > 0;
  const wears = stage > 0 ? 'crown' : subject.videosTotal && done * 2 >= subject.videosTotal ? 'bow' : '';
  return drawing(sweet(Math.max(0, state.subjects.findIndex((x) => x.id === subject.id)), awake, wears, season() ? 'winter' : ''), '0 -10 100 110',
    { ...props, class: `sweet ${awake ? 'awake' : 'asleep'}` });
};

let lastPicked = '';
/** A random line, never the same one twice in a row. */
function any(list) {
  const choices = list.filter((x) => x !== lastPicked);
  lastPicked = choices[Math.floor(Math.random() * choices.length)];
  return lastPicked;
}

function dateLabel(key, { year = false, weekday = true } = {}) {
  const [y, m, d] = key.split('-').map(Number);
  const options = { day: 'numeric', month: 'short' };
  if (weekday) options.weekday = 'short';
  if (year || y !== new Date().getFullYear()) options.year = 'numeric';
  return new Intl.DateTimeFormat('en-GB', options).format(new Date(y, m - 1, d));
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function progressBar(percent, label, thin = false) {
  const fill = h('i');
  fill.style.width = `${percent}%`;
  return h('div', {
    class: thin ? 'bar thin' : 'bar', role: 'progressbar', 'aria-label': label,
    'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(percent),
  }, fill);
}

const empty = (text, action) => h('div', { class: 'empty' }, h('p', null, text), action);

/* ================= Toast ================= */

let toastTimer = 0;

function hideToast() {
  clearTimeout(toastTimer);
  document.getElementById('toast').hidden = true;
}

function toast(text, actions = [], { sticky = false } = {}) {
  const box = document.getElementById('toast');
  box.replaceChildren(
    h('span', null, text),
    h('span', { class: 'acts' }, actions.map(([label, run]) =>
      h('button', { type: 'button', onClick: () => { hideToast(); run(); } }, label))),
  );
  box.hidden = false;
  clearTimeout(toastTimer);
  if (!sticky) toastTimer = setTimeout(hideToast, actions.length ? 8000 : 5000);
}

/* ================= Running changes ================= */

const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel('candy-rank') : null;
if (channel) {
  channel.onmessage = async () => { // another tab changed the data
    await store.load();
    hideToast();
    render();
  };
}

function saveProblem(error) {
  console.warn(error);
  toast(error?.name === 'QuotaExceededError'
    ? 'Not saved. The phone storage is full. Free some space, then try again.'
    : `Not saved. ${error?.message || 'Try again.'}`);
}

/** Run a change, redraw, and offer Undo when a message is given. */
async function change(run, message, extraActions = () => []) {
  try {
    const levelBefore = stats.levelFor(score()).level;
    const result = await run();
    const levelNow = stats.levelFor(score()).level;
    const undo = Array.isArray(result) ? result : result?.undo;
    if (message) {
      const said = typeof message === 'function' ? message(result) : message;
      const text = levelNow > levelBefore ? `Level ${levelNow}: ${levelName(levelNow)}! ${said}` : said;
      const undoAction = ['Undo', () => change(() => store.commit(undo), 'Undone', () => null)];
      const extra = extraActions(result);
      toast(text, extra ? [...extra, undoAction] : []);
    } else hideToast();
    channel?.postMessage('changed');
    render();
    if (levelNow > levelBefore) sprinkle(60);
    return true;
  } catch (error) {
    saveProblem(error);
    return false;
  }
}

/** Preferences such as the last subject. No toast. */
async function remember(id, value) {
  try {
    await store.setMeta(id, value);
  } catch (error) {
    saveProblem(error);
  }
}

/* ================= Dialog ================= */

/**
 * Open a form. fields: DOM nodes. submit(): does the work, throws an Error to
 * show a message, returns false to stay open. extras: [label, handler, class].
 */
function openDialog({ title, body, submitLabel, submit, danger = false, extras = [], onOpen }) {
  const titleId = `dialog-${store.newId()}`;
  const error = h('div', { class: 'field' }, h('div', { class: 'error', role: 'alert' }));
  error.hidden = true;
  const dialog = h('dialog', { 'aria-labelledby': titleId });
  const close = () => dialog.close();
  let busy = false;

  const form = h('form', {
    novalidate: true,
    onSubmit: async (event) => {
      event.preventDefault();
      if (busy) return;
      busy = true;
      error.hidden = true;
      try {
        if ((await submit()) !== false) close();
      } catch (problem) {
        error.firstChild.textContent = problem.message;
        error.hidden = false;
        error.scrollIntoView({ block: 'nearest' });
      } finally {
        busy = false;
      }
    },
  },
  h('h2', { id: titleId }, title),
  h('div', { class: 'body' }, body, error,
    extras.length ? h('div', { class: 'extra' }, extras.map(([label, run, cls]) =>
      h('button', { type: 'button', class: `btn ${cls || ''}`, onClick: () => { close(); run(); } }, label))) : null),
  h('div', { class: 'actions' },
    h('button', { type: 'button', class: 'btn', onClick: close }, 'Cancel'),
    h('button', { type: 'submit', class: `btn ${danger ? 'danger' : 'primary'}` }, submitLabel)));

  dialog.append(form);
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (!document.querySelector('dialog[open]')) document.body.classList.remove('locked');
  });
  document.body.append(dialog);
  document.body.classList.add('locked');
  dialog.showModal();
  onOpen?.(dialog);
  return dialog;
}

let fieldCount = 0;
/** Label, control and hint, tied together for screen readers. */
function field(label, control, hint) {
  fieldCount += 1;
  const id = `f${fieldCount}`;
  control.id = id;
  const error = h('p', { class: 'error', id: `${id}-error`, hidden: true });
  const hintNode = hint ? h('p', { class: 'hint', id: `${id}-hint` }, hint) : null;
  control.setAttribute('aria-describedby', `${id}-error${hint ? ` ${id}-hint` : ''}`);
  const node = h('div', { class: 'field' }, h('label', { for: id }, label), control, hintNode, error);
  node.showError = (text) => {
    error.textContent = text || '';
    error.hidden = !text;
    control.setAttribute('aria-invalid', text ? 'true' : 'false');
  };
  return node;
}

function select(options, value, props = {}) {
  const option = ([v, label]) => h('option', { value: v, selected: v === value }, label);
  // An entry is [value, label], or { group, options } for a titled group.
  return h('select', { ...props, value }, options.map((x) =>
    (x.group ? h('optgroup', { label: x.group }, x.options.map(option)) : option(x))));
}

function namePrompt({ title, label, value = '', submitLabel = 'Save', save, extras, message }) {
  const input = h('input', { type: 'text', value, maxlength: 200, autocomplete: 'off', enterkeyhint: 'done' });
  const wrap = field(label, input);
  openDialog({
    title,
    body: [wrap],
    submitLabel,
    extras,
    submit: async () => {
      let undo;
      try {
        undo = await save(input.value);
      } catch (error) {
        wrap.showError(error.message);
        input.focus();
        return false;
      }
      return change(async () => undo, message);
    },
    onOpen: () => { if (!value) input.focus(); },
  });
}

function linesPrompt({ title, label, hint, submitLabel, save, message }) {
  const input = h('textarea', { rows: 6, autocapitalize: 'sentences' });
  const wrap = field(label, input, hint);
  openDialog({
    title,
    body: [wrap],
    submitLabel,
    submit: async () => {
      let undo;
      try {
        undo = await save(input.value);
      } catch (error) {
        wrap.showError(error.message);
        input.focus();
        return false;
      }
      return change(async () => undo, message);
    },
    onOpen: () => input.focus(),
  });
}

/* ================= Subject, book and topic choice ================= */

/** Drop ids that no longer exist or no longer belong together. */
function cleanPick(pick) {
  const subject = store.findSubject(pick?.subjectId);
  const book = store.findBook(pick?.bookId);
  const bookId = subject && book?.subjectId === subject.id ? book.id : null;
  const topic = store.findTopic(pick?.topicId);
  const fits = topic && subject && topic.subjectId === subject.id && topic.bookId === bookId;
  return { subjectId: subject?.id || null, bookId, topicId: fits ? topic.id : null };
}

function topicOptions(subjectId, bookId) {
  const list = state.topics.filter((t) => t.subjectId === subjectId && t.bookId === (bookId || null));
  const options = (chapterId) => list.filter((t) => !t.parentId && t.chapterId === chapterId).flatMap((t) => [
    [t.id, t.name],
    ...list.filter((c) => c.parentId === t.id).map((c) => [c.id, `\u2003${c.name}`]),
  ]);
  const chapters = (store.findBook(bookId)?.chapters || [])
    .map((c, i) => ({ group: `${i + 1}. ${c.name}`, options: options(c.id) }));
  return [...options(null), ...chapters.filter((c) => c.options.length)];
}

/** Three linked menus. Book and topic menus appear only when there is something to choose. */
function pickFields(initial, onChange = () => {}) {
  const pick = cleanPick(initial);
  const node = h('div');
  let subjectField;

  const update = (next) => {
    Object.assign(pick, next);
    draw();
    onChange({ ...pick });
  };

  function draw() {
    const focusedKey = node.contains(document.activeElement) ? document.activeElement.dataset.pick : null;
    const books = state.books.filter((b) => b.subjectId === pick.subjectId);
    const topics = topicOptions(pick.subjectId, pick.bookId);
    subjectField = field('Subject', select(
      [...(pick.subjectId ? [] : [['', 'Choose a subject']]), ...state.subjects.map((x) => [x.id, x.name])],
      pick.subjectId || '',
      { 'data-pick': 'subject', onChange: (e) => update({ subjectId: e.target.value || null, bookId: null, topicId: null }) },
    ));
    node.replaceChildren(subjectField);
    if (books.length) {
      node.append(field('Book', select([['', 'No book'], ...books.map((b) => [b.id, b.name])], pick.bookId || '',
        { 'data-pick': 'book', onChange: (e) => update({ bookId: e.target.value || null, topicId: null }) })));
    }
    if (topics.length) {
      node.append(field('Topic', select([['', 'No topic'], ...topics], pick.topicId || '',
        { 'data-pick': 'topic', onChange: (e) => update({ topicId: e.target.value || null }) })));
    }
    if (focusedKey) node.querySelector(`[data-pick="${focusedKey}"]`)?.focus({ preventScroll: true });
  }

  draw();
  return { node, pick, showError: (text) => subjectField.showError(text) };
}

/* ================= Session form ================= */

/** session: existing record. draft: starting values for a new one. */
function openSessionForm(session, draft = {}, options = {}) {
  const start = session || { date: today(), startTime: null, minutes: 0, notes: '', ...draft };
  const date = h('input', { type: 'date', value: start.date, max: today() });
  const time = h('input', { type: 'time', value: start.startTime || '' });
  const hours = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', maxlength: 2, placeholder: '0',
    value: start.minutes ? Math.floor(start.minutes / 60) : '' });
  const minutes = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', maxlength: 4, placeholder: '0',
    value: start.minutes ? start.minutes % 60 : '' });
  const notes = h('textarea', { rows: 3, value: start.notes || '', maxlength: 5000 });
  const picker = pickFields(session
    || (start.subjectId ? start : currentPick()));

  const dateField = field('Date', date);
  const timeField = field('Start time, optional', time);
  const hoursField = field('Hours', hours);
  const minutesField = field('Minutes', minutes);
  const duration = h('p', { class: 'duration-error', role: 'alert', hidden: true });

  /** Empty counts as 0. Anything but digits is invalid. */
  const whole = (input) => {
    const text = input.value.trim();
    if (!text) return 0;
    return /^\d+$/.test(text) ? Number(text) : NaN;
  };

  openDialog({
    title: session ? 'Edit session' : 'Log a session',
    body: [
      options.note ? h('p', null, options.note) : null,
      h('div', { class: 'pair' }, hoursField, minutesField),
      duration,
      h('div', { class: 'pair' }, dateField, timeField),
      picker.node,
      field('Notes, optional', notes),
    ],
    submitLabel: 'Save session',
    extras: session ? [['Delete session', () => change(() => store.deleteSession(session.id), 'Session deleted'), 'danger']] : [],
    submit: async () => {
      const input = {
        ...picker.pick,
        date: date.value,
        startTime: time.value.slice(0, 5) || null,
        minutes: whole(hours) * 60 + whole(minutes),
        notes: notes.value,
      };
      const errors = store.sessionErrors(input);
      dateField.showError(errors.date);
      timeField.showError(errors.startTime);
      picker.showError(errors.subjectId);
      duration.textContent = errors.minutes || '';
      duration.hidden = !errors.minutes;
      for (const box of [hours, minutes]) box.setAttribute('aria-invalid', errors.minutes ? 'true' : 'false');
      if (Object.keys(errors).length) {
        (errors.minutes ? minutes : errors.date ? date : errors.startTime ? time
          : picker.node.querySelector('select')).focus();
        return false;
      }
      return change(
        () => store.saveSession(session?.id || null, input, { stopTimer: options.stopTimer }),
        `Saved ${fmt(input.minutes)}`,
      );
    },
  });
}

/* ================= Today ================= */

/** Last used choice. Falls back to the first subject when nothing was ever chosen. */
function currentPick() {
  const saved = state.meta.pick;
  return cleanPick(saved || { subjectId: state.subjects[0]?.id });
}

const elapsedMs = () => (state.meta.timer ? Math.max(0, stats.timerElapsed(state.meta.timer, Date.now())) : 0);
const isPaused = () => state.meta.timer?.runningFrom === null;

function clockText(ms) {
  const total = Math.floor(ms / 1000);
  const two = (n) => String(n).padStart(2, '0');
  return `${Math.floor(total / 3600)}:${two(Math.floor(total / 60) % 60)}:${two(total % 60)}`;
}

/* A break is one ten-minute cup. The cup empties; nothing rings or blames. */
const BREAK_MS = 10 * 60000;
const breakMs = () => Math.max(0, Date.now() - (state.meta.timer?.segments.at(-1)?.to ?? Date.now()));
const cupLevel = () => Math.max(0, 1 - breakMs() / BREAK_MS);
function breakText() {
  const left = Math.ceil((BREAK_MS - breakMs()) / 60000);
  if (left <= 0) return 'Your cup is empty. Come back when you are ready.';
  const lines = state.meta.timer.drink === 'coffee' ? COFFEE_LINES : TEA_LINES;
  return `${lines[new Date(state.meta.timer.startedAt).getMinutes() % lines.length]} About ${left} min left in the cup.`;
}

/** Wall-clock ring: 60 ticks. One tick lights up per minute of the current hour. */
function clockFace(running) {
  const lit = Math.floor(elapsedMs() / 60000) % 60;
  const ticks = [];
  for (let i = 0; i < 60; i += 1) {
    const angle = (i * 6 * Math.PI) / 180;
    const inner = i % 5 === 0 ? 104 : 110;
    const point = (r) => [(124 + r * Math.sin(angle)).toFixed(1), (124 - r * Math.cos(angle)).toFixed(1)];
    const [x1, y1] = point(inner);
    const [x2, y2] = point(120);
    ticks.push(s('line', { x1, y1, x2, y2, class: `tick t${i % 6}${running && i < lit ? ' on' : ''}`,
      'stroke-width': i % 5 === 0 ? 7 : 4.5, 'stroke-linecap': 'round' }));
  }
  if (isPaused()) {
    const drink = state.meta.timer.drink === 'coffee' ? 'coffee' : 'tea';
    return h('div', { class: 'break' },
      h('div', { id: 'cup' }, drawing(cup(drink, cupLevel(), cupLevel() > 0.15), '0 0 100 100')),
      h('p', { class: 'big' }, drink === 'tea' ? 'Chai break' : 'Coffee break'),
      h('p', { id: 'break-text' }, breakText()),
      h('p', { class: 'small' }, `Studied so far: ${clockText(elapsedMs())}`),
      rounds().ready ? h('a', { class: 'btn game-link', href: '#/play' }, 'Play one round of Sweet Swap') : null);
  }
  return h('div', { class: 'face' },
    s('svg', { viewBox: '0 0 248 248', 'aria-hidden': 'true' }, ticks),
    h('div', { class: 'time', role: 'timer' },
      h('div', { id: 'elapsed' }, clockText(running ? elapsedMs() : 0)),
      h('span', null, running
        ? `Started ${stats.toTimeKey(new Date(state.meta.timer.startedAt))}` : 'Timer')));
}

function stopTimer() {
  const pick = currentPick();
  if (!pick.subjectId) {
    toast('Choose a subject first. The timer is still running.');
    return;
  }
  const parts = stats.timerSessions(state.meta.timer, Date.now());
  const minutes = parts.reduce((sum, p) => sum + p.minutes, 0);
  if (minutes > LONG_TIMER_MINUTES) {
    openSessionForm(null, { ...pick, ...parts[0], minutes: Math.min(minutes, store.MAX_MINUTES) }, {
      stopTimer: true,
      note: `The timer ran for ${fmt(minutes)}. Correct the duration if you forgot to stop it. The timer stops when you save.`,
    });
    return;
  }
  change(
    () => store.saveTimer(pick, parts),
    parts.length > 1 ? `Saved ${fmt(minutes)} over ${parts.length} days` : `Saved ${fmt(minutes)}. ${any(CHEERS)}`,
    ({ record }) => (parts.length > 1 ? [] : [['Edit', () => openSessionForm(store.findSession(record.id))]]),
  );
}

function quickLog(minutes) {
  const pick = currentPick();
  if (!pick.subjectId) {
    toast('Choose a subject first.');
    return;
  }
  change(
    () => store.saveSession(null, { ...pick, date: today(), startTime: null, minutes, notes: '' }),
    `Saved ${fmt(minutes)}`,
    ({ record }) => [['Edit', () => openSessionForm(store.findSession(record.id))]],
  );
}

function sessionRow(session) {
  const subject = store.findSubject(session.subjectId);
  const detail = [store.findBook(session.bookId)?.name, store.findTopic(session.topicId)?.name].filter(Boolean).join(': ');
  return h('li', null, h('button', {
    type: 'button', class: 'row', 'data-key': `session-${session.id}`, onClick: () => openSessionForm(session),
  },
  h('div', { class: 'top' }, h('span', null, subject?.name || 'Deleted subject'), h('span', null, fmt(session.minutes))),
  detail ? h('p', { class: 'small' }, detail) : null,
  session.startTime ? h('p', { class: 'small muted' }, `Started ${session.startTime}`) : null,
  session.notes ? h('p', { class: 'small muted notes' }, session.notes) : null));
}

const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isInstalled = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const hasData = () => state.sessions.length + state.topics.length + state.books.length + state.mcqs.length + state.mocks.length + state.videos.length > 0
  || state.subjects.some((x) => x.firstRead || x.videosTotal || x.videosBefore);
const backupStatus = () =>
  stats.exportStatus(state.meta.lastExportAt, state.meta.firstUseAt, Date.now(), hasData());

function backupNotice(withLink) {
  const { days, overdue } = backupStatus();
  if (!overdue) return null;
  return h('div', { class: 'notice', role: 'note' },
    h('p', null, state.meta.lastExportAt
      ? `Last export was ${plural(days, 'day')} ago. Export a backup now.`
      : `No backup in ${plural(days, 'day')} of use. Export one now.`),
    withLink ? h('a', { class: 'link', href: '#/data' }, 'Open Data') : null);
}

const installNotice = () => (isIos && !isInstalled()
  ? h('div', { class: 'notice', role: 'note' },
    h('p', null, 'Add this app to your Home Screen before you log anything. Records made in Safari do not move to the installed app. Tap Share, then Add to Home Screen.'))
  : null);

function todayView() {
  const day = today();
  const range = { from: day, to: day };
  const left = stats.daysLeft(state.meta.examDate, day);
  const winter = season();
  const headText = h('header', { class: 'head' },
    h('div', null, h('h1', null, winter ? greeting(day) : 'Today'), h('p', { class: 'muted' }, dateLabel(day))),
    h('div', { class: 'total' },
      h('strong', { id: 'today-total' }, fmt(stats.totalMinutes(state.sessions, range))),
      h('span', { class: 'small muted' }, 'studied today')));
  const head = winter ? h('div', { class: 'scene' }, headText, winter === 'newyear' ? h('p', null, yearLine(day)) : null, drawing(scene(winter), '0 0 360 118')) : headText;
  const countdown = h('button', { type: 'button', class: 'countdown', 'data-key': 'exam', onClick: editExamDate },
    left === null ? h('b', null, 'Set your INI-CET date')
      : left > 0 ? [h('b', null, plural(left, 'day')), h('span', null, `to INI-CET, ${dateLabel(state.meta.examDate, { weekday: false, year: true })}`)]
        : left === 0 ? h('b', null, 'INI-CET is today. All the best!')
          : h('b', null, 'Exam done. Tap to set your next date'));
  const running = Boolean(state.meta.timer);
  if (!state.subjects.length && !running) {
    return [head, installNotice(), backupNotice(true), countdown, empty('No subjects yet. Add one to start logging.',
      h('button', { type: 'button', class: 'btn primary', onClick: addSubject }, 'Add subject'))];
  }

  const picker = pickFields(currentPick(), (pick) => remember('pick', pick));
  const todays = state.sessions.filter((x) => stats.sessionMinutes(x, range) > 0);

  return [
    head,
    installNotice(),
    backupNotice(true),
    running ? null : topSections(left),
    running ? null : countdown,
    h('section', { class: 'clock', 'aria-label': 'Timer' },
      picker.node,
      clockFace(running),
      running && !isPaused() ? h('p', { id: 'five', class: 'five' }, fiveText()) : null,
      h('div', { class: 'btn-row' }, running
        ? [
          isPaused()
            ? h('button', { type: 'button', class: 'btn', 'data-key': 'pause', onClick: () => change(store.resumeTimer) }, 'Back to study')
            : [['tea', 'Chai break'], ['coffee', 'Coffee break']].map(([drink, label]) => h('button', {
              type: 'button', class: 'btn drink', 'data-key': `pause-${drink}`, onClick: () => change(() => store.pauseTimer(drink)),
            }, drawing(cup(drink, 1), '0 0 100 100'), label)),
          h('button', { type: 'button', class: 'btn', 'data-key': 'timer', onClick: stopTimer }, 'Stop and save'),
          h('button', { type: 'button', class: 'btn quiet', onClick: confirmDiscard }, 'Discard'),
        ]
        : h('button', { type: 'button', class: 'btn', 'data-key': 'timer', onClick: () => change(store.startTimer) }, 'Start timer'))),
    running ? videoSection(left) : null,
    nextSection(),
    treatSection(),
    levelSection(),
    morningSection(),
    h('section', { class: 'section' },
      h('h2', null, 'Log without the timer'),
      h('p', { class: 'small muted' }, 'One tap saves to your choice above.'),
      h('div', { class: 'chips' },
        [15, 30, 45, 60, 90, 120, 180].map((m) => h('button', {
          type: 'button', class: 'btn', 'data-key': `quick-${m}`, onClick: () => quickLog(m),
          'aria-label': `Log ${fmt(m)}`,
        }, m < 60 ? `${m} min` : `${m / 60} h`)),
        h('button', { type: 'button', class: 'btn', onClick: () => openSessionForm(null) }, 'Other'))),
    cupsSection(stats.totalMinutes(state.sessions, range)),
    jarSection(day),
    h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', null, "Today's sessions"),
        h('a', { class: 'link', href: '#/sessions' }, 'All sessions')),
      todays.length
        ? h('ul', { class: 'list' }, todays.map(sessionRow))
        : empty('Nothing logged today. Start the timer or tap a duration above.')),
  ];
}

/* ================= Coach ================= */

const hourNow = () => new Date().getHours();
const leftRows = () => state.subjects.map((subject) => ({ subject, left: subject.videosTotal ? Math.max(0, subject.videosTotal - doneOf(subject)) : 0 }));
const videosToday = () => stats.videosIn(state.videos, { from: today(), to: today() });
let reply = null; // { day, index, text } after an answer
const LOOKS = ['Easy', 'Fine', 'Hmm', 'Scary', 'Very scary'];

/** Facts only, from the records. */
function facts() {
  const plan = stats.videoPlan(videoRows(), null);
  const week = coach.thisWeek(today());
  const weekVideos = stats.videosIn(state.videos, week);
  const won = state.subjects.filter((x) => x.firstRead).length;
  return [`${plural(plan.watched, 'video')} watched`, won ? `${plural(won, 'subject')} finished` : '', weekVideos ? `${plural(weekVideos, 'video')} this week` : '',
    stats.totalMinutes(state.sessions) ? `${fmt(stats.totalMinutes(state.sessions))} studied` : ''].filter(Boolean).join(', ') + '.';
}

/** The timer, with a promise that five minutes are enough. */
async function startFive(subjectId = null) {
  if (subjectId) await remember('pick', { subjectId, bookId: null, topicId: null });
  if (!state.meta.timer) await change(store.startTimer);
  location.hash = '#/today';
  window.scrollTo(0, 0);
}
function fiveText() {
  const done = Math.floor(elapsedMs() / 60000);
  if (done < 5) return `Only five minutes. ${plural(5 - done, 'minute')} to go, then you choose.`;
  if (done < 10) return 'Five minutes done. The hard part is behind you. Stop, or stay for the rest of the video.';
  return 'You stayed. Finish the video, then count it below.';
}

const fiveButton = (label = 'Start with 5 minutes', subjectId = null) => h('button', { type: 'button', class: 'btn primary', 'data-key': 'five', onClick: () => startFive(subjectId) }, label);

/** Progress first. A card that needs an answer now (morning, target met, bedtime) goes above it. */
function topSections(left) {
  const card = coachSection();
  return card && ['wake', 'credit', 'plan', 'sleep'].some((kind) => card.classList.contains(kind)) ? [card, videoSection(left)] : [videoSection(left), card];
}

function coachSection() {
  const day = today();
  const now = care();
  const hour = hourNow();
  const done = videosToday();
  const left = leftRows().reduce((sum, r) => sum + r.left, 0);
  if (!left && stats.videoPlan(videoRows(), null).known) return null;
  const night = hour < 4;
  const planDay = night ? day : stats.addDays(day, 1);
  const kind = coach.cardFor({ hour, running: false, wake: now.wake, wokeToday: Boolean(now.wake?.log[day]), done, goal: now.goal, credited: now.credited === day, planned: now.plan?.day === planDay });
  const seed = dayNumber();
  const planned = now.plan?.day === day && !night ? store.findSubject(now.plan.subjectId) : null;
  const planText = planned && !done ? h('p', { class: 'plan-line' }, `Your plan from last night: ${now.plan.cue.replace(/^(After|When) I/, (m) => m.toLowerCase().replace(' i', ' I')).replace(/^After/, 'after')}, ${planned.name}.`) : null;
  const box = (title, ...rest) => h('section', { class: `coach ${kind}`, 'aria-label': 'Coach' },
    h('button', { type: 'button', class: 'mascot', 'aria-label': 'Get a cheer', onClick: (e) => cheer(e.currentTarget) }, drawing(sweet(seed, true, '', season() ? 'winter' : ''), '0 -10 100 110', { class: 'sweet awake' })),
    h('h2', null, title), h('div', { class: 'coach-body' }, rest));

  if (kind === 'wake') {
    return box('Good morning. Are you up?', planText, h('p', null, `Planned: ${now.wake.now}. Tap when both feet are on the floor.`),
      h('button', { type: 'button', class: 'btn primary', 'data-key': 'awake', onClick: wakeUp }, 'I am up'));
  }
  if (kind === 'credit') {
    return box(`${plural(done, 'video')}. Target met.`, h('p', null, coach.fill(coach.pick(coach.CREDIT_LINES, seed), { done })), winForm(coach.pick(coach.WIN_PROMPTS, seed), true));
  }
  if (kind === 'plan') return box('Decide tomorrow now, then sleep', h('p', null, 'A decided morning starts by itself. One line is enough.'), planForm(planDay));
  if (kind === 'sleep') {
    const subject = store.findSubject(now.plan.subjectId);
    return box('Good night', h('p', null, `${now.plan.cue}, I open ${subject?.name || 'the first video'}.`), h('p', null, coach.pick(coach.SLEEP_LINES, seed)));
  }
  if (kind === 'extra') return box('Anything more is a bonus', h('p', null, coach.pick(coach.PUSH.done, seed)), fiveButton('One extra: 5 minutes'));

  if (reply?.day === day) {
    const [, action] = coach.ANSWERS[reply.index];
    const quiet = leftRows().filter((r) => r.left && !doneOf(r.subject)).sort((a, b) => a.left - b.left)[0]?.subject;
    return box(coach.ANSWERS[reply.index][0], h('p', null, reply.text),
      action === 'new' && quiet ? h('a', { class: 'btn primary', 'data-key': 'first-look', href: `#/subject/${quiet.id}` }, `Take a first look at ${quiet.name}`)
        : action === 'proof' ? [h('p', { class: 'small' }, 'If this feeling stays most days, tell someone you trust, or a doctor. That is care, not weakness.'), h('div', { class: 'btn-row' }, fiveButton(), h('a', { class: 'btn', href: '#/jewels' }, 'Read my wins'))]
          : action === 'plan' ? h('div', { class: 'btn-row' }, fiveButton(), h('a', { class: 'btn', href: '#/stats' }, 'See my forecast')) : fiveButton(),
      h('button', { type: 'button', class: 'link', 'data-key': 'other', onClick: () => { reply = null; render(); } }, 'Something else'));
  }
  return box(coach.pick(coach.QUESTIONS, seed), planText, planned && !done ? fiveButton(`Open ${planned.name}: 5 minutes`, planned.id) : null,
    h('div', { class: 'answers' }, coach.ANSWERS.map(([label, , replies], index) => h('button', { type: 'button', class: 'btn', 'data-key': `answer-${index}`,
      onClick: () => { reply = { day, index, text: coach.fill(any(replies), { facts: facts() }) }; render(); } }, label))));
}

/** A win in your own words. credit: also closes today's target card. */
function winForm(prompt, credit = false) {
  const input = h('input', { type: 'text', maxlength: coach.MAX_WIN_LENGTH, 'aria-label': prompt, placeholder: 'One line is enough', autocomplete: 'off' });
  const save = async (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text && !credit) { input.focus(); return; }
    const done = videosToday();
    const wins = [...care().wins, ...(credit ? [{ date: today(), text: `Met the target: ${plural(done, 'video')}`, auto: true }] : []), ...(text ? [{ date: today(), text, auto: false }] : [])];
    if (await change(() => saveCare({ wins, ...(credit ? { credited: today() } : {}) }), credit ? 'Saved under Wins. It is yours.' : 'Win saved')) sprinkle(40);
  };
  return h('form', { class: 'win-form', novalidate: true, onSubmit: save }, h('label', null, prompt, input), h('button', { type: 'submit', class: 'btn primary', 'data-key': 'save-win' }, credit ? 'I take the credit' : 'Save this win'));
}

function planForm(day) {
  const open = leftRows().filter((r) => r.left).sort((a, b) => a.left - b.left).map((r) => [r.subject.id, r.subject.name]);
  const cue = select(coach.CUES.map((c) => [c, c]), coach.CUES[0]);
  const subject = select(open.length ? open : state.subjects.map((x) => [x.id, x.name]), currentPick().subjectId || open[0]?.[0] || '');
  return h('form', { novalidate: true, onSubmit: (event) => { event.preventDefault(); change(() => saveCare({ plan: { day, cue: cue.value, subjectId: subject.value } }), 'Plan set. Tomorrow has a first step.'); } },
    field('When', cue), field('I will open', subject), h('button', { type: 'submit', class: 'btn primary', 'data-key': 'save-plan' }, 'That is my plan'));
}

/* ================= Mornings ================= */

async function wakeUp() {
  const now = care();
  const result = coach.logWake(now.wake, today(), stats.toTimeKey(new Date()));
  const late = result.late > coach.WAKE_SLACK;
  const text = late ? coach.fill(any(coach.LATE_LINES), { late: result.late }) : any(coach.EARLY_LINES);
  await change(() => saveCare({ wake: result.wake }), result.moved ? `Three on-time mornings. New target: ${result.wake.now}.` : text);
}

function editMornings() {
  const { wake } = care();
  const usual = h('input', { type: 'time', value: wake?.now || '' });
  const aim = h('input', { type: 'time', value: wake?.aim || '' });
  const first = field('Wake-up time now', usual, 'Your real one, not the dream one.');
  const second = field('Time to reach', aim, 'The target moves 15 minutes earlier after three on-time mornings.');
  openDialog({ title: 'My mornings', body: [first, second, h('p', { class: 'small muted' }, 'This app cannot ring when it is closed. Set the same time in the phone\'s own alarm, and keep the phone away from the bed.')], submitLabel: 'Save mornings',
    submit: () => {
      first.showError(usual.value ? '' : 'Enter a time.');
      second.showError(!aim.value ? 'Enter a time.' : usual.value && aim.value > usual.value ? 'This cannot be later than the time now.' : '');
      if (!usual.value || !aim.value || aim.value > usual.value) return false;
      return change(() => saveCare({ wake: { now: usual.value, aim: aim.value, since: today(), log: wake?.log || {} } }), 'Mornings saved');
    } });
}

function morningSection() {
  const { wake } = care();
  const button = h('button', { type: 'button', class: 'btn', 'data-key': 'mornings', onClick: editMornings }, wake ? 'Change times' : 'Set my mornings');
  if (!wake) return h('section', { class: 'section' }, h('h2', null, 'Mornings'), h('p', null, 'Wake up a little earlier, 15 minutes at a time. No heroics.'), h('div', { class: 'btn-row' }, button));
  const days = Array.from({ length: 7 }, (_, i) => stats.addDays(today(), i - 6));
  return h('section', { class: 'section mornings' }, h('h2', null, 'Mornings'),
    h('p', null, h('b', null, `Up at ${wake.now}`), `, so lights out by ${coach.lightsOut(wake.now)}.`),
    h('p', { class: 'small muted' }, wake.now > wake.aim ? `On the way to ${wake.aim}. Three on-time mornings move it 15 minutes earlier. Open the curtains as soon as you are up.` : 'You are at your target. Keep it on Sundays too.'),
    h('ol', { class: 'week' }, days.map((d) => h('li', { class: wake.log[d] ? 'hit' : null }, h('span', null, new Intl.DateTimeFormat('en-GB', { weekday: 'narrow' }).format(new Date(`${d}T12:00:00`))), h('b', null, wake.log[d] || '-')))),
    h('div', { class: 'btn-row' }, button));
}

/* ================= Plan and forecast ================= */

const shortDate = (key) => dateLabel(key, { weekday: false });
const forecastNow = () => coach.forecast({ videos: state.videos, left: leftRows().reduce((sum, r) => sum + r.left, 0), today: today(), start: START_DATE });

/** One or two plain sentences for a forecast. */
function forecastText(f) {
  if (f.state === 'done') return ['All videos are finished.'];
  if (f.state === 'still') return ['No videos were counted in the last days, so there is no end date yet. One video today brings it back.'];
  if (f.state !== 'ready') return [`Your forecast needs ${coach.MIN_DAYS} full days of counting. ${plural(coach.MIN_DAYS - f.days, 'day')} to go.`];
  return [`At your real pace, ${f.rate.toFixed(1)} a day, the videos end around ${shortDate(f.end)}.`, f.early === f.late ? '' : `Likely between ${shortDate(f.early)} and ${shortDate(f.late)}, if nothing changes.`];
}

/** What to do about it: the comparison that makes one more video worth it. */
function advice(f, left) {
  const { goal } = care();
  const end = coach.planEnd(left, goal, videosToday(), today());
  const exam = state.meta.examDate;
  if (exam && end >= exam) return `At ${goal} a day the videos end ${shortDate(end)}, after the exam. Raise the target.`;
  if (f.state === 'ready' && f.rate < goal - 0.25) {
    const saved = stats.daysBetween(end, f.end);
    if (saved > 0) return `Keep the target of ${goal} and you finish ${shortDate(end)}, ${plural(saved, 'day')} sooner. The gap is ${(goal - f.rate).toFixed(1)} a day.`;
  }
  const up = f.state === 'ready' ? coach.nextGoal(f.rate, goal) : goal;
  if (up > goal) return `You are beating your target. Move it to ${up} a day and finish ${shortDate(coach.planEnd(left, up, videosToday(), today()))}.`;
  if (goal >= 6) return `At ${goal} a day you finish ${shortDate(end)}. Protect your sleep and keep going.`;
  const sooner = coach.planEnd(left, goal + 1, videosToday(), today());
  return `One more a day would end them ${plural(stats.daysBetween(sooner, end), 'day')} sooner, on ${shortDate(sooner)}.`;
}

function editGoal() {
  const left = leftRows().reduce((sum, r) => sum + r.left, 0);
  const now = care().goal;
  const inputs = coach.GOALS.map((g) => h('input', { type: 'radio', name: 'goal', value: String(g), checked: g === now }));
  openDialog({ title: 'Videos a day', body: [h('p', null, 'Choose a number you can also do on a bad day. You can always do more.'),
    h('div', { class: 'goals' }, coach.GOALS.map((g, i) => h('label', null, inputs[i], h('b', null, String(g)), h('span', null, left ? `ends ${dateLabel(coach.planEnd(left, g, videosToday(), today()), { weekday: false, year: true })}` : ''))))],
  submitLabel: 'Set target', submit: () => change(() => saveCare({ goal: Number(inputs.find((x) => x.checked).value) }), 'Target set') });
}

/** Three subjects nearest to the finish. */
function nextSection() {
  const rows = leftRows().filter((r) => r.left).sort((a, b) => a.left - b.left).slice(0, 3);
  if (!rows.length) return null;
  return h('section', { class: 'section' }, h('h2', null, 'Finish these next'), h('p', { class: 'small muted' }, 'Closest to the finish. Each one wins a jewel.'),
    h('ul', { class: 'list next' }, rows.map(({ subject, left }) => h('li', null,
      h('a', { href: `#/subject/${subject.id}` }, sweetOf(subject), h('span', null, h('b', null, subject.name), h('span', { class: 'small muted' }, `${plural(left, 'video')} left, wins ${pieceOf(subject).name}`))),
      h('button', { type: 'button', class: 'btn', 'data-key': `next-${subject.id}`, 'aria-label': `Add one ${subject.name} video`, onClick: () => addVideo(subject.id, 1) }, '+1')))),
    h('p', { class: 'small muted tip' }, `Study tip: ${studyLine(dayNumber(), stats.daysLeft(state.meta.examDate, today()), !state.mcqs.length)}`));
}

/** Videos left: solid line for the past, dashed for the forecast, a mark for the exam. */
function forecastSection() {
  const plan = stats.videoPlan(videoRows(), null);
  if (!plan.known) return null;
  const day = today();
  const f = forecastNow();
  const { goal } = care();
  const count = goal * 7;
  const list = coach.weekPlan(leftRows(), count);
  const hours = coach.bestHours(state.sessions);
  const from = [state.videos.map((v) => v.date).sort()[0] || START_DATE, START_DATE].sort()[0];
  const counts = coach.dailyVideos(state.videos, from, day);
  const goalEnd = coach.planEnd(plan.left, goal, videosToday(), day);
  const last = [goalEnd, f.state === 'ready' ? f.end : goalEnd].sort()[1];
  const span = Math.max(1, stats.daysBetween(from, last));
  const x = (d) => 34 + (Math.min(span, stats.daysBetween(from, d)) / span) * 286;
  const y = (n) => 14 + (1 - n / plan.total) * 120;
  let left = plan.left + counts.reduce((a, b) => a + b, 0);
  const points = [[from, left], ...counts.map((c, i) => [stats.addDays(from, i), left -= c])];
  const text = (tx, ty, value, anchor = 'start') => s('text', { x: tx, y: ty, 'text-anchor': anchor }, value);
  const weeks = [3, 2, 1, 0].map((n) => { const a = stats.addDays(stats.weekStart(day), -7 * n); return [a, stats.videosIn(state.videos, { from: a, to: stats.addDays(a, 6) })]; }).filter(([a]) => stats.addDays(a, 6) >= from);
  return h('section', { class: 'section forecast' }, h('h2', null, 'When will the videos end?'),
    h('p', { class: 'big' }, f.state === 'ready' ? `Around ${dateLabel(f.end, { weekday: false, year: true })}` : f.state === 'done' ? 'Finished!' : 'Still learning your pace'),
    forecastText(f).filter(Boolean).map((line) => h('p', null, line)),
    plan.left ? h('p', { class: 'small muted' }, 'It learns from the videos you count here. A day with no count is read as zero, so count each video on its day.') : null,
    plan.left ? h('p', { class: 'advice' }, advice(f, plan.left)) : null,
    h('div', { class: 'chart' }, h('div', { class: 'keys small' }, h('span', { class: 'k-real' }, 'Videos left'), f.state === 'ready' ? h('span', { class: 'k-pace' }, 'Your pace') : null, plan.left ? h('span', { class: 'k-goal' }, `${goal} a day`) : null),
      s('svg', { viewBox: '0 0 330 158', role: 'img', 'aria-label': `Videos left: ${plan.left} of ${plan.total}. With ${goal} a day they end ${shortDate(goalEnd)}.${f.state === 'ready' ? ` At the present pace they end ${shortDate(f.end)}.` : ''}` },
        [0, 0.5, 1].map((k) => s('line', { class: 'grid', x1: 34, x2: 320, y1: y(plan.total * k), y2: y(plan.total * k) })), [0, 0.5, 1].map((k) => text(28, y(plan.total * k) + 4, String(Math.round(plan.total * k)), 'end')),
        plan.left ? s('path', { class: 'goal-line', d: `M${x(day)} ${y(plan.left)}L${x(goalEnd)} ${y(0)}` }) : null,
        f.state === 'ready' ? s('path', { class: 'pace-line', d: `M${x(day)} ${y(plan.left)}L${x(f.end)} ${y(0)}` }) : null,
        s('path', { class: 'real-line', d: points.map(([d, n], i) => `${i ? 'L' : 'M'}${x(d).toFixed(1)} ${y(n).toFixed(1)}`).join('') }), s('circle', { class: 'now', cx: x(day), cy: y(plan.left), r: 5 }),
        text(34, 154, shortDate(from)), text(320, 154, shortDate(last), 'end'))),
    list.length ? [h('h3', { class: 'sub' }, `Next 7 days: ${plural(Math.min(count, plan.left), 'video')}`),
      h('ul', { class: 'list' }, list.map((r) => h('li', { class: 'week-row' }, h('span', null, r.subject.name), h('b', null, `${plural(r.take, 'video')}${r.finishes ? ', finishes it' : ''}`)))),
      h('p', { class: 'small muted' }, 'A suggestion, nearest finish first. Any order is fine.')] : null,
    weeks.length > 1 ? [h('h3', { class: 'sub' }, 'Week by week'), h('ul', { class: 'list' }, weeks.map(([a, n]) => h('li', { class: 'week-row' }, h('span', null, `Week of ${shortDate(a)}`), h('b', null, plural(n, 'video')))))] : null,
    hours ? h('p', null, `Most of your timed study starts between ${hours.from} and ${hours.to}. Put the hardest video there.`) : null);
}

/* ================= First look at a new subject ================= */

function firstLook(subject) {
  const { brave } = care();
  const mine = brave[subject.id];
  const done = doneOf(subject);
  const save = (patch, message = null) => change(() => saveCare({ brave: { ...care().brave, [subject.id]: { before: null, after: null, step: 0, ...mine, ...patch } } }), message);
  const rate = (name, value, onPick) => h('div', { class: 'looks', role: 'group', 'aria-label': name }, LOOKS.map((label, i) => h('button', { type: 'button', 'aria-pressed': String(value === i + 1), 'data-key': `look-${i + 1}`, onClick: () => onPick(i + 1) }, label)));
  if (!done && !subject.firstRead) {
    return h('section', { class: 'coach first-look' }, h('h2', null, 'First look, three small steps'), h('p', null, 'How does this subject look from outside?'), rate('How it looks', mine?.before, (n) => save({ before: n })),
      mine?.before ? h('ol', { class: 'steps-list' }, coach.FIRST_LOOK.map((text, i) => h('li', null, h('button', { type: 'button', 'aria-pressed': String(mine.step > i), 'data-key': `step-${i}`,
        onClick: () => (i === 2 && mine.step <= 2 ? addVideo(subject.id, 1) : save({ step: mine.step > i ? i : i + 1 })) }, text)))) : null);
  }
  if (mine && !mine.after) {
    return h('section', { class: 'coach first-look' }, h('h2', null, 'You did the scary thing'), h('p', null, `Before: ${LOOKS[mine.before - 1].toLowerCase()}. How was it really?`), rate('How it was', null, async (n) => {
      const line = n < mine.before ? 'It looked worse than it was. Remember that next time.' : n === mine.before ? 'It was as hard as it looked, and you still did it.' : 'It was harder than it looked, and you still did it. That is courage.';
      const wins = [...care().wins, { date: today(), text: `Started ${subject.name}, which looked ${LOOKS[mine.before - 1].toLowerCase()}`, auto: true }];
      if (await change(() => saveCare({ wins, brave: { ...care().brave, [subject.id]: { ...mine, after: n } } }), line)) sprinkle(40);
    }));
  }
  return null;
}

/* ================= Wins ================= */

function winsSection() {
  const now = care();
  const plan = stats.videoPlan(videoRows(), null);
  const week = coach.thisWeek(today());
  const shown = stats.activeDays(state.sessions, otherDays()).filter((d) => d >= week.from && d <= week.to).length;
  const brave = coach.braveCount(now.brave);
  const card = (value, label) => h('li', null, h('b', null, value), h('span', { class: 'small' }, label));
  return [h('section', { class: 'proof' }, h('h2', null, 'The record'), h('p', { class: 'small' }, 'Not opinions. You did all of this.'),
    h('ul', null, card(String(plan.watched), 'videos watched'), card(String(state.subjects.filter((x) => x.firstRead).length), 'subjects finished'), card(String(stats.videosIn(state.videos, week)), 'videos this week'), card(`${shown} of ${stats.daysBetween(week.from, week.to) + 1}`, 'days shown up this week')),
    brave.rated ? h('p', null, `${brave.easier} of ${plural(brave.rated, 'new subject')} turned out easier than they looked.`) : null),
  h('section', { class: 'section' }, h('h2', null, 'My wins'), winForm(coach.pick(coach.WIN_PROMPTS, dayNumber())),
    now.wins.length ? h('ul', { class: 'list wins' }, now.wins.map((win, index) => ({ win, index })).reverse().slice(0, 40).map(({ win, index }) => h('li', null, h('span', null, h('b', null, win.text), h('span', { class: 'small muted' }, dateLabel(win.date))),
      h('button', { type: 'button', class: 'remove', 'aria-label': `Delete win: ${win.text}`, onClick: () => change(() => saveCare({ wins: care().wins.filter((_, i) => i !== index) }), 'Win deleted') }, icon('close'))))) : h('p', { class: 'small muted' }, 'Small ones belong here too. Especially small ones.'))];
}

const otherDays = () => [...state.videos, ...state.mcqs, ...state.mocks].map((x) => x.date);

/** The sweet wiggles and says something kind. */
function cheer(button) {
  toast(any(CHEERS));
  button.classList.remove('wiggle');
  void button.offsetWidth; // restart the animation
  button.classList.add('wiggle');
}

const videoRows = () => state.subjects.map((x) => ({ total: x.videosTotal, done: doneOf(x) }));

async function addVideo(subjectId, step) {
  reply = null; // a video was counted: ask afresh
  const before = store.findSubject(subjectId);
  const wasAsleep = !doneOf(before) && !before.firstRead;
  const ok = await change(() => store.countVideo(subjectId, step, today()), () => {
    const now = store.findSubject(subjectId);
    if (step < 0) return 'One video taken back';
    if (now.firstRead && !before.firstRead) return `${now.name} finished! You won: ${pieceOf(now).name}.`;
    if (videosToday() === care().goal) return `Target met: ${plural(care().goal, 'video')}. Take the credit.`;
    return wasAsleep ? `${now.name} woke up! ${any(coach.VIDEO_CHEERS)}` : any(coach.VIDEO_CHEERS);
  });
  const now = store.findSubject(subjectId);
  if (ok && step > 0 && videosToday() === care().goal && (!location.hash || location.hash === '#/today')) window.scrollTo(0, 0);
  if (ok && step > 0) sprinkle(now.firstRead && !before.firstRead ? 60 : 16);
}

const score = () => stats.points({
  videos: videoRows().reduce((sum, r) => sum + r.done, 0),
  minutes: stats.totalMinutes(state.sessions),
  crowns: state.subjects.filter((x) => x.firstRead).length,
  revisions: state.subjects.reduce((sum, x) => sum + x.revisions.length, 0),
  mcqs: stats.mcqSummary(state.mcqs).attempted,
});
const levelName = (level) => LEVEL_NAMES[Math.min(level, LEVEL_NAMES.length) - 1];

function levelSection() {
  const total = score();
  const now = stats.levelFor(total);
  return h('section', { class: 'level', 'aria-label': 'Level' },
    h('b', { class: 'badge' }, String(now.level)),
    h('div', null,
      h('div', { class: 'top' }, h('b', null, levelName(now.level)), h('span', null, plural(total, 'point'))),
      progressBar(now.percent, 'Progress to the next level'),
      h('p', { class: 'small muted' }, `${plural(now.left, 'point')} to ${levelName(now.level + 1)}`)));
}

/* ================= Jewellery box ================= */

const jewelIndex = (subject) => Math.max(0, state.subjects.findIndex((x) => x.id === subject.id)) % PIECES.length;
const pieceOf = (subject) => PIECES[jewelIndex(subject)];
const rounds = () => stats.gameRounds({ videos: state.videos.reduce((sum, v) => sum + v.count, 0),
  minutes: stats.totalMinutes(state.sessions), game: state.meta.game, today: today() });

/** On Today: the nearest jewel, and the candy game. */
function treatSection() {
  const next = stats.nearestFinish(state.subjects.map((subject) => ({ subject, done: doneOf(subject) })));
  const { ready } = rounds();
  return h('section', { class: 'treats' },
    h('a', { href: '#/jewels', class: 'treat jewel' },
      drawing(next ? jewel(jewelIndex(next.subject)) : jewel(5), '0 0 100 100'),
      h('b', null, next ? pieceOf(next.subject).name : 'Jewellery box'),
      h('span', { class: 'small' }, next ? `${plural(next.left, 'more video')} of ${next.subject.name}` : 'See your pieces')),
    h('a', { href: '#/play', class: 'treat candy' },
      drawing(gemToken(1), '0 0 100 100'), h('b', null, 'Sweet Swap'),
      h('span', { class: 'small' }, ready ? `${plural(ready, 'round')} ready` : 'Study to earn a round')));
}

function jewelsView() {
  const plan = stats.videoPlan(videoRows(), null);
  const strand = stats.pearls(plan.done, plan.total);
  const won = state.subjects.filter((x) => x.firstRead);
  const order = [...state.subjects].sort((a, b) => Boolean(b.firstRead) - Boolean(a.firstRead));
  return [
    h('header', { class: 'head' }, h('h1', null, 'Wins')),
    winsSection(),
    h('div', { class: 'head section' }, h('h2', null, 'Jewellery box'),
      h('div', { class: 'total' }, h('strong', null, `${won.length} of ${state.subjects.length}`), h('span', { class: 'small muted' }, 'pieces won'))),
    strand.total ? h('section', { class: 'velvet' },
      drawing(pearlStrand(strand.filled, strand.total), '0 0 300 110', {}, `${strand.filled} of ${strand.total} pearls`),
      h('p', null, h('b', null, `${strand.filled} of ${strand.total} pearls strung`)),
      h('p', { class: 'small' }, strand.filled < strand.total ? `Every 5 videos add a pearl. ${plural(Math.min(plan.left, 5 - (plan.done % 5)), 'video')} to the next one.` : 'The necklace is complete!')) : null,
    state.meta.giftOn ? h('section', { class: 'velvet present' }, drawing(snowflake(), '0 0 100 100'),
      h('div', null, h('b', null, 'Snowflake pendant'), h('p', { class: 'small' }, `A gift, ${dateLabel(state.meta.giftOn, { weekday: false, year: true })}`))) : null,
    state.subjects.length ? h('ul', { class: 'cards box' }, order.map((subject) => {
      const left = subject.videosTotal ? Math.max(0, subject.videosTotal - doneOf(subject)) : null;
      return h('li', { class: `card c${jewelIndex(subject) % 6}${subject.firstRead ? '' : ' locked'}` },
        h('a', { href: `#/subject/${subject.id}` }, drawing(jewel(jewelIndex(subject)), '0 0 100 100', { class: 'sweet' }),
          h('b', null, pieceOf(subject).name),
          h('span', { class: 'small' }, subject.firstRead ? `Won with ${subject.name}` : left === null ? `Finish ${subject.name}` : `${subject.name}: ${plural(left, 'video')} left`)));
    })) : empty('No subjects yet.', h('a', { class: 'btn primary', href: '#/subjects' }, 'Open Subjects')),
  ];
}

/* ================= Sweet Swap: a small candy game ================= */

const TOKENS = [() => gemToken(0), () => sweet(0, true), () => gemToken(1), () => sweet(42, true), () => gemToken(2), () => sweet(4, true)];
const TOKEN_NAMES = ['diamond', 'truffle', 'ruby', 'toffee', 'emerald', 'cupcake'];
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });
let round = null; // { board, moves, score, selected, popping, busy, over }

async function startRound() {
  if (!rounds().ready) return;
  const old = state.meta.game;
  const day = today();
  const playedToday = (old?.day === day ? old.playedToday : 0) + 1;
  round = { board: game.createBoard(), moves: game.MOVES, score: 0, selected: null, popping: [], busy: false, over: false };
  await change(() => store.setMeta('game', { played: (old?.played || 0) + 1, best: old?.best || 0, day, playedToday }));
}

function drawBoard() {
  const box = document.getElementById('board');
  if (!box || !round) return;
  const focus = box.contains(document.activeElement) ? Number(document.activeElement.dataset.cell) : null;
  const popping = new Set(round.popping);
  box.replaceChildren(...round.board.map((kind, i) => h('button', {
    type: 'button', class: `cell k${kind}${popping.has(i) ? ' pop' : ''}`, 'data-cell': i, 'aria-pressed': String(round.selected === i),
    'aria-label': `${TOKEN_NAMES[kind]}, row ${Math.floor(i / game.COLS) + 1}, column ${(i % game.COLS) + 1}`, onClick: () => tapCell(i),
  }, drawing(TOKENS[kind](), '0 0 100 100'))));
  if (focus !== null) box.children[focus]?.focus({ preventScroll: true });
  document.getElementById('game-score').textContent = String(round.score);
  document.getElementById('game-moves').textContent = String(round.moves);
}

let swiped = false;
function tapCell(i) {
  if (swiped) { swiped = false; return; }
  if (!round || round.busy || round.over) return;
  const from = round.selected;
  if (from !== null && from !== i && game.areNeighbours(from, i)) { swapCells(from, i); return; }
  round.selected = from === i ? null : i;
  drawBoard();
}

async function swapCells(a, b) {
  const now = round;
  if (now.busy || now.over) return;
  now.selected = null;
  const next = game.trySwap(now.board, a, b);
  if (!next) {
    drawBoard();
    for (const i of [a, b]) document.getElementById('board')?.children[i]?.classList.add('no');
    return;
  }
  now.busy = true;
  now.board = next;
  now.moves -= 1;
  for (let chain = 1; ; chain += 1) {
    const matches = game.findMatches(now.board);
    if (!matches.length) break;
    now.popping = matches;
    now.score += game.scoreFor(matches.length, chain);
    drawBoard();
    await pause(260);
    now.board = game.collapse(now.board, matches);
    now.popping = [];
    drawBoard();
    await pause(180);
  }
  if (!game.hasMove(now.board)) now.board = game.shuffle(now.board);
  now.busy = false;
  if (now.moves > 0) { drawBoard(); return; }
  now.over = true;
  const saved = state.meta.game;
  now.record = now.score > (saved?.best || 0);
  if (now.record) await remember('game', { ...saved, best: now.score });
  if (location.hash === '#/play') { render(); sprinkle(40); }
}

function playView() {
  const { ready } = rounds();
  const best = state.meta.game?.best || 0;
  const back = h('a', { class: 'back', href: '#/today' }, icon('back'), 'Today');
  const playing = round && !round.over;
  if (!playing) {
    return [back, h('header', { class: 'head' }, h('h1', null, 'Sweet Swap')),
      h('section', { class: 'velvet lobby' },
        h('div', { class: 'tokens' }, [0, 1, 2, 3, 4, 5].map((k) => drawing(TOKENS[k](), '0 0 100 100'))),
        round ? [h('p', { class: 'big' }, `${round.score} points`), h('p', null, round.record ? 'New best score! So shiny.' : `Best so far: ${best}`)]
          : h('p', null, 'Swap two neighbours to line up three or more. 15 moves a round.'),
        ready ? h('button', { type: 'button', class: 'btn', 'data-key': 'play', onClick: startRound }, round ? 'Play another round' : 'Play a round') : null,
        h('p', { class: 'small' }, ready ? `${plural(ready, 'round')} ready. Each video or 25 study minutes earns one, up to ${stats.ROUNDS_A_DAY} rounds a day.`
          : rounds().playedToday >= stats.ROUNDS_A_DAY ? 'That was the last round for today. Your sweets are resting.' : 'Watch a video or study 25 minutes to earn the next round.'),
        h('a', { class: 'btn', href: '#/subjects' }, 'Back to videos'))];
  }
  let start = null;
  const board = h('div', { id: 'board', class: 'board', role: 'group', 'aria-label': 'Game board',
    onPointerdown: (e) => {
      swiped = false;
      const cell = e.target.closest('.cell');
      start = cell ? { i: Number(cell.dataset.cell), x: e.clientX, y: e.clientY } : null;
      if (cell?.hasPointerCapture?.(e.pointerId)) cell.releasePointerCapture(e.pointerId);
    },
    onPointerup: (e) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      const to = start.i + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * game.COLS);
      swiped = true; // the click that may follow belongs to this swipe
      setTimeout(() => { swiped = false; }, 50);
      if (game.areNeighbours(start.i, to) && to >= 0 && to < game.COLS * game.ROWS) swapCells(start.i, to);
      start = null;
    } });
  requestAnimationFrame(drawBoard);
  return [back, h('header', { class: 'head' }, h('h1', null, 'Sweet Swap')),
    h('div', { class: 'score' }, h('p', null, h('b', { id: 'game-score' }, String(round.score)), ' points'), h('p', null, h('b', { id: 'game-moves' }, String(round.moves)), ' moves left')),
    board, h('p', { class: 'small muted' }, 'Swipe a sweet, or tap it and then its neighbour.')];
}

/** The big picture: a ring, today's target and the end date. */
function videoSection(left) {
  const plan = stats.videoPlan(videoRows(), left);
  const day = today();
  const done = videosToday();
  const { goal } = care();
  const subject = store.findSubject(currentPick().subjectId);
  const full = subject?.videosTotal && doneOf(subject) >= subject.videosTotal;
  const numbers = h('button', { type: 'button', class: 'btn', 'data-key': 'numbers', onClick: () => openVideoNumbers() }, plan.known ? 'Edit numbers' : 'Add my videos');
  if (!plan.known) return h('section', { class: 'videos' }, h('h2', null, 'Revision videos'), h('p', null, 'Tell me how many World of Revision videos are done and pending. Then watch the ring fill.'), h('div', { class: 'btn-row' }, numbers));
  const f = forecastNow();
  const round = 2 * Math.PI * 52;
  const firstDay = [START_DATE, ...state.videos.map((v) => v.date)].sort()[0];
  const days = Array.from({ length: 7 }, (_, i) => stats.addDays(day, i - 6));
  return h('section', { class: 'videos hero', 'aria-label': 'Revision videos' },
    h('div', { class: 'ring-row' },
      h('div', { class: 'ring' }, s('svg', { viewBox: '0 0 128 128', role: 'img', 'aria-label': `${plan.percent}% of the videos watched` },
        s('circle', { class: 'track', cx: 64, cy: 64, r: 52 }), s('circle', { class: 'value', cx: 64, cy: 64, r: 52, 'stroke-dasharray': `${(round * plan.done) / plan.total} ${round}`, transform: 'rotate(-90 64 64)' })), h('b', null, `${plan.percent}%`)),
      h('div', null, h('p', { class: 'big' }, plan.left ? `${plan.left} to go` : 'All done!'), h('p', { class: 'small muted' }, `${plan.done} of ${plan.total} watched`),
        plan.left ? h('p', null, `${goal} a day ends them `, h('b', null, shortDate(coach.planEnd(plan.left, goal, done, day)))) : h('p', null, 'Now revise and practise.'))),
    plan.left ? [h('div', { class: 'today-row' }, h('b', null, `Today: ${done} of ${goal}`), h('span', { class: 'dots', 'aria-hidden': 'true' }, Array.from({ length: Math.max(goal, Math.min(done, 8)) }, (_, i) => h('i', { class: i < done ? 'on' : null })))),
      h('p', { class: 'push' }, coach.pushLine({ hour: hourNow(), done, goal, seed: dayNumber() })),
      h('div', { class: 'btn-row' }, subject && !full ? h('button', { type: 'button', class: 'btn primary', 'data-key': 'plus-video', onClick: () => addVideo(subject.id, 1) }, `+1 ${subject.name} video`) : null,
        h('button', { type: 'button', class: 'btn', 'data-key': 'goal', onClick: editGoal }, 'Change target'))] : null,
    h('ol', { class: 'week', 'aria-label': 'Videos in the last 7 days' }, days.map((d) => { const n = stats.videosIn(state.videos, { from: d, to: d }); return h('li', { class: n >= goal ? 'hit' : n ? 'some' : null }, h('span', null, new Intl.DateTimeFormat('en-GB', { weekday: 'narrow' }).format(new Date(`${d}T12:00:00`))), h('b', null, d < firstDay ? '-' : String(n))); })),
    h('p', { class: 'small muted' }, forecastText(f)[0]),
    h('div', { class: 'links' }, h('a', { class: 'link', href: '#/stats' }, 'See the plan'), h('button', { type: 'button', class: 'link', 'data-key': 'numbers', onClick: () => openVideoNumbers() }, 'Edit numbers')));
}

/** Total and watched numbers, for one subject or all of them. */
function openVideoNumbers(only = null) {
  const list = only ? [only] : state.subjects;
  const rows = list.map((subject) => {
    const pending = numberBox(subject.videosTotal ? subject.videosTotal - doneOf(subject) : '', { maxlength: 4, 'aria-label': `${subject.name}, pending`, placeholder: '?' });
    const done = numberBox(doneOf(subject) || '', { maxlength: 4, 'aria-label': `${subject.name}, done`, placeholder: '0' });
    const error = h('p', { class: 'duration-error', role: 'alert', hidden: true });
    return { subject, pending, done, error, node: h('div', { class: 'numbers' }, h('span', null, subject.name), done, pending, error) };
  });
  openDialog({
    title: only ? `${only.name} videos` : 'Your videos',
    body: [h('p', { class: 'small muted' }, 'Look at World of Revision in the Marrow app. Type how many videos are done and how many are pending. Leave a subject empty if you do not know yet.'),
      h('div', { class: 'numbers heads', 'aria-hidden': 'true' }, h('span', null, 'Subject'), h('span', null, 'Done'), h('span', null, 'Pending')), rows.map((r) => r.node)],
    submitLabel: 'Save numbers',
    submit: () => {
      const values = rows.map((r) => {
        const done = r.done.value.trim() ? wholeNumber(r.done) : 0;
        const pending = r.pending.value.trim() ? wholeNumber(r.pending) : null;
        return { id: r.subject.id, done, total: pending === null || pending + done === 0 ? null : pending + done };
      });
      let first = null;
      values.forEach((v, i) => {
        const problem = store.videoNumbersError(v.total, v.done);
        rows[i].error.textContent = problem;
        rows[i].error.hidden = !problem;
        if (problem && !first) first = rows[i];
      });
      if (first) { first.done.focus(); return false; }
      const changed = values.filter((v) => { const x = store.findSubject(v.id); return x.videosTotal !== v.total || doneOf(x) !== v.done; });
      return changed.length ? change(() => store.saveVideoNumbers(changed, today()), 'Video numbers saved') : true;
    },
  });
}

/** Today's cups: chai and coffee in turn, one per 25 minutes of study. */
function cupsSection(minutes) {
  const cups = stats.cupsFor(minutes);
  const shown = Math.min(cups, 11);
  const toNext = Math.max(1, Math.ceil(stats.CUP_MINUTES - (minutes % stats.CUP_MINUTES)));
  return h('section', { class: 'section' },
    h('h2', null, 'Chai and coffee shelf'),
    h('div', { class: 'cups', role: 'img', 'aria-label': `${plural(cups, 'cup')} today` },
      Array.from({ length: shown }, (_, i) => drawing(cup(i % 2 ? 'coffee' : 'tea', 1, true), '0 0 100 100')),
      drawing(cup(cups % 2 ? 'coffee' : 'tea', (minutes % stats.CUP_MINUTES) / stats.CUP_MINUTES), '0 0 100 100', { class: 'filling' })),
    h('p', null, `${cups ? `${plural(cups, 'cup')} filled today. ` : ''}${plural(toNext, 'minute')} of study to fill the next one.`));
}

/** The jar only fills. A missed day never empties it. */
function jarSection(day) {
  const active = stats.activeDays(state.sessions, otherDays());
  const { full, inJar } = stats.jarCount(active.length, JAR_SIZE);
  const { current } = stats.streaks(state.sessions, day, otherDays());
  const line = !active.length ? 'Study or watch a video to drop in your first sweet.'
    : active.includes(day) ? "Today's sweet is in. Lovely work."
      : current ? 'Study a little today to add the next sweet.'
        : 'Welcome back. Your jar kept every sweet.';
  return h('section', { class: 'section jar' },
    drawing(jar(inJar), '0 0 120 128', {}, `Jar with ${inJar} of ${JAR_SIZE} sweets`),
    h('div', null,
      h('h2', null, 'Study jar'),
      h('p', { class: 'big' }, `${inJar} of ${JAR_SIZE}`),
      h('p', null, line),
      h('p', { class: 'small muted' }, [current > 1 ? `${plural(current, 'day')} in a row.` : '', full ? `${plural(full, 'jar')} filled.` : ''].filter(Boolean).join(' '))));
}

function editExamDate() {
  const input = h('input', { type: 'date', value: state.meta.examDate || '' });
  const wrap = field('Exam date', input, 'Preset: 22 May 2027, a tentative date. Check aiimsexams.ac.in and change it if needed. Clear the box to remove the countdown.');
  openDialog({
    title: 'INI-CET date',
    body: [wrap],
    submitLabel: 'Save date',
    submit: () => {
      if (input.validity.badInput) { wrap.showError('Enter a valid date.'); return false; }
      return change(() => store.saveExamDate(input.value), input.value ? 'Exam date saved' : 'Countdown removed');
    },
  });
}

function confirmDiscard() {
  openDialog({
    title: 'Discard this timer?',
    body: h('p', null, `${fmt(elapsedMs() / 60000)} will not be saved.`),
    submitLabel: 'Discard timer',
    danger: true,
    submit: () => change(store.discardTimer, 'Timer discarded'),
  });
}

/* ================= All sessions ================= */

let sessionLimit = 100;

function sessionsView() {
  const shown = state.sessions.slice(0, sessionLimit);
  const days = new Map();
  for (const x of shown) days.set(x.date, [...(days.get(x.date) || []), x]);
  return [
    h('a', { class: 'back', href: '#/today' }, icon('back'), 'Today'),
    h('header', { class: 'head' },
      h('div', null, h('h1', null, 'All sessions'), h('p', { class: 'muted' }, 'Tap a session to edit or delete it.')),
      h('button', { type: 'button', class: 'btn', onClick: () => openSessionForm(null) }, 'Log')),
    shown.length ? [...days].map(([day, list]) => h('section', null,
      h('div', { class: 'day' }, h('h3', null, dateLabel(day)),
        h('span', { class: 'muted' }, fmt(list.reduce((a, x) => a + x.minutes, 0)))),
      h('ul', { class: 'list' }, list.map(sessionRow))))
      : empty('No sessions yet. Log your first one.',
        h('button', { type: 'button', class: 'btn primary', onClick: () => openSessionForm(null) }, 'Log a session')),
    state.sessions.length > sessionLimit ? h('p', { class: 'section' },
      h('button', { type: 'button', class: 'btn wide', onClick: () => { sessionLimit += 100; render(); } }, 'Show older sessions')) : null,
  ];
}

/* ================= Subjects ================= */

function addSubject() {
  namePrompt({ title: 'Add subject', label: 'Subject name', submitLabel: 'Add subject',
    save: (name) => store.saveSubject(null, name), message: 'Subject added' });
}

function editSubject(subject) {
  namePrompt({ title: 'Edit subject', label: 'Subject name', value: subject.name,
    save: (name) => store.saveSubject(subject.id, name), message: 'Subject saved',
    extras: [['Delete subject', () => confirmDeleteSubject(subject), 'danger']] });
}

function confirmDeleteSubject(subject) {
  const books = state.books.filter((b) => b.subjectId === subject.id).length;
  const topics = state.topics.filter((t) => t.subjectId === subject.id && !t.parentId).length;
  const sessions = state.sessions.filter((x) => x.subjectId === subject.id);
  const mcqs = stats.mcqSummary(state.mcqs.filter((x) => x.subjectId === subject.id)).attempted;
  const choice = sessions.length || mcqs ? select([
    ['keep', 'Keep them without the subject'],
    ['delete', 'Delete them too'],
  ], 'keep') : null;
  openDialog({
    title: `Delete ${subject.name}?`,
    body: [
      h('p', null, `This deletes ${plural(books, 'book')} and ${plural(topics, 'topic')}.`),
      choice ? field(`${fmt(stats.totalMinutes(sessions))} of study and ${plural(mcqs, 'MCQ')}`, choice) : null,
    ],
    submitLabel: 'Delete subject',
    danger: true,
    submit: () => change(() => store.deleteSubject(subject.id, { deleteSessions: choice?.value === 'delete' }), 'Subject deleted'),
  });
}

const progressText = (p, unit = 'topic') =>
  (p.total ? `${p.completed} of ${plural(p.total, unit)} completed` : `No ${unit}s yet`);

function progressRow(href, item, progress, extra) {
  return h('li', null, h('a', { class: 'row', href, 'data-key': href },
    h('div', { class: 'top' }, h('span', null, item.name), h('span', null, `${progress.percent}%`)),
    progressBar(progress.percent, `${item.name}, topics completed`),
    h('p', { class: 'small muted' }, [progressText(progress), extra].filter(Boolean).join(', '))));
}

/* ---------- Search ---------- */

const search = { route: '', text: '' };

/**
 * A search box above a screen's normal content. While there is text in the box,
 * matching topics replace the content. scope: { subjectId } or { bookId } or {}.
 */
function searchable(scope, label, content) {
  if (search.route !== location.hash) Object.assign(search, { route: location.hash, text: '' });
  const books = state.books.filter((b) => (scope.bookId ? b.id === scope.bookId
    : !scope.subjectId || b.subjectId === scope.subjectId));
  const topics = state.topics.filter((t) => (scope.bookId ? t.bookId === scope.bookId
    : !scope.subjectId || t.subjectId === scope.subjectId));
  if (!topics.length && !books.some((b) => b.chapters.length)) return content;

  const input = h('input', { type: 'search', value: search.text, placeholder: label, 'aria-label': label,
    autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search', 'data-key': 'search' });
  const clear = h('button', { type: 'button', class: 'clear', 'aria-label': 'Clear search' }, icon('close'));
  const summary = h('p', { class: 'small muted', role: 'status' });
  const normal = h('div', null, content);
  const results = h('div');

  const draw = () => {
    const active = Boolean(store.searchKey(search.text));
    clear.hidden = !search.text;
    normal.hidden = active;
    results.hidden = !active;
    summary.hidden = !active;
    if (!active) { results.replaceChildren(); return; }
    const groups = store.searchTopics(search.text, books, topics);
    const count = groups.reduce((n, g) => n + g.topics.filter((t) => !t.parentId).length, 0);
    summary.textContent = groups.length ? `${plural(count, 'topic')} found` : 'No match. Try fewer letters or another word.';
    results.replaceChildren(...groups.map((g) => {
      const place = [scope.bookId || scope.subjectId ? null : store.findSubject(g.subjectId)?.name,
        scope.bookId ? null : g.book?.name].filter(Boolean).join(', ');
      return h('section', { class: 'group' },
        h('h2', { class: 'found' }, g.chapter ? `${g.number}. ${g.chapter.name}` : g.book ? 'No chapter' : 'Topics without a book'),
        place ? h('p', { class: 'small muted' }, place) : null,
        g.topics.length ? topicList(g.topics) : h('p', { class: 'small muted' }, 'No topics in this chapter yet.'));
    }));
  };
  const set = (text) => { search.text = text; draw(); };
  input.addEventListener('input', () => set(input.value));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); }); // hides the keyboard
  clear.addEventListener('click', () => { input.value = ''; set(''); input.focus(); });
  draw();
  return [h('div', { class: 'search' }, input, clear), summary, results, normal];
}

const STAGE_NAMES = ['Not started', 'Videos done', 'Revision 1', 'Revision 2', 'Revision 3'];

/** Three hearts: one per revision. */
const hearts = (count) => s('svg', { viewBox: '0 0 66 20', class: 'hearts', 'aria-hidden': 'true' }, [0, 1, 2].map((i) =>
  s('path', { class: i < count ? 'on' : '', transform: `translate(${i * 22 + 1} 1)`,
    d: 'M10 17C3 12 1 9 1 5.500A4.500 4.500 0 0 1 10 4a4.500 4.500 0 0 1 9 1.500C19 9 17 12 10 17Z'.replaceAll('.500', '.5') })));

/** One card per subject. No order: each has its own +1 button. */
function subjectCard(subject) {
  const done = doneOf(subject);
  const total = subject.videosTotal;
  const full = total && done >= total;
  const count = total ? `${done} of ${total} videos` : done ? plural(done, 'video') : 'Not started';
  return h('li', { class: `card c${state.subjects.indexOf(subject) % 6}` },
    h('a', { href: `#/subject/${subject.id}`, 'data-key': `card-${subject.id}` },
      sweetOf(subject), h('b', null, subject.name), h('span', { class: 'small' }, count),
      progressBar(total ? (done / total) * 100 : 0, `${subject.name}, videos watched`, true), hearts(stats.subjectStage(subject) - 1)),
    full ? h('span', { class: 'finished' }, 'Finished!')
      : h('button', { type: 'button', class: 'btn', 'data-key': `add-${subject.id}`, 'aria-label': `Add one ${subject.name} video`, onClick: () => addVideo(subject.id, 1) }, '+1 video'));
}

function subjectsView() {
  const awake = state.subjects.filter((x) => doneOf(x) || x.firstRead).length;
  const crowns = state.subjects.filter((x) => x.firstRead).length;
  return [
    h('header', { class: 'head' }, h('h1', null, 'Subjects'),
      h('button', { type: 'button', class: 'btn', onClick: addSubject }, 'Add subject')),
    state.subjects.length
      ? [h('p', null, awake ? `${awake} of ${plural(state.subjects.length, 'sweet')} awake. ${plural(crowns, 'crown')} earned.`
        : 'All asleep! Watch one video of any subject to wake its sweet.'),
      h('p', { class: 'small muted' }, 'No order to follow. Start any subject, any day.'),
      searchable({}, 'Search your topics', h('ul', { class: 'cards' }, state.subjects.map(subjectCard)))]
      : empty('No subjects yet. Add your first one.',
        h('button', { type: 'button', class: 'btn primary', onClick: addSubject }, 'Add subject')),
  ];
}

const missing = (what) => [empty(`This ${what} no longer exists.`, h('a', { class: 'btn primary', href: '#/subjects' }, 'Open Subjects'))];

function progressHead(item, progress, sessions, onEdit) {
  return [
    h('header', { class: 'head' }, h('h1', null, item.name),
      h('button', { type: 'button', class: 'btn', onClick: onEdit }, 'Edit')),
    progressBar(progress.percent, `${item.name}, topics completed`),
    h('p', { class: 'muted' }, `${progress.total ? `${progress.percent}%, ` : ''}${progressText(progress)}. ${fmt(stats.totalMinutes(sessions))} studied.`),
  ];
}

function subjectView(id) {
  const subject = store.findSubject(id);
  if (!subject) return missing('subject');
  const books = state.books.filter((b) => b.subjectId === id);
  const place = { subjectId: id, bookId: null, chapterId: null };
  const addBook = () => namePrompt({ title: 'Add book', label: 'Book title', submitLabel: 'Add book',
    save: (name) => store.saveBook(null, id, name), message: 'Book added' });
  const loose = state.topics.filter((t) => t.subjectId === id && !t.bookId);
  const sessions = state.sessions.filter((x) => x.subjectId === id);
  const mcq = stats.mcqSummary(state.mcqs.filter((x) => x.subjectId === id));
  const stage = stats.subjectStage(subject);
  const watched = doneOf(subject);
  const lastDate = subject.revisions.at(-1) || subject.firstRead;
  const topics = stats.topicProgress(state.topics, (t) => t.subjectId === id);
  const setStage = async (next) => {
    const up = next > stage;
    const ok = await change(() => store.setStage(id, next, today()),
      !up ? `Back to: ${STAGE_NAMES[next].toLowerCase()}` : stage === 0 ? `${subject.name} finished! You won: ${pieceOf(subject).name}.` : `${STAGE_NAMES[next]} done. ${any(CHEERS)}`);
    if (ok && up) sprinkle(60);
  };
  return [
    h('a', { class: 'back', href: '#/subjects' }, icon('back'), 'Subjects'),
    h('header', { class: 'head' }, h('h1', null, subject.name),
      h('button', { type: 'button', class: 'btn', onClick: () => editSubject(subject) }, 'Edit')),
    firstLook(subject),
    h('section', { class: 'stage', 'aria-label': 'Videos and revisions' },
      h('button', { type: 'button', class: 'mascot', 'aria-label': `Get a cheer from ${subject.name}`, onClick: (e) => cheer(e.currentTarget) }, sweetOf(subject)),
      h('p', { class: 'big' }, subject.videosTotal ? `${watched} of ${subject.videosTotal}` : String(watched)),
      h('p', { class: 'muted' }, subject.videosTotal ? 'videos watched' : 'videos done. Pending not added yet.'),
      subject.videosTotal ? progressBar((watched / subject.videosTotal) * 100, 'Videos watched') : null,
      h('div', { class: 'btn-row count' },
        h('button', { type: 'button', class: 'btn', 'data-key': 'minus', disabled: !watched, 'aria-label': 'Take back one video', onClick: () => addVideo(id, -1) }, '−1'),
        h('button', { type: 'button', class: 'btn primary', 'data-key': 'plus', disabled: Boolean(subject.videosTotal && watched >= subject.videosTotal), onClick: () => addVideo(id, 1) }, '+1 video')),
      h('button', { type: 'button', class: 'link', onClick: () => openVideoNumbers(subject) }, subject.videosTotal ? 'Edit numbers' : 'Add done and pending'),
      h('p', null, stage ? `${STAGE_NAMES[stage]} done on ${dateLabel(lastDate, { weekday: false })}` : watched ? `Finish the videos to win: ${pieceOf(subject).name}.` : 'Asleep. One video wakes this sweet.'),
      h('div', { class: 'steps' }, STAGE_NAMES.slice(1).map((name, i) => h('button', {
        type: 'button', 'aria-pressed': String(stage > i), 'data-key': `stage-${i + 1}`,
        onClick: () => setStage(stage === i + 1 ? i : i + 1),
      }, name))),
      stage ? h('p', { class: 'small muted' }, 'Tap the last filled step again to take it back.') : null),
    h('dl', { class: 'figures plain' },
      h('div', null, h('dt', null, 'Studied'), h('dd', null, fmt(stats.totalMinutes(sessions)))),
      h('div', null, h('dt', null, mcq.attempted ? 'MCQ accuracy' : 'Revisions'), h('dd', null, mcq.attempted ? `${mcq.accuracy}%` : `${Math.max(0, stage - 1)} of 3`))),
    topics.total ? [progressBar(topics.percent, 'Topics completed'), h('p', { class: 'small muted' }, `${topics.percent}%, ${progressText(topics)}`)] : null,
    searchable({ subjectId: id }, `Search ${subject.name}`, [h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', null, 'Books'),
        h('button', { type: 'button', class: 'link', onClick: addBook }, 'Add book')),
      books.length ? h('ul', { class: 'list' }, books.map((book) => progressRow(
        `#/book/${book.id}`, book, stats.topicProgress(state.topics, (t) => t.bookId === book.id),
        fmt(stats.totalMinutes(state.sessions.filter((x) => x.bookId === book.id))),
      ))) : empty('Optional. Add a book to list its chapters and topics.')),
    h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', null, books.length ? 'Topics without a book' : 'Topics'),
        h('button', { type: 'button', class: 'link', onClick: () => addTopics(place) }, 'Add topics')),
      loose.length ? topicList(loose) : empty(books.length
        ? 'None. Topics can also sit directly under the subject.'
        : 'Optional. Add topics here to track them one by one.'))]),
  ];
}

/* ================= Book ================= */

/** Chapters opened since the app started. All others stay folded. */
const openChapters = new Set();

function bookView(id) {
  const book = store.findBook(id);
  if (!book) return missing('book');
  const subject = store.findSubject(book.subjectId);
  const topics = state.topics.filter((t) => t.bookId === id);
  const place = { subjectId: book.subjectId, bookId: id, chapterId: null };
  const loose = topics.filter((t) => !t.chapterId);
  const editBook = () => namePrompt({ title: 'Edit book', label: 'Book title', value: book.name,
    save: (name) => store.saveBook(id, book.subjectId, name), message: 'Book saved',
    extras: [['Delete book', () => confirmDeleteBook(book), 'danger']] });

  const chapterRow = (chapter, number) => {
    const key = chapter?.id || `loose-${id}`;
    const list = topics.filter((t) => t.chapterId === (chapter?.id || null));
    const p = stats.topicProgress(list);
    const title = chapter?.name || 'No chapter';
    const isOpen = openChapters.has(key);
    return h('li', null,
      h('button', { type: 'button', class: 'row chapter', 'data-key': `chapter-${key}`, 'aria-expanded': String(isOpen),
        onClick: () => { if (isOpen) openChapters.delete(key); else openChapters.add(key); render(); } },
      h('span', { class: 'number' }, number ? `${number}.` : ''),
      h('span', { class: 'title' }, title),
      h('span', { class: 'small muted' }, p.total ? `${p.completed} of ${p.total}` : 'Empty'),
      icon(isOpen ? 'up' : 'down')),
      isOpen ? h('div', { class: 'chapter-body' },
        p.total ? topicList(list) : h('p', { class: 'small muted' }, 'No topics in this chapter yet.'),
        h('div', { class: 'btn-row' },
          h('button', { type: 'button', class: 'btn', 'aria-label': `Add topics to ${title}`,
            onClick: () => addTopics({ ...place, chapterId: chapter?.id || null }) }, 'Add topics'),
          chapter ? h('button', { type: 'button', class: 'btn', 'aria-label': `Edit chapter ${title}`,
            onClick: () => editChapter(book, chapter) }, 'Edit chapter') : null)) : null);
  };

  return [
    h('a', { class: 'back', href: `#/subject/${book.subjectId}` }, icon('back'), subject?.name || 'Subject'),
    progressHead(book, stats.topicProgress(topics), state.sessions.filter((x) => x.bookId === id), editBook),
    searchable({ bookId: id }, 'Search topics and chapters', [
      !book.chapters.length && !topics.length
        ? h('div', { class: 'section' }, empty('This book is empty. Add its chapters, or add topics directly.')) : null,
      book.chapters.length
        ? h('ul', { class: 'list chapters' }, book.chapters.map((c, i) => chapterRow(c, i + 1)), loose.length ? chapterRow(null) : null)
        : loose.length ? h('div', { class: 'chapters' }, topicList(loose)) : null,
      h('div', { class: 'btn-row section' },
        h('button', { type: 'button', class: 'btn', onClick: () => addChapters(id) }, 'Add chapters'),
        h('button', { type: 'button', class: 'btn', onClick: () => { openChapters.add(`loose-${id}`); addTopics(place); } }, 'Add topics')),
    ]),
  ];
}

function confirmDeleteBook(book) {
  const topics = state.topics.filter((t) => t.bookId === book.id && !t.parentId).length;
  openDialog({
    title: `Delete ${book.name}?`,
    body: h('p', null, `This deletes ${plural(book.chapters.length, 'chapter')} and ${plural(topics, 'topic')}. Study hours stay under the subject.`),
    submitLabel: 'Delete book',
    danger: true,
    submit: async () => {
      const ok = await change(() => store.deleteBook(book.id), 'Book deleted');
      if (ok) location.replace(`#/subject/${book.subjectId}`);
      return ok;
    },
  });
}

function addChapters(bookId) {
  linesPrompt({ title: 'Add chapters', label: 'Chapter names', hint: 'One chapter or section per line.',
    submitLabel: 'Add chapters', save: (text) => store.addChapters(bookId, text), message: 'Chapters added' });
}

function editChapter(book, chapter) {
  const topics = state.topics.filter((t) => t.chapterId === chapter.id && !t.parentId).length;
  namePrompt({
    title: 'Edit chapter', label: 'Chapter name', value: chapter.name,
    save: (name) => store.renameChapter(book.id, chapter.id, name), message: 'Chapter saved',
    extras: [['Delete chapter', () => change(() => store.deleteChapter(book.id, chapter.id),
      topics ? `Chapter deleted. ${plural(topics, 'topic')} kept.` : 'Chapter deleted'), 'danger']],
  });
}

/* ================= Topics ================= */

function addTopics(place) {
  linesPrompt({ title: 'Add topics', label: 'Topic names',
    hint: 'One topic per line. Start a line with - to make it a subtopic of the topic above.',
    submitLabel: 'Add topics', save: (text) => store.addTopics(place, text), message: 'Topics added' });
}

const STATUS_LABEL = { not_started: 'Not started', in_progress: 'In progress', completed: 'Completed' };
const statusIcon = (status) => s('svg', {
  viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2,
  'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
}, status === 'completed' ? s('path', { d: 'M5 12.5l4.5 4.5L19 7.5' })
  : [s('circle', { cx: 12, cy: 12, r: 8 }),
    status === 'in_progress' ? s('path', { d: 'M12 4a8 8 0 0 1 0 16Z', fill: 'currentColor' }) : null]);

function markStatus(topic, status) {
  if (topic.status === status) return;
  change(() => store.setStatus(topic.id, status, today()), ({ count }) => {
    const more = count > 1 ? `, with ${plural(count - 1, 'linked item')}` : '';
    return `${STATUS_LABEL[status]}${more}`;
  });
}

function topicList(topics) {
  const row = (topic, isSub) => {
    const subs = isSub ? null : stats.subtopicProgress(topics, topic.id);
    const facts = [
      subs?.total ? `${subs.completed} of ${plural(subs.total, 'subtopic')}` : null,
      topic.completedDate ? `Completed ${dateLabel(topic.completedDate, { weekday: false })}` : null,
      topic.status === 'completed' && topic.revisions.length ? `Revised ${plural(topic.revisions.length, 'time')}` : null,
    ].filter(Boolean).join('. ');
    return h('li', { class: isSub ? 'sub-item' : null },
      h('div', { class: isSub ? 'topic sub' : 'topic' },
        h('button', { type: 'button', class: 'topic-name', 'data-key': `topic-${topic.id}`, onClick: () => editTopic(topic) },
          h('b', null, topic.name), facts ? h('span', { class: 'small muted' }, facts) : null),
        h('div', { class: 'status', role: 'group', 'aria-label': `Status of ${topic.name}` },
          store.STATUSES.map((status) => h('button', {
            type: 'button', class: `s-${status}`, 'aria-pressed': String(topic.status === status),
            'aria-label': STATUS_LABEL[status], title: STATUS_LABEL[status], 'data-key': `${status}-${topic.id}`,
            onClick: () => markStatus(topic, status),
          }, statusIcon(status))))));
  };
  return h('ul', { class: 'list' }, topics.filter((t) => !t.parentId).flatMap((t) => [
    row(t, false), ...topics.filter((c) => c.parentId === t.id).map((c) => row(c, true)),
  ]));
}

function editTopic(topic) {
  const isSub = Boolean(topic.parentId);
  const noun = isSub ? 'subtopic' : 'topic';
  const name = h('input', { type: 'text', value: topic.name, maxlength: 200, autocomplete: 'off' });
  const nameField = field('Name', name);
  const completed = h('input', { type: 'date', value: topic.completedDate || today(), max: today() });
  const completedField = field('Completed date', completed);
  const status = select(store.STATUSES.map((x) => [x, STATUS_LABEL[x]]), topic.status, {
    onChange: () => { completedField.hidden = status.value !== 'completed'; revisedField.hidden = completedField.hidden; },
  });
  completedField.hidden = topic.status !== 'completed';
  const revised = select(['Not yet', '1 time', '2 times', '3 times'].map((x, i) => [String(i), x]), String(topic.revisions.length));
  const revisedField = field('Revised', revised);
  revisedField.hidden = completedField.hidden;

  const books = state.books.filter((b) => b.subjectId === topic.subjectId);
  const place = h('div');
  let book = null;
  let chapter = null;
  const drawChapter = (value) => {
    const chapters = store.findBook(book?.value)?.chapters || [];
    chapter = chapters.length ? select([['', 'No chapter'], ...chapters.map((c) => [c.id, c.name])], value || '') : null;
    place.replaceChildren(...[book ? field('Book', book) : null, chapter ? field('Chapter', chapter) : null].filter(Boolean));
  };
  if (!isSub && books.length) {
    book = select([['', 'No book'], ...books.map((b) => [b.id, b.name])], topic.bookId || '', { onChange: () => drawChapter('') });
    drawChapter(topic.chapterId);
  }

  const subs = state.topics.filter((t) => t.parentId === topic.id).length;
  const remove = () => {
    const run = () => change(() => store.deleteTopic(topic.id, today()), isSub ? 'Subtopic deleted' : 'Topic deleted');
    if (!subs) { run(); return; }
    openDialog({
      title: `Delete ${topic.name}?`,
      body: h('p', null, `This also deletes ${plural(subs, 'subtopic')}. Study hours are kept.`),
      submitLabel: 'Delete topic', danger: true, submit: run,
    });
  };

  openDialog({
    title: `Edit ${noun}`,
    body: [nameField, field('Status', status), completedField, revisedField, place],
    submitLabel: 'Save',
    extras: [
      ...(isSub ? [] : [['Add subtopics', () => linesPrompt({ title: `Add subtopics to ${topic.name}`, label: 'Subtopic names',
        hint: 'One subtopic per line.', submitLabel: 'Add subtopics',
        save: (text) => store.addSubtopics(topic.id, text, today()), message: 'Subtopics added' })]]),
      [`Delete ${noun}`, remove, 'danger'],
    ],
    submit: async () => {
      let undo;
      try {
        undo = await store.saveTopic(topic.id, {
          name: name.value, status: status.value, completedDate: completed.value, revisions: Number(revised.value),
          bookId: book?.value || null, chapterId: chapter?.value || null,
        }, today());
      } catch (error) {
        const onName = !store.cleanName(name.value);
        nameField.showError(onName ? error.message : '');
        completedField.showError(onName ? '' : error.message);
        return false;
      }
      return change(async () => undo, 'Topic saved');
    },
  });
}

/* ================= Practice: MCQs and mock tests ================= */

const wholeNumber = (input) => (/^\d+$/.test(input.value.trim()) ? Number(input.value) : NaN);
const numberBox = (value, props = {}) => h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: 7, value: value ?? '', ...props });

/** Show each message under its field and focus the first problem. True when there is none. */
function showErrors(fields, errors) {
  for (const [key, node] of Object.entries(fields)) node.showError(errors[key]);
  const first = Object.keys(fields).find((key) => errors[key]);
  if (first) fields[first].querySelector('input').focus();
  return !first;
}

function openMcqForm(entry, subjectId = null) {
  const subject = select([['', 'Mixed subjects'], ...state.subjects.map((x) => [x.id, x.name])], entry ? entry.subjectId || '' : subjectId || '');
  const attempted = numberBox(entry?.attempted);
  const correct = numberBox(entry?.correct);
  const date = h('input', { type: 'date', value: entry?.date || today(), max: today() });
  const fields = { attempted: field('Attempted', attempted), correct: field('Correct', correct), date: field('Date', date) };
  openDialog({
    title: entry ? 'Edit MCQs' : 'Log MCQs',
    body: [field('Subject', subject), h('div', { class: 'pair' }, fields.attempted, fields.correct), fields.date],
    submitLabel: 'Save MCQs',
    extras: entry ? [['Delete entry', () => change(() => store.deleteMcq(entry.id), 'Entry deleted'), 'danger']] : [],
    submit: () => {
      const input = { subjectId: subject.value || null, attempted: wholeNumber(attempted), correct: wholeNumber(correct), date: date.value };
      if (!showErrors(fields, store.mcqErrors(input, today()))) return false;
      return change(() => store.saveMcq(entry?.id || null, input, today()), `Saved ${plural(input.attempted, 'MCQ')}`);
    },
  });
}

function openMockForm(mock) {
  const decimal = (input) => (/^[-−]?\d+([.,]\d+)?$/.test(input.value.trim()) ? Number(input.value.trim().replace('−', '-').replace(',', '.')) : NaN);
  const name = h('input', { type: 'text', maxlength: 200, autocomplete: 'off', value: mock?.name || `Mock ${state.mocks.length + 1}` });
  const score = numberBox(mock?.score, { inputmode: 'text' });
  const maxScore = numberBox(mock?.maxScore ?? 200);
  const date = h('input', { type: 'date', value: mock?.date || today(), max: today() });
  const fields = { name: field('Test name', name), score: field('Your score', score), maxScore: field('Out of', maxScore), date: field('Date', date) };
  openDialog({
    title: mock ? 'Edit mock test' : 'Add mock test',
    body: [fields.name, h('div', { class: 'pair' }, fields.score, fields.maxScore), fields.date],
    submitLabel: 'Save mock',
    extras: mock ? [['Delete mock', () => change(() => store.deleteMock(mock.id), 'Mock deleted'), 'danger']] : [],
    submit: () => {
      const input = { name: name.value, score: decimal(score), maxScore: decimal(maxScore), date: date.value };
      if (!showErrors(fields, store.mockErrors(input, today()))) return false;
      return change(() => store.saveMock(mock?.id || null, input, today()), 'Mock saved');
    },
  });
}

/** Mock scores in percent, oldest to newest. The list below the chart holds the same values. */
function mockChart(mocks) {
  const list = [...mocks].reverse().slice(-30);
  const width = Math.max(260, Math.min(640, document.documentElement.clientWidth) - 32 - 26 - 42);
  const [top, plotH, pad] = [10, 140, 16];
  const values = list.map(stats.mockPercent);
  const low = Math.min(0, Math.floor(Math.min(...values) / 25) * 25);
  const x = (i) => (list.length === 1 ? width / 2 : pad + (i * (width - 2 * pad)) / (list.length - 1));
  const y = (v) => top + plotH - ((v - low) / (100 - low)) * plotH;
  const ticks = [];
  for (let v = low; v <= 100; v += 25) ticks.push(v);
  const describe = (i) => `${list[i].name}, ${dateLabel(list[i].date, { weekday: false })}: ${values[i]}%`;
  const readout = h('p', { class: 'readout', 'aria-live': 'polite' }, describe(list.length - 1));
  const dots = list.map((_, i) => s('circle', { cx: x(i), cy: y(values[i]), r: 6, class: i === list.length - 1 ? 'dot picked' : 'dot' }));
  let picked = list.length - 1;
  const choose = (i) => {
    if (i < 0 || i >= list.length) return;
    dots[picked].classList.remove('picked');
    picked = i;
    dots[i].classList.add('picked');
    readout.textContent = describe(i);
  };
  const plot = s('svg', { width, height: top + plotH + 14, viewBox: `0 0 ${width} ${top + plotH + 14}`, tabindex: 0, role: 'img',
    'aria-label': `Mock test scores in percent, ${plural(list.length, 'test')}. Use the arrow keys, or read the list below.`,
    onPointerdown: (e) => {
      const at = e.clientX - plot.getBoundingClientRect().left;
      choose(list.reduce((best, _, i) => (Math.abs(x(i) - at) < Math.abs(x(best) - at) ? i : best), 0));
    },
    onKeydown: (e) => {
      const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (move) { e.preventDefault(); choose(picked + move); }
    },
  }, ticks.map((v) => s('line', { class: 'grid', x1: 0, x2: width, y1: y(v), y2: y(v) })),
  list.length > 1 ? s('polyline', { class: 'trend', points: values.map((v, i) => `${x(i)},${y(v)}`).join(' ') }) : null, dots);
  return h('div', { class: 'chart' }, readout, h('div', { class: 'plot' },
    s('svg', { width: 42, height: top + plotH + 14, 'aria-hidden': 'true' }, ticks.map((v) => s('text', { x: 36, y: y(v) + 4, 'text-anchor': 'end' }, `${v}%`))), plot));
}

let mcqLimit = 10;

/** Marrow's MCQ Discussion modules: a simple count for later. */
function modulesSection() {
  const { done, total } = state.meta.modules || { done: 0, total: 0 };
  if (!total) return null;
  const step = (by) => change(() => store.setMeta('modules', { total, done: Math.min(total, Math.max(0, done + by)) }), by > 0 ? any(CHEERS) : 'One module taken back');
  return h('section', { class: 'section' }, h('h2', null, 'MCQ Discussions'),
    h('p', null, `${done} of ${total} modules done`), progressBar((done / total) * 100, 'MCQ Discussion modules'),
    h('div', { class: 'btn-row count' },
      h('button', { type: 'button', class: 'btn', disabled: !done, 'data-key': 'module-minus', 'aria-label': 'Take back one module', onClick: () => step(-1) }, '−1'),
      h('button', { type: 'button', class: 'btn', disabled: done >= total, 'data-key': 'module-plus', onClick: () => step(1) }, '+1 module')));
}

function practiceView() {
  const all = stats.mcqSummary(state.mcqs);
  const rows = stats.mcqBySubject(state.mcqs, state.subjects);
  const figure = (term, value) => h('div', null, h('dt', null, term), h('dd', null, value));
  const mcqRow = (entry) => {
    const one = stats.mcqSummary([entry]);
    return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': `mcq-${entry.id}`, onClick: () => openMcqForm(entry) },
      h('div', { class: 'top' }, h('span', null, store.findSubject(entry.subjectId)?.name || 'Mixed subjects'), h('span', null, `${one.accuracy}%`)),
      h('p', { class: 'small muted' }, `${entry.correct} of ${entry.attempted} correct, ${dateLabel(entry.date)}`)));
  };
  return [
    h('header', { class: 'head' }, h('h1', null, 'Practice')),
    state.mcqs.length || state.mocks.length ? null : h('div', { class: 'later' }, drawing(cup('coffee', 1, true), '0 0 100 100'),
      h('p', null, 'This room is for later. Finish your videos first. It opens whenever you are ready.')),
    h('div', { class: 'btn-row' },
      h('button', { type: 'button', class: 'btn primary', 'data-key': 'add-mcq', onClick: () => openMcqForm(null) }, 'Log MCQs'),
      h('button', { type: 'button', class: 'btn', 'data-key': 'add-mock', onClick: () => openMockForm(null) }, 'Add mock test')),
    modulesSection(),
    h('section', { class: 'section' }, h('h2', null, 'MCQs'),
      state.mcqs.length ? [
        h('dl', { class: 'figures plain' }, figure('Attempted', String(all.attempted)), figure('Accuracy', `${all.accuracy}%`),
          figure('Correct', String(all.correct)), figure('Net score', String(all.net))),
        h('p', { class: 'small muted net' }, 'Net score uses INI-CET marking: 1 mark for correct, minus one third for wrong.'),
        h('h3', { class: 'sub' }, 'Accuracy by subject, lowest first'),
        h('ul', { class: 'list tree' }, rows.map((r) => {
          const name = r.subject?.name || 'Mixed subjects';
          return h('li', null, h('div', { class: 'line' }, h('strong', null, name), h('span', null, `${r.accuracy}%`)),
            progressBar(r.accuracy, `${name}, MCQ accuracy`), h('p', { class: 'small muted' }, `${r.correct} of ${r.attempted} correct`));
        })),
        h('h3', { class: 'sub' }, 'Entries'),
        h('ul', { class: 'list' }, state.mcqs.slice(0, mcqLimit).map(mcqRow)),
        state.mcqs.length > mcqLimit ? h('button', { type: 'button', class: 'btn wide more', onClick: () => { mcqLimit += 30; render(); } }, 'Show older entries') : null,
      ] : empty('No MCQs yet. No hurry.')),
    h('section', { class: 'section' }, h('h2', null, 'Mock tests'),
      state.mocks.length ? [mockChart(state.mocks), h('ul', { class: 'list mocks' }, state.mocks.map((m) => h('li', null,
        h('button', { type: 'button', class: 'row', 'data-key': `mock-${m.id}`, onClick: () => openMockForm(m) },
          h('div', { class: 'top' }, h('span', null, m.name), h('span', null, `${stats.mockPercent(m)}%`)),
          h('p', { class: 'small muted' }, `${m.score} of ${m.maxScore}, ${dateLabel(m.date)}`)))))]
        : empty('No mock tests yet. No hurry.')),
  ];
}

/** A short burst of sprinkles. Skipped when the phone asks for reduced motion. */
function sprinkle(count = 28) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = h('div', { class: 'sprinkles', 'aria-hidden': 'true' });
  for (let i = 0; i < count; i += 1) {
    const bit = h('i', { class: `b${i % 6}` });
    const angle = (i / count) * 2 * Math.PI;
    const reach = 90 + (i % 4) * 34;
    bit.style.setProperty('--x', `${Math.cos(angle) * reach}px`);
    bit.style.setProperty('--y', `${Math.sin(angle) * reach}px`);
    bit.style.setProperty('--r', `${i * 53}deg`);
    box.append(bit);
  }
  (document.querySelector('dialog[open]') || document.body).append(box);
  setTimeout(() => box.remove(), 1000);
}

/* ================= Statistics ================= */

const view = { preset: '7', from: '', to: '', unit: 'day' };
const MAX_DAYS_SHOWN = 366;

function niceStep(maxHours) {
  return [0.25, 0.5, 1, 2, 3, 4, 6, 12, 24, 48, 96].find((step) => maxHours / step <= 4) || Math.ceil(maxHours / 4);
}

function barChart(series, unit) {
  const label = (d) => (unit === 'week' ? `Week of ${dateLabel(d.date, { weekday: false })}` : dateLabel(d.date));
  const maxHours = Math.max(...series.map((d) => d.minutes)) / 60;
  const step = niceStep(maxHours || 1);
  const top = Math.max(step, Math.ceil(maxHours / step - 1e-9) * step);
  const plotH = 150;
  const padTop = 10;
  const axisW = 42;
  const available = Math.max(200, Math.min(640, document.documentElement.clientWidth) - 32 - 26 - axisW);
  const slot = Math.max(available / series.length, series.length > 31 ? 12 : 8);
  const width = slot * series.length;
  const bar = Math.min(28, Math.max(3, slot - (slot > 14 ? 6 : 2)));
  const y = (hours) => padTop + plotH - (hours / top) * plotH;
  const readout = h('p', { class: 'readout', 'aria-live': 'polite' }, 'Tap a bar to see its value');

  const ticks = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
  const every = Math.ceil(58 / slot);
  const groups = series.map((d, i) => {
    const x = i * slot;
    const height = d.minutes ? Math.max(2, padTop + plotH - y(d.minutes / 60)) : 0;
    const left = x + (slot - bar) / 2;
    const r = Math.min(4, bar / 2, height);
    const base = padTop + plotH;
    return s('g', null,
      s('rect', { class: 'hit', x, y: 0, width: slot, height: base }),
      height ? s('path', { class: 'mark',
        d: `M${left} ${base}V${base - height + r}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}V${base}Z` }) : null);
  });
  const last = series.length - 1;
  const names = series.map((d, i) => {
    if ((last - i) % every !== 0) return null;
    const short = series.length <= 7 && unit === 'day'
      ? dateLabel(d.date).split(/[ ,]/)[0] : dateLabel(d.date, { weekday: false }).replace(/ \d{4}$/, '');
    const center = i * slot + slot / 2;
    const anchor = center < 18 ? 'start' : center > width - 18 ? 'end' : 'middle';
    return s('text', { x: anchor === 'start' ? i * slot : anchor === 'end' ? width : center, y: padTop + plotH + 18, 'text-anchor': anchor }, short);
  });

  let picked = -1;
  const choose = (i) => {
    if (i < 0 || i >= series.length) return;
    groups[picked]?.classList.remove('picked');
    picked = i;
    groups[i].classList.add('picked');
    readout.textContent = `${label(series[i])}: ${fmt(series[i].minutes)}`;
  };
  const height = padTop + plotH + 26;
  const plot = s('svg', {
    width, height, viewBox: `0 0 ${width} ${height}`, tabindex: 0, role: 'img',
    'aria-label': `Study hours per ${unit}, ${series.length} ${unit}s. Use the arrow keys, or open the table below.`,
    onPointerdown: (e) => pickAt(e),
    onPointermove: (e) => { if (e.pointerType === 'mouse') pickAt(e); },
    onKeydown: (e) => {
      const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!move) return;
      e.preventDefault();
      choose(picked < 0 ? last : picked + move);
    },
  }, ticks.map((v) => s('line', { class: 'grid', x1: 0, x2: width, y1: y(v), y2: y(v) })), groups, names);
  function pickAt(event) {
    choose(Math.floor((event.clientX - plot.getBoundingClientRect().left) / slot));
  }

  const scroll = h('div', { class: 'scroll' }, plot);
  requestAnimationFrame(() => { scroll.scrollLeft = scroll.scrollWidth; });
  return h('div', { class: 'chart' },
    readout,
    h('div', { class: 'plot' },
      s('svg', { width: axisW, height, 'aria-hidden': 'true' }, ticks.map((v) =>
        s('text', { x: axisW - 6, y: y(v) + 4, 'text-anchor': 'end' }, `${Number(v.toFixed(2))}h`))),
      scroll),
    h('details', null, h('summary', null, 'Show as table'),
      h('table', null,
        h('thead', null, h('tr', null, h('th', null, unit === 'week' ? 'Week' : 'Day'), h('th', null, 'Time'))),
        h('tbody', null, [...series].reverse().map((d) =>
          h('tr', null, h('td', null, label(d)), h('td', null, fmt(d.minutes))))))));
}

function statsView() {
  const day = today();
  if (!view.from) { view.from = stats.addDays(day, -29); view.to = day; }
  const segmented = (options, value, onPick, label) => h('div', { class: 'segmented', role: 'group', 'aria-label': label },
    options.map(([v, text]) => h('button', { type: 'button', 'aria-pressed': String(v === value),
      'data-key': `seg-${v}`, onClick: () => { onPick(v); render(); } }, text)));

  const parts = [
    h('header', { class: 'head' }, h('h1', null, 'Statistics')),
    forecastSection(),
    h('h2', { class: 'section' }, 'Study hours'),
    segmented([['7', '7 days'], ['30', '30 days'], ['all', 'All time'], ['custom', 'Custom']], view.preset,
      (v) => { view.preset = v; }, 'Date range'),
  ];

  if (view.preset === 'custom') {
    const from = h('input', { type: 'date', value: view.from, max: day, 'data-key': 'from' });
    const to = h('input', { type: 'date', value: view.to, max: day, 'data-key': 'to' });
    const apply = () => { view.from = from.value; view.to = to.value; render(); };
    from.addEventListener('change', apply);
    to.addEventListener('change', apply);
    const toField = field('To', to);
    const fromField = field('From', from);
    parts.push(h('div', { class: 'pair section' }, fromField, toField));
    let problem = '';
    if (!stats.isDateKey(view.from) || !stats.isDateKey(view.to)) problem = 'Enter both dates.';
    else if (view.from > view.to) problem = 'The start date must be on or before the end date.';
    else if (view.to > day) problem = 'The end date is in the future.';
    if (problem) {
      parts.push(h('p', { class: 'field' }, h('span', { class: 'error', role: 'alert' }, problem)));
      return parts;
    }
  }

  const range = stats.resolveRange(view.preset, day, state.sessions, { from: view.from, to: view.to });
  const total = stats.totalMinutes(state.sessions, range);
  const average = stats.averagePerStudyDay(state.sessions, range);
  const streak = stats.streaks(state.sessions, day, otherDays());
  const mcq = stats.mcqSummary(state.mcqs, range);
  const figure = (term, value, cls) => h('div', { class: cls || null }, h('dt', null, term), h('dd', null, value));

  parts.push(h('dl', { class: 'figures' },
    figure(range.from === range.to ? dateLabel(range.from)
      : `${dateLabel(range.from, { weekday: false })} to ${dateLabel(range.to, { weekday: false })}`, fmt(total), 'lead'),
    figure('Study days', String(average.studyDays)),
    figure('Average per study day', fmt(average.minutes)),
    figure('Current streak', plural(streak.current, 'day')),
    figure('Longest streak', plural(streak.longest, 'day')),
    figure('Videos watched', String(stats.videosIn(state.videos, range))),
    figure('Cups filled', String(stats.cupsFor(total))),
    mcq.attempted ? [figure('MCQs attempted', String(mcq.attempted)), figure('MCQ accuracy', `${mcq.accuracy}%`)] : null));

  if (!state.sessions.length) {
    parts.push(h('section', { class: 'section' }, empty('No study time yet. Charts appear after your first session.',
      h('a', { class: 'btn primary', href: '#/today' }, 'Log a session'))));
  } else {
    let series;
    let note = null;
    if (view.unit === 'week') series = stats.weeklySeries(state.sessions, range);
    else {
      const span = stats.daysBetween(range.from, range.to) + 1;
      const from = span > MAX_DAYS_SHOWN ? stats.addDays(range.to, 1 - MAX_DAYS_SHOWN) : range.from;
      if (from !== range.from) note = `The daily chart shows the last ${MAX_DAYS_SHOWN} days. Weekly shows the full range.`;
      series = stats.dailySeries(state.sessions, { from, to: range.to });
    }
    parts.push(h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', null, 'Study hours')),
      segmented([['day', 'Daily'], ['week', 'Weekly']], view.unit, (v) => { view.unit = v; }, 'Chart interval'),
      barChart(series, view.unit),
      note ? h('p', { class: 'small muted' }, note) : null));
  }

  const hours = stats.hoursBreakdown(state.sessions, state.subjects, state.books, range);
  const share = (minutes) => (total ? (minutes / total) * 100 : 0);
  const line = (name, value, percent, label, thin) => [
    h('div', { class: 'line' }, h('span', null, name), h('span', null, value)), progressBar(percent, label, thin)];
  parts.push(h('section', { class: 'section' },
    h('div', { class: 'section-head' }, h('h2', null, 'Hours by subject and book')),
    hours.length ? h('ul', { class: 'list tree' }, hours.map((row) => {
      const name = row.subject?.name || 'Deleted subject';
      return h('li', null, line(h('strong', null, name), fmt(row.minutes), share(row.minutes), `${name}, share of study time`),
        row.books.length ? h('ul', null, row.books.map((b) => h('li', { class: 'small' },
          line(b.book?.name || 'No book', fmt(b.minutes), share(b.minutes), `${b.book?.name || 'No book'}, share of study time`, true)))) : null);
    })) : empty('No subjects yet.', h('a', { class: 'btn primary', href: '#/subjects' }, 'Open Subjects'))));

  const done = stats.completionBreakdown(state.topics, state.subjects, state.books);
  const doneText = (p) => (p.total ? `${p.completed} of ${p.total}, ${p.percent}%` : 'No topics');
  if (done.length) {
    parts.push(h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', null, 'Topics completed')),
      h('p', { class: 'small muted' }, 'Current status. The date range does not apply here.'),
      h('ul', { class: 'list tree' }, done.map((row) => h('li', null,
        line(h('strong', null, row.subject.name), doneText(row), row.percent, `${row.subject.name}, topics completed`),
        row.books.length ? h('ul', null, row.books.map((b) => h('li', { class: 'small' },
          line(b.book?.name || 'No book', doneText(b), b.percent, `${b.book?.name || 'No book'}, topics completed`, true)))) : null)))));
  }
  return parts;
}

/* ================= Data ================= */

let storageProtected = null;
let installPrompt = null;

async function exportData() {
  const now = new Date();
  const text = JSON.stringify(store.buildBackup(state, now), null, 2);
  const file = new File([text], `candy-rank-${stats.toDateKey(now)}.json`, { type: 'application/json' });
  // The iPhone share sheet can save to Files. Other browsers download the file.
  if (isIos && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error.name === 'AbortError') toast('Export cancelled. No backup was made.');
      else toast(`Export failed. ${error.message}`);
      return;
    }
  } else {
    const url = URL.createObjectURL(file);
    const link = h('a', { href: url, download: file.name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  await remember('lastExportAt', now.toISOString());
  toast('Backup exported');
  render();
}

function importData(input) {
  const [file] = input.files;
  input.value = '';
  if (!file) return;
  file.text().then((text) => {
    const backup = store.parseBackup(text);
    const { data } = backup;
    const count = (d) => [plural(d.subjects.length, 'subject'), plural(d.books.length, 'book'),
      plural(d.topics.length, 'topic or subtopic', 'topics and subtopics'), plural(d.sessions.length, 'session'),
      `${plural(d.subjects.reduce((n, x) => n + store.videosDone(x, d.videos), 0), 'video')} watched`, plural(d.mcqs.length, 'MCQ entry', 'MCQ entries'), plural(d.mocks.length, 'mock test')].join(', ');
    openDialog({
      title: 'Replace all data?',
      body: [
        h('p', null, h('strong', null, 'In the file: '), `${count(data)}.`,
          backup.exportedAt ? ` Exported ${dateLabel(stats.toDateKey(new Date(backup.exportedAt)), { year: true })}.` : ''),
        h('p', null, h('strong', null, 'On this phone now: '), `${count(state)}. This will be replaced.`),
      ],
      submitLabel: 'Replace data',
      danger: true,
      submit: () => change(() => store.restoreBackup(backup), 'Data imported'),
    });
  }).catch((error) => {
    openDialog({ title: 'Import failed', body: h('p', { role: 'alert' }, error.message), submitLabel: 'Close', submit: () => true });
  });
}

function dataView() {
  const last = state.meta.lastExportAt;
  const picker = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onChange: (e) => importData(e.target) });
  const canInstall = Boolean(installPrompt) && !isInstalled();
  return [
    h('header', { class: 'head' }, h('h1', null, 'Data')),
    backupNotice(false),
    h('p', null, 'Everything is stored on this phone only. A backup file is your only copy if the phone or app is lost.'),
    h('dl', { class: 'figures' }, h('div', { class: 'lead' },
      h('dt', null, 'Last export'),
      h('dd', { id: 'last-export' }, last ? dateLabel(stats.toDateKey(new Date(last)), { year: true, weekday: false }) : 'Never'))),
    h('div', { class: 'btn-row section' },
      h('button', { type: 'button', class: 'btn primary', 'data-key': 'export', onClick: exportData }, 'Export data'),
      h('button', { type: 'button', class: 'btn', 'data-key': 'import', onClick: () => picker.click() }, 'Import data'),
      picker),
    h('p', { class: 'small muted' }, 'Import replaces everything in the app with the file.'),
    canInstall ? h('section', { class: 'section' }, h('h2', null, 'Install'),
      h('p', { class: 'field' }, 'Add the app to your home screen.'),
      h('button', { type: 'button', class: 'btn', onClick: async () => {
        const prompt = installPrompt;
        installPrompt = null;
        await prompt.prompt();
        render();
      } }, 'Install app')) : null,
    installNotice() ? h('div', { class: 'section' }, installNotice()) : null,
    season() ? h('section', { class: 'section' }, h('h2', null, 'Falling snow'),
      h('p', { class: 'muted' }, 'It rests while the timer runs. The winter look ends by itself on 1 March.'),
      h('div', { class: 'segmented snow-switch', role: 'group', 'aria-label': 'Falling snow' }, [['On', false], ['Off', true]].map(([text, off]) => h('button', {
        type: 'button', 'aria-pressed': String(Boolean(state.meta.snowOff) === off), 'data-key': `snow-${text}`, onClick: async () => { await remember('snowOff', off); render(); } }, text)))) : null,
    h('section', { class: 'section' }, h('h2', null, 'Storage'),
      h('p', { class: 'muted' }, storageProtected === null ? 'This browser does not report storage protection.'
        : storageProtected ? 'Protected. The browser will not clear this data by itself when space runs low.'
          : 'Not protected. The browser may clear this data if the phone runs out of space. Install the app and export often.')),
  ];
}

/* ================= Router ================= */

const TABS = [['today', 'Today'], ['subjects', 'Subjects'], ['jewels', 'Wins'], ['stats', 'Stats'], ['practice', 'Practice'], ['data', 'Data']];
const ROUTES = {
  today: ['today', todayView], sessions: ['today', sessionsView],
  subjects: ['subjects', subjectsView], subject: ['subjects', subjectView], book: ['subjects', bookView],
  jewels: ['jewels', jewelsView], play: ['today', playView], practice: ['practice', practiceView], stats: ['stats', statsView], data: ['data', dataView],
};

const THEME_COLORS = ['#fff0f7', '#1e0f2b'];
const WINTER_COLORS = ['#dcecf8', '#0d1a33'];

/** Winter colours and snow. The snow falls behind the cards and stops while the timer runs. */
function dress() {
  const winter = season();
  if (winter) document.documentElement.dataset.season = winter;
  else delete document.documentElement.dataset.season;
  document.querySelectorAll('meta[name="theme-color"]').forEach((tag, i) => { tag.content = (winter ? WINTER_COLORS : THEME_COLORS)[i]; });
  const wanted = winter && !state.meta.snowOff && (!state.meta.timer || isPaused());
  const snow = document.getElementById('snow');
  if (!wanted) { snow?.remove(); return; }
  if (snow) return;
  document.body.prepend(h('div', { id: 'snow', 'aria-hidden': 'true' }, Array.from({ length: 26 }, (_, i) => {
    const flake = h('i');
    const size = 5 + (i * 7) % 9;
    flake.style.left = `${(i * 37 + 5) % 100}%`;
    flake.style.width = `${size}px`;
    flake.style.height = `${size}px`;
    flake.style.animationDuration = `${9 + (i * 5) % 11}s`;
    flake.style.animationDelay = `${-((i * 13) % 20)}s`;
    return flake;
  })));
}

let shownRoute = null;
let shownDay = null;

function render() {
  const [, name = 'today', id = ''] = location.hash.split('/');
  const [tab, screen] = ROUTES[name] || ROUTES.today;
  const main = document.getElementById('view');
  const focusKey = main.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  shownDay = today();
  dress();
  main.replaceChildren(...[screen(id)].flat(Infinity).filter(Boolean));

  document.getElementById('tabs').replaceChildren(...TABS.map(([key, label]) =>
    h('a', { href: `#/${key}`, 'aria-current': key === tab ? 'page' : null }, icon(key), label)));

  if (shownRoute !== location.hash) {
    if (shownRoute !== null) {
      window.scrollTo(0, 0);
      main.focus({ preventScroll: true });
    }
    shownRoute = location.hash;
  } else if (focusKey) {
    main.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
  }
}

/** Every second: move the clock, and redraw when the day changes. */
const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
let litTicks = -1;
function tick() {
  if (shownDay && shownDay !== today()) { render(); return; }
  const output = document.getElementById('elapsed');
  if (isPaused()) {
    const text = document.getElementById('break-text');
    if (text && text.textContent !== breakText()) {
      text.textContent = breakText();
      const drink = state.meta.timer.drink === 'coffee' ? 'coffee' : 'tea';
      document.getElementById('cup').replaceChildren(drawing(cup(drink, cupLevel(), cupLevel() > 0.15), '0 0 100 100'));
    }
    return;
  }
  if (!output || !state.meta.timer) return;
  output.textContent = clockText(elapsedMs());
  const five = document.getElementById('five');
  if (five && five.textContent !== fiveText()) five.textContent = fiveText();
  const lit = Math.floor(elapsedMs() / 60000) % 60;
  if (lit !== litTicks) {
    litTicks = lit;
    document.querySelectorAll('.face .tick').forEach((t, i) => t.classList.toggle('on', i < lit));
  }
}

/* ================= Offline support ================= */

async function registerWorker() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  let reloading = false;
  const offer = (worker) => toast('A new version is ready.', [['Reload', () => {
    reloading = true;
    worker.postMessage('activate-update');
  }]], { sticky: true });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) location.reload(); });
  try {
    const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    if (registration.waiting && navigator.serviceWorker.controller) offer(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(worker);
      });
    });
  } catch (error) {
    console.warn('Offline support is off:', error);
  }
}

/* ================= Start ================= */

async function start() {
  try {
    await store.load();
  } catch (error) {
    console.warn(error);
    document.getElementById('view').replaceChildren(h('header', { class: 'head' }, h('h1', null, 'Storage is not available')),
      empty(`${error.message} Leave private browsing, or free some space, then try again.`,
        h('button', { type: 'button', class: 'btn primary', onClick: () => location.reload() }, 'Try again')));
    return;
  }
  render();
  window.addEventListener('hashchange', () => {
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    render();
  });
  window.addEventListener('resize', () => { if (['#/stats', '#/practice'].includes(location.hash) && !document.querySelector('dialog[open]')) onWidthChange(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); if ((!location.hash || location.hash === '#/today') && !document.querySelector('dialog[open]') && !typing()) render(); } });
  setInterval(tick, 1000);
  registerWorker();
  try {
    if (navigator.storage?.persisted) {
      storageProtected = (await navigator.storage.persisted()) || (await navigator.storage.persist());
      if (location.hash === '#/data') render();
    }
  } catch (error) {
    console.warn('Storage protection could not be checked:', error);
  }
}

let lastWidth = window.innerWidth;
/** Redraw the chart on rotation. Height-only changes (keyboard, toolbar) are ignored. */
function onWidthChange() {
  if (window.innerWidth === lastWidth) return;
  lastWidth = window.innerWidth;
  render();
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  if (location.hash === '#/data') render();
});
window.addEventListener('appinstalled', () => { installPrompt = null; if (location.hash === '#/data') render(); });

start();
