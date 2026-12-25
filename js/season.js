// season.js: winter, Christmas and the birthday. Dates, words and drawings. Edit freely.
// Outside December to February the app returns to its candy look by itself.

/** What a date is dressed as: 'birthday', 'christmas', 'winter' or ''. key: 'YYYY-MM-DD'. */
export function seasonOf(key) {
  const day = key.slice(5);
  if (day === '12-25') return 'birthday';
  if (day >= '12-15' || day <= '01-06') return 'christmas';
  return day >= '12-01' || day < '03-01' ? 'winter' : '';
}

/** The card opens by itself on the day, or up to 31 December when the app was not opened earlier. */
export const cardDue = (key, seenYear) => key.slice(5) >= '12-25' && String(seenYear || '') !== key.slice(0, 4);

export function greeting(key) {
  const day = key.slice(5);
  if (day === '12-25') return 'Happy Birthday!';
  if (day === '12-24' || day === '12-26') return 'Merry Christmas!';
  if (day === '01-01') return 'Happy New Year!';
  return 'Today';
}

/** Replaces the two daily lines on these days. */
export const DAY_LINES = {
  '12-24': { affirmation: 'I have worked hard this year. I am allowed to feel festive.', study: 'One video, then something warm to drink.' },
  '12-25': { affirmation: 'Today I am celebrated, not measured.', study: 'Birthday rule: cake first. The syllabus can wait one day.' },
  '12-26': { affirmation: 'I carry yesterday\'s joy into today\'s page.', study: 'Leftover cake counts as study fuel. One gentle video to restart.' },
  '01-01': { affirmation: 'New year, same brave heart.', study: 'Begin small. One video is a very good first page.' },
};

/** Added to the cheers while the season lasts. */
export const SEASON_CHEERS = {
  birthday: ['Happy Birthday, gorgeous!', 'The best gift under the tree is you.', 'Born on Christmas. Of course you sparkle.', 'More cake for the birthday girl!', 'Make a wish. I am holding the candles.',
    'Even the snow came down to wish you.', 'Queen of the day, crown and all.'],
  christmas: ['You are on the nice list. I checked twice.', 'Sparkle like the tree, study like the star.', 'Jingle all the way to that rank!', 'One more video, one more light on the tree.', 'Warm socks, warm cup, warm brain.', 'You are the star on top.'],
  winter: ['Blanket on, video on, world off.', 'Snowflakes are small too. Look what they do together.', 'Warm hands, sharp mind.', 'Cosy is a study strategy.', 'Cocoa thoughts and clever notes.', 'Even slow snow covers the whole hill.'],
};

