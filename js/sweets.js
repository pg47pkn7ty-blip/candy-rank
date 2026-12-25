// sweets.js: the drawings. Eight original sweets, asleep or awake, and the jar.
// Each function returns a list of [tag, attributes, children] for app.js to build.

import { hat } from './season.js';

export const COLORS = [
  ['#ffb53d', '#dc8200', '#ffe0a3'], ['#ff7db8', '#d63b86', '#ffd0e6'], ['#5fbcff', '#1b7fd0', '#cdeaff'],
  ['#4fd6b0', '#17947a', '#c4f5e7'], ['#b78bff', '#7540d0', '#e4d5ff'], ['#ffdf5c', '#cf9d00', '#fff4c2'],
  ['#ff8f78', '#d84f36', '#ffd8cf'], ['#a8e05f', '#659c1c', '#e3f8c6'],
];

export const colorOf = (index) => COLORS[(index + Math.floor(index / 8) * 3) % 8];

const circle = (cx, cy, r, fill, extra = {}) => ['circle', { cx, cy, r, fill, ...extra }];
const path = (d, fill, extra = {}) => ['path', { d, fill, ...extra }];
const rect = (x, y, width, height, rx, fill, extra = {}) => ['rect', { x, y, width, height, rx, fill, ...extra }];
const shine = (cx, cy, rx, ry, turn = -30) =>
  ['ellipse', { cx, cy, rx, ry, fill: '#fff', opacity: 0.6, transform: `rotate(${turn} ${cx} ${cy})` }];

