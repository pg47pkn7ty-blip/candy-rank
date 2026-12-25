// coach.js: the daily plan, the forecast and the words. No screens here, so everything can be tested.
//
// How it speaks: firm about the plan, kind about the person. It asks for the next small step, shows facts
// from the records, and never charges interest on a missed day. Sources are in README.md.

import { addDays, daysBetween, isDateKey, isTimeKey, weekStart } from './stats.js';

/* ================= Saved settings ================= */

export const DEFAULT_GOAL = 3;
export const GOALS = [1, 2, 3, 4, 5, 6];
export const MAX_WIN_LENGTH = 140;
const MAX_WINS = 500;

const minutesOf = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const timeOf = (minutes) => {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
const score = (value) => (Number.isInteger(value) && value >= 1 && value <= 5 ? value : null);

/** Keeps what is valid, from the phone or from a backup file. */
export function cleanCare(value) {
  const v = value && typeof value === 'object' ? value : {};
  const wake = v.wake && isTimeKey(v.wake.now) && isTimeKey(v.wake.aim) ? {
    now: v.wake.now, aim: v.wake.aim, since: isDateKey(v.wake.since) ? v.wake.since : null,
    log: Object.fromEntries(Object.entries(v.wake.log || {}).filter(([d, t]) => isDateKey(d) && isTimeKey(t)).sort().slice(-60)),
  } : null;
  return {
    goal: GOALS.includes(v.goal) ? v.goal : DEFAULT_GOAL,
    wake,
    plan: v.plan && isDateKey(v.plan.day) && CUES.includes(v.plan.cue) && typeof v.plan.subjectId === 'string' ? { day: v.plan.day, cue: v.plan.cue, subjectId: v.plan.subjectId } : null,
    wins: (Array.isArray(v.wins) ? v.wins : []).filter((w) => w && isDateKey(w.date) && typeof w.text === 'string' && w.text.trim())
      .map((w) => ({ date: w.date, text: w.text.trim().slice(0, MAX_WIN_LENGTH), auto: w.auto === true })).slice(-MAX_WINS),
    brave: Object.fromEntries(Object.entries(v.brave || {}).filter(([, b]) => b && score(b.before)).map(([id, b]) => [id, { before: score(b.before), after: score(b.after), step: Number.isInteger(b.step) ? Math.min(3, Math.max(0, b.step)) : 0 }])),
    credited: isDateKey(v.credited) ? v.credited : null,
  };
}

/* ================= Mornings ================= */

export const WAKE_SLACK = 15;
export const SLEEP_MINUTES = 450;
export const lightsOut = (time) => timeOf(minutesOf(time) - SLEEP_MINUTES);

/** Note today's wake time. After three on-time mornings in a row, the target moves 15 minutes earlier. */
export function logWake(wake, day, time) {
  const log = { ...wake.log, [day]: time };
  const late = minutesOf(time) - minutesOf(wake.now);
  const fresh = (d) => !wake.since || d > wake.since;
  const onTime = [0, -1, -2].every((n) => { const d = addDays(day, n); return log[d] && fresh(d) && minutesOf(log[d]) <= minutesOf(wake.now) + WAKE_SLACK; });
  const moved = onTime && minutesOf(wake.now) > minutesOf(wake.aim);
  const now = moved ? timeOf(Math.max(minutesOf(wake.aim), minutesOf(wake.now) - 15)) : wake.now;
  return { wake: { ...wake, log, now, since: moved ? day : wake.since }, late, moved };
}

/* ================= Forecast ================= */

export const MIN_DAYS = 3;
const WINDOW = 14;
const HALF_LIFE = 7;

/** Videos per day, oldest first, for the days from..to. */
export function dailyVideos(videos, from, to) {
  const n = daysBetween(from, to) + 1;
  if (n < 1) return [];
  const sums = new Map();
  for (const v of videos) sums.set(v.date, (sums.get(v.date) || 0) + v.count);
  return Array.from({ length: n }, (_, i) => sums.get(addDays(from, i)) || 0);
}

/**
 * When will the videos end? Uses complete days only, at most the last 14, and gives recent days more weight
 * (a day a week ago counts half). early and late hold about 8 in 10 outcomes if the habit stays the same.
 */
export function forecast({ videos, left, today, start }) {
  const first = videos.map((v) => v.date).sort()[0];
  if (!left) return { state: 'done' };
  if (!first) return { state: 'empty', days: 0 };
  const from = [first < start ? first : start, addDays(today, -WINDOW)].sort()[1];
  const counts = dailyVideos(videos, from, addDays(today, -1));
  const n = counts.length;
  if (n < MIN_DAYS) return { state: 'learning', days: n };
  const weights = counts.map((_, i) => 0.5 ** ((n - 1 - i) / HALF_LIFE));
  const sum = weights.reduce((a, b) => a + b, 0);
  const rate = counts.reduce((a, c, i) => a + c * weights[i], 0) / sum;
  if (rate < 0.05) return { state: 'still', days: n };
  const spread = Math.sqrt(counts.reduce((a, c, i) => a + weights[i] * (c - rate) ** 2, 0) / sum);
  const effective = sum ** 2 / weights.reduce((a, w) => a + w * w, 0);
  const length = left / rate;
  const error = 1.28 * spread * Math.sqrt(1 / effective + 1 / length);
  const end = (perDay) => addDays(today, Math.min(1500, Math.ceil(left / perDay)));
  return { state: 'ready', days: n, rate, end: end(rate), early: end(rate + error), late: end(Math.max(rate / 3, rate - error)) };
}

/** The day the videos end when the daily goal is met from today on. */
export function planEnd(left, goal, doneToday, today) {
  if (!left) return today;
  const after = left - Math.max(0, goal - doneToday);
  return addDays(today, after > 0 ? Math.ceil(after / goal) : 0);
}

/** A goal one step above the real habit, never a leap. */
export const nextGoal = (rate, goal) => Math.min(6, Math.max(1, goal, Math.floor(rate) + 1));

/** Which videos to watch in the next `count`, finishing the nearest subjects first. rows: [{ subject, left }] */
export function weekPlan(rows, count) {
  let room = count;
  const list = [];
  for (const row of [...rows].filter((r) => r.left > 0).sort((a, b) => a.left - b.left)) {
    if (!room) break;
    const take = Math.min(room, row.left);
    list.push({ subject: row.subject, take, finishes: take === row.left });
    room -= take;
  }
  return list;
}

/** Three-hour block with the most timed study, once there are five timed sessions. */
export function bestHours(sessions) {
  const timed = sessions.filter((x) => x.startTime);
  if (timed.length < 5) return null;
  const blocks = Array(8).fill(0);
  for (const x of timed) blocks[Math.floor(Number(x.startTime.slice(0, 2)) / 3)] += x.minutes;
  const best = blocks.indexOf(Math.max(...blocks));
  return { from: timeOf(best * 180), to: timeOf(best * 180 + 180) };
}

export const thisWeek = (today) => ({ from: weekStart(today), to: today });

/* ================= Which card to show ================= */

/** 'wake', 'credit', 'plan', 'sleep', 'extra', 'ask' or '' (timer running). */
export function cardFor({ hour, running, wake, wokeToday, done, goal, credited, planned }) {
  if (running) return '';
  if (hour >= 4 && hour < 12 && wake && !wokeToday && !done) return 'wake';
  if (done >= goal && !credited) return 'credit';
  if (hour >= 22 || hour < 4) return planned ? 'sleep' : 'plan';
  return done >= goal ? 'extra' : 'ask';
}

/* ================= Words ================= */

export const CUES = ['After I brush my teeth', 'After my first chai', 'After breakfast', 'When I sit at my desk', 'After lunch'];

/** Asked in turn, one per day, while today's videos are not finished. */
export const QUESTIONS = [
  'What is standing between you and the next video?', 'Honest answer: why has the video not started yet?', 'What would make starting easier right now?', 'What is your mind saying about today\'s videos?',
  'If the video were already playing, what would you be doing?', 'What are you waiting for?', 'Which part feels heavy: starting, or the topic?', 'What is the excuse today? I collect them.',
  'What would you tell a friend who was stuck here?', 'Is it the video, or the feeling before the video?', 'What is the smallest piece you could finish now?', 'How will tonight feel if this video is done?',
];

/** [answer on the button, action, replies]. {facts} is filled from the records. */
export const ANSWERS = [
  ['I cannot begin', 'five', ['You do not need to feel ready. You need five minutes. Then you may stop, no argument.', 'Do not start studying. Just open the video and let it play. That is the whole task.',
    'Beginning is a door, not a mountain. Five minutes gets your foot in.', 'Motivation usually shows up after the start. Go and meet it.']],
  ['It is new and scary', 'new', ['Scary and difficult are different things. Let us check which one it is.', 'New topics look their worst from outside. Take one look, not the whole subject.',
    'Rate how scary it looks. Watch five minutes. Then rate it again.', 'Every subject you know now was new once. You learnt those too.']],
  ['I am tired', 'five', ['Slept badly? Take a 20-minute nap with an alarm, then five minutes of video.', 'Water, face wash, two minutes of walking. Then five minutes. If you are still tired, rest properly.',
    'Tired is allowed. Scrolling is not rest, though. Choose real rest or five minutes.', 'Pick the friendliest subject on your list. Five minutes, sitting up.']],
  ['I feel far behind', 'plan', ['Behind is a feeling. Here is the count: {facts}', 'You cannot watch last month\'s videos. You can watch today\'s.', 'Nothing to pay back. Today\'s number is the only number.', 'The plan starts from today, every day. Look at it, then do one.']],
  ['I am not good enough', 'proof', ['That is a feeling, and it is real. This is the record: {facts}', 'Someone not good enough would not have this on file: {facts}', 'You would never say that to a friend with this record: {facts}', 'Do not argue with the thought. Bring it along and press play. {facts}']],
  ['Nothing. I am ready', 'five', ['Then why are we talking? Go.', 'Good. Phone down, video on, now.', 'Excellent. One subject, one video, no speeches.', 'Say less. Press start.']],
];

/** Under the progress ring. {n} is what is left today. */
export const PUSH = {
  morning: ['{n} to go today. The first one before the phone wins your morning.', 'Morning brain is your best brain. Give it a video, not a feed.', '{n} on the list. Start with the hardest one.', 'One video before noon and the day is already yours.', 'The day is empty and clean. Put a video in it first.'],
  afternoon: ['{n} still waiting. Sit down before the evening does.', 'Half the day is left. That is plenty, if it starts now.', '{n} to go. Not later. After this sentence.', 'The post-lunch slump respects nobody. Beat it with one video.', 'No rescue mission needed. Just the next video.'],
  evening: ['{n} left and the evening is still open. Use it.', 'Finish the list, then relax without guilt. In that order.', '{n} to go. A quiet evening is a gift. Spend it well.', 'You will not feel more like it at eleven. Start now.', 'One more tonight is one less waiting tomorrow.'],
  partial: ['Good start. Do not admire it for too long. {n} more.', 'You are warm now. The next one is easier than the first.', '{n} left. Stopping here would be such a waste of momentum.', 'That is how it is done. Again.', 'Halfway people are common. Finish.'],
  done: ['Target met. Anything more today is a head start.', 'List finished. That was you, not luck.', 'Done for today. One extra brings the finish line closer, sleep brings it closer too.', 'You said it, you did it. Keep that habit.'],
};

/** After a video is counted. Praise for the act, never for being clever. */
export const VIDEO_CHEERS = [
  'Counted. Now the next one, before the chair gets cold.', 'You pressed play and stayed. That is the skill.', 'One less. The list is getting nervous.', 'Done is a beautiful word. Collect more.', 'That one was not luck. You sat through it.', 'Good. Say three things from it aloud.',
  'You did the thing you did not feel like doing.', 'Finished and filed. Next.', 'Look at the number move. You moved it.', 'Do not call it small. It was on the list and now it is not.', 'Close your eyes, recall one table, then go again.', 'Your exam day just got a little easier.',
  'Strong work. Do not talk yourself out of it.', 'A video finished on a hard day counts double in courage.', 'Another one that can never be pending again.', 'That is what consistency looks like. Boring and brilliant.', 'You kept a promise to yourself.', 'Stretch, sip, sit. One more.',
  'The syllabus lost that round.', 'No "only" allowed. You finished a video.', 'Write down one point you will forget by Friday.', 'You are building proof. Keep building.', 'The next one is already waiting. Do not be rude.', 'Fast is just steady without the scrolling.',
  'It looked longer from the outside, did it not?', 'You started. You stayed. You finished. In that order, every time.', 'Phone still down? Good. Next video.', 'Somebody is getting very hard to stop.', 'Take the credit. It has your name on it.', 'One more brick, properly laid.',
];

export const CREDIT_LINES = ['{done} today. You planned it and you did it. Take the credit before your mind files it under "nothing".', 'Target met: {done}. Not luck, not an easy day. You.', '{done} finished. If a friend did this, you would clap. So clap.', 'You are about to say "it was only {done}". Do not. It was the target.'];
export const WIN_PROMPTS = ['What did you do today that was a little hard?', 'What went better than you expected?', 'What did you do even though you did not feel like it?', 'What would a friend praise you for today?', 'What do you understand now that you did not last week?'];
export const SLEEP_LINES = ['The plan is set. The next useful thing you can do is sleep.', 'Phone away from the bed. Tomorrow\'s first video needs a rested head.', 'Late-night guilt teaches nothing. Sleep does. Good night.'];
export const LATE_LINES = ['Up {late} minutes after the plan. That is information, not a verdict. Curtains open, water, five minutes.', '{late} minutes late. Nothing to pay back. Feet on the floor, light on, start.'];
export const EARLY_LINES = ['On time! Now light and water, before the pillow makes an offer.', 'You are up. The hardest negotiation of the day is over and you won.', 'On time. Open the curtains and let the morning finish the job.'];

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
export const pick = (list, seed) => list[((seed % list.length) + list.length) % list.length];

export function pushLine({ hour, done, goal, seed }) {
  const kind = done >= goal ? 'done' : done ? 'partial' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  return fill(pick(PUSH[kind], seed), { n: goal - done });
}

export const FIRST_LOOK = ['Open the video list. Only look at it for two minutes.', 'Play the first five minutes. Notes stay closed.', 'Finish that one video. Then count it.'];

/** How many first looks turned out easier than they looked. */
export function braveCount(brave) {
  const rated = Object.values(brave).filter((b) => b.after);
  return { rated: rated.length, easier: rated.filter((b) => b.after < b.before).length };
}