const circle = (cx, cy, r, fill, extra = {}) => ['circle', { cx, cy, r, fill, ...extra }];
const ellipse = (cx, cy, rx, ry, fill, extra = {}) => ['ellipse', { cx, cy, rx, ry, fill, ...extra }];
const path = (d, fill, extra = {}) => ['path', { d, fill, ...extra }];
const rect = (x, y, width, height, rx, fill, extra = {}) => ['rect', { x, y, width, height, rx, fill, ...extra }];
const line = (stroke, width) => ({ stroke, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
const INK = '#4a1d3d';
const LIGHTS = ['#ffd84d', '#ff6b8b', '#7fe6c8', '#8fd0ff', '#ffb37a'];

/** A hat for a sweet whose top edge is at y = top. */
export function hat(kind, top) {
  const move = { transform: `translate(0 ${top - 14})` };
  const parts = {
    christmas: [path('M27 16C30-6 58-14 74-3 84 4 86 12 85 17 78 9 73 11 73 17Z', '#e02846'), path('M60-7C74-4 80 6 73 16', 'none', line('#ab1230', 2.5)), circle(85, 18, 6.5, '#fff'), rect(22, 11, 56, 11, 5.5, '#fff')],
    birthday: [path('M31 18 50-9 69 18Q50 24 31 18Z', '#ff5fa2'), path('M37 10 58 3l5 7-29 9Zm8-12 5-7 5 7-9 4Z', '#ffd84d'), circle(50, -5, 5, '#7fe6c8')],
    winter: [path('M27 16C27-8 73-8 73 16Z', '#3f7df0'), path('M38 14Q38 2 46-1M50 14V-2M62 14Q62 2 54-1', 'none', line('#a9c8ff', 2.5)), circle(50, -4, 6, '#fff'), rect(23, 11, 54, 11, 5.5, '#ffd0e6')],
  }[kind] || [];
  return parts.map(([tag, props]) => [tag, { ...props, ...move }]);
}

const face = (x, y) => [circle(x - 7, y, 2.8, INK), circle(x + 7, y, 2.8, INK), circle(x - 6, y - 1, 1, '#fff'), circle(x + 8, y - 1, 1, '#fff'),
  circle(x - 12, y + 4, 2.6, '#ff5f8f', { opacity: 0.5 }), circle(x + 12, y + 4, 2.6, '#ff5f8f', { opacity: 0.5 }), path(`M${x - 3.5} ${y + 3.5}q3.5 4 7 0`, 'none', line(INK, 1.9))];

const pine = (x, base, size, lit) => {
  const w = size * 0.4;
  const tier = (y, k) => path(`M${x} ${base - size * y}L${x + w * k} ${base - size * (y - 0.42)}Q${x} ${base - size * (y - 0.5)} ${x - w * k} ${base - size * (y - 0.42)}Z`, k === 1 ? '#0c6b4d' : k > 0.7 ? '#118260' : '#189a72');
  const bulbs = [[0, 0.72], [-0.16, 0.5], [0.18, 0.47], [-0.26, 0.24], [0.02, 0.27], [0.27, 0.2]];
  return [rect(x - size * 0.05, base - size * 0.12, size * 0.1, size * 0.16, 1, '#7a4a2a'), tier(0.52, 1), tier(0.76, 0.78), tier(1, 0.55),
    path(`M${x} ${base - size}l${w * 0.24} ${size * 0.17}q${-w * 0.24} ${size * 0.06} ${-w * 0.48} 0Z`, '#fff'),
    ...(lit ? [...bulbs.map(([dx, y], i) => circle(x + dx * size, base - size * y, 2.6, LIGHTS[i % 5], { class: `bulb u${i % 3}` })),
      path(`M${x} ${base - size - 9}l2.6 5.6 6 .7-4.5 4.1 1.3 6-5.4-3-5.4 3 1.3-6-4.5-4.1 6-.7Z`, '#ffd84d')] : [])];
};

const gift = (x, y, w, h, box, ribbon) => [rect(x, y, w, h, 2.5, box), rect(x + w / 2 - 2, y, 4, h, 0, ribbon), rect(x - 1.5, y - 3, w + 3, 6, 2, box), rect(x + w / 2 - 2, y - 3, 4, 6, 0, ribbon),
  path(`M${x + w / 2} ${y - 3}q-10-9-9 0Zm0 0q10-9 9 0Z`, ribbon)];

/** The snowy scene on Today (viewBox 0 0 360 118). */
export function scene(season) {
  const birthday = season === 'birthday';
  const festive = birthday || season === 'christmas';
  return [
    path('M0 74Q60 44 130 66T270 56Q320 46 360 62V118H0Z', '#8fb9dd'),
    ...pine(26, 80, 44, false), ...pine(334, 76, 50, false), ...pine(306, 78, 36, false),
    path('M0 92Q70 66 170 84T360 78V118H0Z', '#dcedf9'),
    ...pine(76, 100, 78, festive),
    // snowman
    ellipse(196, 110, 30, 5, '#a9c9e2'), circle(196, 88, 23, '#fff'), circle(196, 54, 17, '#fff'), circle(196, 84, 2.3, INK), circle(196, 93, 2.3, INK),
    path('M217 84l17-13m-5 4 1-7M175 84l-17-10', 'none', line('#7a4a2a', 3)), ...face(196, 52), path('M181 67q15 9 30 0l2 6q-17 9-34 0Zm20 6 9 1-1 16-8-1Z', '#e02846'),
    ...hat(festive ? 'christmas' : 'winter', 14).map(([tag, p]) => [tag, { ...p, transform: `translate(161 28) scale(0.7)` }]),
    ...(birthday ? [ // a small cake
      rect(247, 84, 54, 24, 5, '#8a4b2c'), rect(255, 66, 38, 20, 5, '#ff8fc0'), path('M247 89q0-7 6-7h42q6 0 6 7v3q-5 6-9 0-4.5 6-9 0-4.5 6-9 0-4.5 6-9 0-4.5 6-9 0-4.5 6-9 0Z', '#fff'), rect(255, 72, 38, 4, 2, '#fff'),
      ...[264, 274, 284].flatMap((x, i) => [rect(x - 1.7, 54, 3.4, 13, 1, LIGHTS[i + 1]), ellipse(x, 49, 2.6, 4.4, '#ffd84d', { class: `bulb u${i}` })])]
      : festive ? [...gift(250, 84, 26, 22, '#e02846', '#ffd84d'), ...gift(281, 91, 19, 15, '#3f7df0', '#fff')]
        : [ellipse(272, 104, 26, 4, '#a9c9e2'), rect(258, 84, 26, 20, 7, '#d63b86'), path('M284 88h4a5 5 0 0 1 0 11h-5', 'none', line('#d63b86', 4)), ellipse(271, 85, 11, 3, '#5b2e18'), rect(265, 80, 6, 6, 2, '#fff'), rect(272, 81, 6, 6, 2, '#fff')]),
    path('M0 106Q90 92 190 106T360 100V118H0Z', '#ffffff'),
  ];
}

/** A string of bulbs (viewBox 0 0 360 26). */
export function lights() {
  const bulbs = Array.from({ length: 13 }, (_, i) => {
    const x = 12 + i * 28;
    const t = ((x % 120) / 120) * 2 - 1;
    const y = 3 + 9 * (1 - t * t);
    return [rect(x - 2, y - 1, 4, 5, 1, '#0a1d38'), ellipse(x, y + 9, 4.2, 6, LIGHTS[i % 5], { class: `bulb u${i % 3}` })];
  });
  return [path('M0 3Q60 21 120 3Q180 21 240 3Q300 21 360 3', 'none', { stroke: '#0a1d38', 'stroke-width': 2 }), ...bulbs.flat()];
}

export const CANDLES = 5;

/** The big birthday cake (viewBox 0 0 220 190). lit: candles still burning. */
export function cake(lit) {
  const drip = (x, y, w, n, fill) => {
    const step = w / n;
    return path(`M${x} ${y + 8}q0-10 10-10h${w - 20}q10 0 10 10v4${Array.from({ length: n }, (_, i) => `q${-step / 2} ${i % 2 ? 20 : 11} ${-step} 0`).join('')}Z`, fill);
  };
  return [
    ellipse(110, 178, 100, 10, '#b4d0e6'), ellipse(110, 174, 98, 9, '#fff'),
    rect(24, 116, 172, 58, 12, '#7d4226'), rect(24, 146, 172, 8, 0, '#ffd9a0'), drip(24, 114, 172, 10, '#fff3f8'),
    rect(52, 66, 116, 54, 12, '#ff8fc0'), drip(52, 64, 116, 8, '#5b2e18'),
    ...[36, 62, 88, 114, 140, 166, 186].map((x, i) => circle(x, 165, 4, LIGHTS[i % 5])),
    ...[70, 152].flatMap((x) => [path(`M${x} 48c10-6 15 2 11 9-3 6-7 9-11 11-4-2-8-5-11-11-4-7 1-15 11-9Z`, '#e8284a'), path(`M${x - 7} 47q7-7 14 0-7 5-14 0Z`, '#189a72')]),
    ...Array.from({ length: CANDLES }, (_, i) => {
      const x = 82 + i * 14;
      return [rect(x - 3, 40, 6, 28, 2, LIGHTS[i]), path(`M${x - 3} 50l6-5m-6 14 6-5`, 'none', { stroke: '#fff', 'stroke-width': 1.8 }),
        ...(i < lit ? [ellipse(x, 29, 5, 9, '#ffb02e', { class: `bulb u${i % 3}` }), ellipse(x, 32, 2.6, 5, '#fff4c2')]
          : [path(`M${x} 36q-4-5 0-10t0-9`, 'none', { ...line('#8fa9c4', 2), opacity: 0.8 })])];
    }).flat(),
    ...face(110, 99).map(([tag, p]) => [tag, { ...p, transform: 'translate(-44 -39.6) scale(1.4)' }]),
  ];
}

/** The closed gift box (viewBox 0 0 220 190). */
export const giftBox = () => [
  ellipse(110, 176, 84, 9, '#b4d0e6'), rect(42, 82, 136, 92, 8, '#c4183c'), rect(88, 82, 44, 92, 0, '#ffd84d'), rect(32, 60, 156, 30, 8, '#e02846'), rect(88, 60, 44, 30, 0, '#ffe58f'),
  path('M110 60C84 58 58 46 66 28 74 12 104 28 110 58 116 28 146 12 154 28 162 46 136 58 110 60Z', '#ffd84d', line('#d99a00', 3)), circle(110, 57, 9, '#ffe58f', { stroke: '#d99a00', 'stroke-width': 3 }),
  ...face(110, 128).map(([tag, p]) => [tag, { ...p, transform: 'translate(-44 -51.2) scale(1.4)' }]),
];