/** Bodies. Each has a face position [x, y] and a top edge for hats. */
const BODIES = [
  { // chocolate truffle
    face: [50, 48], top: 13,
    draw: ([a, b, c]) => [circle(50, 48, 36, '#8a4b2c'), circle(50, 46, 35, '#c08153'),
      path('M17 40C20 22 34 11 50 11s30 11 33 29c-5 7-10 5-13-1-4 6-9 5-12-1-4 8-11 8-15 0-4 6-9 6-12 0-4 7-9 8-14 2Z', '#7a3f24'),
      ...[[34, 24, 25], [48, 17, -30], [62, 25, 50], [46, 30, 10], [73, 34, -20]].map(([x, y, r]) => rect(x - 4, y - 1.5, 8, 3, 1.5, c, { transform: `rotate(${r} ${x} ${y})` })),
      path('M14 62h72l-9 28a6 6 0 0 1-6 4H29a6 6 0 0 1-6-4Z', a), ...[26, 38, 50, 62, 74].map((x) => path(`M${x} 64l${(50 - x) * 0.2} 28`, 'none', { stroke: b, 'stroke-width': 3, 'stroke-linecap': 'round' }))],
  },
  { // macaron
    face: [50, 32], top: 12,
    draw: ([a, b, c]) => [path('M12 62h76c0 18-12 25-38 25S12 80 12 62Z', b), rect(10, 50, 80, 15, 7.5, c),
      path('M12 52C12 24 28 12 50 12s38 12 38 40Z', a), rect(9, 47, 82, 8, 4, b), shine(30, 26, 8, 4)],
  },
  { // wrapped toffee
    face: [50, 50], top: 24,
    draw: ([a, b, c]) => [path('M24 50 5 33q-3 8 1 17-4 9-1 17Z', b), path('M76 50l19-17q3 8-1 17 4 9 1 17Z', b),
      rect(18, 27, 64, 48, 22, b), rect(18, 24, 64, 48, 22, a), path('M28 25l-5 7v32l5 7h5V25Zm39 0v46h5l5-7V32l-5-7Z', c, { opacity: 0.75 }), shine(43, 32, 7, 3, 0)],
  },
  { // iced croissant
    face: [50, 40], top: 17,
    draw: ([a, , c]) => [path('M6 74C2 40 24 19 50 19s48 21 44 55c-1 11-13 12-17 3-5-12-15-18-27-18s-22 6-27 18c-4 9-16 8-17-3Z', '#bd7120'),
      path('M6 70C2 36 24 15 50 15s48 21 44 55c-1 11-13 12-17 3-5-12-15-18-27-18s-22 6-27 18c-4 9-16 8-17-3Z', '#f3b45f'),
      path('M27 24q-3 16 4 34M73 24q3 16-4 34M11 46q9 5 16 16M89 46q-9 5-16 16', 'none', { stroke: '#c98230', 'stroke-width': 3, 'stroke-linecap': 'round' }),
      path('M31 20q19-9 38 0-2 9-7 4-3 8-8 1-4 8-9 0-4 6-7-1-5 4-7-4Z', a), rect(42, 17, 7, 2.8, 1.4, c), rect(54, 19, 7, 2.8, 1.4, c), shine(18, 42, 4, 8, 25)],
  },
  { // cupcake
    face: [50, 72], top: 9,
    draw: ([a, b, c]) => [path('M20 56h60l-8 34a6 6 0 0 1-6 5H34a6 6 0 0 1-6-5Z', c), path('M20 56h60l-2 9H22Z', b),
      path('M16 54c-6-14 6-20 12-20 0-12 12-18 22-22 12 6 22 10 22 22 8 0 18 8 12 20a8 8 0 0 1-8 5H24a8 8 0 0 1-8-5Z', a),
      circle(50, 11, 7, '#ff5470'), rect(33, 35, 8, 3, 1.5, '#fff', { transform: 'rotate(30 37 36)' }), rect(57, 30, 8, 3, 1.5, '#fff', { transform: 'rotate(-30 61 31)' }), rect(60, 44, 8, 3, 1.5, '#fff'), rect(40, 47, 8, 3, 1.5, '#fff', { transform: 'rotate(-20 44 48)' })],
  },
  { // slice of cake
    face: [50, 63], top: 22,
    draw: ([a, b, c]) => [rect(8, 38, 84, 54, 8, '#d99b55'), rect(8, 36, 84, 53, 8, '#ffe0ab'), rect(8, 72, 84, 8, 0, c), rect(8, 72, 84, 2.5, 0, b, { opacity: 0.35 }),
      path('M8 42 56 20q5-2 10 0l22 11q4 2 4 7v8q-5 9-11 1-5 11-12 0-5 8-11 0-6 13-13 0-5 8-11 0-6 11-13 0-5 8-11 0-3 5-3-5Z', a), path('M16 40 57 23q4-2 8 0l17 9Z', '#fff', { opacity: 0.45 }),
      path('M60 7c9-5 14 2 10 9-3 6-6 9-10 11-4-2-7-5-10-11-4-7 1-14 10-9Z', '#ec2f50'), path('M52 7q8-8 16 0-8 5-16 0Z', '#2fa866')],
  },
  { // candy floss
    face: [50, 42], top: 7,
    draw: ([a, b, c]) => [path('M42 66h16l-6 31h-4Z', '#fff'), path('M42 66h16l-1 6-14 4Z', c),
      ...[[30, 48, 21], [70, 48, 21], [50, 56, 20]].map(([x, y, r]) => circle(x, y, r, b)), ...[[32, 34, 20], [66, 33, 20], [50, 24, 20], [50, 44, 26], [27, 45, 18], [73, 45, 18]].map(([x, y, r]) => circle(x, y, r, a)), shine(38, 16, 8, 4)],
  },
  { // star biscuit
    face: [50, 52], top: 9,
    draw: ([a, b, c]) => {
      const star = (dy) => `M50 ${10 + dy}l12 24 27 4-20 19 5 27-24-13-24 13 5-27-20-19 27-4Z`;
      const round = { 'stroke-width': 12, 'stroke-linejoin': 'round' };
      return [path(star(4), b, { stroke: b, ...round }), path(star(0), a, { stroke: a, ...round }),
        ...[[50, 18], [84, 41], [71, 80], [29, 80], [16, 41]].map(([x, y]) => circle(x, y, 3.2, c)), shine(37, 32, 5, 3)];
    },
  },
];

const BOW = [path('M50 9 34 1q-4 8 0 17Zm0 0 16-8q4 8 0 17Z', '#ff4f8b'), circle(50, 9, 4.5, '#c81e5e')];
const CROWN = [path('M32 18 29-1l11 8L50-6l10 13 11-8-3 19Z', '#ffd02e', { stroke: '#d99a00', 'stroke-width': 2, 'stroke-linejoin': 'round' }),
  circle(50, 11, 2.6, '#ff4f8b'), circle(40, 12, 2, '#5fbcff'), circle(60, 12, 2, '#4fd6b0')];

/** awake: open eyes and a smile. Otherwise asleep. wears: '', 'bow' (halfway) or 'crown' (all videos done).
 *  season: a seasonal hat for awake sweets with neither. */
export function sweet(index, awake, wears = '', season = '') {
  const body = BODIES[index % BODIES.length];
  const [x, y] = body.face;
  const ink = '#4a1d3d';
  const line = { stroke: ink, 'stroke-width': 2.8, 'stroke-linecap': 'round', fill: 'none' };
  const face = awake
    ? [circle(x - 11, y, 4.6, ink), circle(x + 11, y, 4.6, ink), circle(x - 9.4, y - 1.7, 1.6, '#fff'), circle(x + 12.6, y - 1.7, 1.6, '#fff'),
      path(`M${x - 5} ${y + 5}q5 6 10 0`, 'none', line)]
    : [path(`M${x - 15} ${y}q4 4 8 0`, 'none', line), path(`M${x + 7} ${y}q4 4 8 0`, 'none', line), circle(x, y + 7, 2.2, ink)];
  return [...body.draw(colorOf(index)), circle(x - 18, y + 6, 4, '#ff5f8f', { opacity: 0.45 }), circle(x + 18, y + 6, 4, '#ff5f8f', { opacity: 0.45 }), ...face,
    ...(wears === 'crown' ? CROWN : wears === 'bow' ? BOW : awake && season ? hat(season, body.top) : [])];
}

/** A cutting-chai glass or a coffee mug. level: 1 full to 0 empty. */
export function cup(drink, level, steam = false) {
  const full = Math.max(0, Math.min(1, level));
  const tea = drink === 'tea';
  const ink = '#4a1d3d';
  const line = { stroke: ink, 'stroke-width': 2.6, 'stroke-linecap': 'round', fill: 'none' };
  const y = 88 - 52 * full;
  const body = tea
    ? [path('M25 28h50l-7 60a6 6 0 0 1-6 5H38a6 6 0 0 1-6-5Z', '#e9f6ff', { stroke: '#9fcbe4', 'stroke-width': 3 }),
      full > 0.02 ? path(`M${25 + (y - 28) * 0.117 + 2} ${y}H${75 - (y - 28) * 0.117 - 2}L67 88a4 4 0 0 1-4 3H37a4 4 0 0 1-4-3Z`, '#cf7f3a') : null,
      full > 0.1 ? rect(25 + (y - 28) * 0.117 + 2, y - 2, 46 - (y - 28) * 0.234, 5, 2.5, '#f0b77d') : null, path('M34 36l4 40', 'none', { stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0.7 })]
    : [path('M74 42h8a13 13 0 0 1 0 28h-9', 'none', { stroke: '#d63b86', 'stroke-width': 7 }), rect(20, 30, 56, 62, 14, '#d63b86'), rect(20, 28, 56, 60, 14, '#ff7db8'),
      ['ellipse', { cx: 48, cy: 33, rx: 25, ry: 6, fill: '#c22f77' }], full > 0.02 ? ['ellipse', { cx: 48, cy: 33 + (1 - full) * 2, rx: 6 + 17 * full, ry: 1.5 + 3.5 * full, fill: '#6b3a1e' }] : null,
      path('M30 46v24', 'none', { stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0.6 })];
  const x = tea ? 50 : 48;
  return [...body, circle(x - 9, 60, 3.8, ink), circle(x + 9, 60, 3.8, ink), circle(x - 7.8, 58.6, 1.3, '#fff'), circle(x + 10.2, 58.6, 1.3, '#fff'),
    path(`M${x - 4} 65q4 5 8 0`, 'none', line), circle(x - 16, 66, 3.4, '#ff5f8f', { opacity: 0.5 }), circle(x + 16, 66, 3.4, '#ff5f8f', { opacity: 0.5 }),
    ...(steam ? [38, 50, 62].map((sx, i) => path(`M${sx} 21q-5-5 0-10t0-10`, 'none', { stroke: 'var(--steam)', 'stroke-width': 3.5, 'stroke-linecap': 'round', class: `steam s${i}` })) : [])].filter(Boolean);
}

export const JAR_SIZE = 30;

/** A jar with 0 to 30 round sweets. */
export function jar(count) {
  const balls = [];
  for (let i = 0; i < Math.min(count, JAR_SIZE); i += 1) {
    const row = Math.floor(i / 6);
    const x = 27 + (i % 6) * 13.2 + (row % 2 ? 3 : -3);
    const y = 113 - row * 14.5;
    const [a, b] = COLORS[(i * 3 + row) % 8];
    balls.push(circle(x, y + 1, 7.4, b), circle(x, y - 0.4, 7, a), circle(x - 2.2, y - 3, 1.8, '#fff', { opacity: 0.8 }));
  }
  return [
    path('M14 46q0-12 12-14h68q12 2 12 14v64q0 14-14 14H28q-14 0-14-14Z', 'var(--glass)', { stroke: 'var(--glass-edge)', 'stroke-width': 3 }),
    ...balls,
    rect(22, 14, 76, 18, 8, '#ff7db8'), rect(22, 24, 76, 8, 4, '#d63b86'), rect(30, 18, 30, 4, 2, '#fff', { opacity: 0.6 }),
    path('M23 52v46', 'none', { stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0.55 }),
  ];
}
