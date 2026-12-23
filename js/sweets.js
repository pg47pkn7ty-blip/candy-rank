// sweets.js: the drawings. Eight original sweets, asleep or awake, and the jar.
// Each function returns a list of [tag, attributes, children] for app.js to build.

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

/** Bodies. Each has a face position [x, y]. */
const BODIES = [
  { // laddoo
    face: [50, 52],
    draw: ([a, b, c]) => [circle(50, 53, 37, b), circle(50, 50, 37, a),
      ...[[24, 40], [34, 26], [52, 20], [70, 30], [78, 48], [28, 66], [44, 78], [64, 75], [75, 64]].map(([x, y]) => circle(x, y, 3.4, c)),
      shine(33, 32, 8, 4)],
  },
  { // macaron
    face: [50, 32],
    draw: ([a, b, c]) => [path('M12 62h76c0 18-12 25-38 25S12 80 12 62Z', b), rect(10, 50, 80, 15, 7.5, c),
      path('M12 52C12 24 28 12 50 12s38 12 38 40Z', a), rect(9, 47, 82, 8, 4, b), shine(30, 26, 8, 4)],
  },
  { // wrapped toffee
    face: [50, 50],
    draw: ([a, b, c]) => [path('M24 50 5 33q-3 8 1 17-4 9-1 17Z', b), path('M76 50l19-17q3 8-1 17 4 9 1 17Z', b),
      rect(18, 27, 64, 48, 22, b), rect(18, 24, 64, 48, 22, a), path('M28 25l-5 7v32l5 7h5V25Zm39 0v46h5l5-7V32l-5-7Z', c, { opacity: 0.75 }), shine(43, 32, 7, 3, 0)],
  },
  { // ice pop
    face: [50, 42],
    draw: ([a, b, c]) => [rect(44, 70, 12, 26, 6, '#e8b878'), path('M22 40a28 28 0 0 1 56 0v34a7 7 0 0 1-7 7H29a7 7 0 0 1-7-7Z', b),
      path('M22 38a28 28 0 0 1 56 0v33a7 7 0 0 1-7 7H29a7 7 0 0 1-7-7Z', a), path('M22 60q7 7 14 0t14 0 14 0 14 0v11a7 7 0 0 1-7 7H29a7 7 0 0 1-7-7Z', c), shine(33, 25, 7, 4)],
  },
  { // cupcake
    face: [50, 72],
    draw: ([a, b, c]) => [path('M20 56h60l-8 34a6 6 0 0 1-6 5H34a6 6 0 0 1-6-5Z', c), path('M20 56h60l-2 9H22Z', b),
      path('M16 54c-6-14 6-20 12-20 0-12 12-18 22-22 12 6 22 10 22 22 8 0 18 8 12 20a8 8 0 0 1-8 5H24a8 8 0 0 1-8-5Z', a),
      circle(50, 11, 7, '#ff5470'), rect(33, 35, 8, 3, 1.5, '#fff', { transform: 'rotate(30 37 36)' }), rect(57, 30, 8, 3, 1.5, '#fff', { transform: 'rotate(-30 61 31)' }), rect(60, 44, 8, 3, 1.5, '#fff'), rect(40, 47, 8, 3, 1.5, '#fff', { transform: 'rotate(-20 44 48)' })],
  },
  { // kaju katli
    face: [50, 48],
    draw: ([a, b, c]) => [path('M44 14q6-6 12 0l34 32q6 6 0 12L56 90q-6 6-12 0L10 58q-6-6 0-12Z', b),
      path('M44 9q6-6 12 0l34 32q6 6 0 12L56 85q-6 6-12 0L10 53q-6-6 0-12Z', a), path('M46 17q4-4 8 0l12 11q-16 10-32 0Z', c), path('M40 74q10-6 20 0l-6 6q-4 4-8 0Z', c), shine(27, 38, 7, 3, -42)],
  },
  { // candy floss
    face: [50, 42],
    draw: ([a, b, c]) => [path('M42 66h16l-6 31h-4Z', '#fff'), path('M42 66h16l-1 6-14 4Z', c),
      ...[[30, 48, 21], [70, 48, 21], [50, 56, 20]].map(([x, y, r]) => circle(x, y, r, b)), ...[[32, 34, 20], [66, 33, 20], [50, 24, 20], [50, 44, 26], [27, 45, 18], [73, 45, 18]].map(([x, y, r]) => circle(x, y, r, a)), shine(38, 16, 8, 4)],
  },
  { // star biscuit
    face: [50, 52],
    draw: ([a, b, c]) => {
      const star = (dy) => `M50 ${10 + dy}l12 24 27 4-20 19 5 27-24-13-24 13 5-27-20-19 27-4Z`;
      const round = { 'stroke-width': 12, 'stroke-linejoin': 'round' };
      return [path(star(4), b, { stroke: b, ...round }), path(star(0), a, { stroke: a, ...round }),
        ...[[50, 18], [84, 41], [71, 80], [29, 80], [16, 41]].map(([x, y]) => circle(x, y, 3.2, c)), shine(37, 32, 5, 3)];
    },
  },
];

/** awake: open eyes and a smile. Otherwise asleep. */
export function sweet(index, awake) {
  const body = BODIES[index % BODIES.length];
  const [x, y] = body.face;
  const ink = '#4a1d3d';
  const line = { stroke: ink, 'stroke-width': 2.8, 'stroke-linecap': 'round', fill: 'none' };
  const face = awake
    ? [circle(x - 11, y, 4.6, ink), circle(x + 11, y, 4.6, ink), circle(x - 9.4, y - 1.7, 1.6, '#fff'), circle(x + 12.6, y - 1.7, 1.6, '#fff'),
      path(`M${x - 5} ${y + 5}q5 6 10 0`, 'none', line)]
    : [path(`M${x - 15} ${y}q4 4 8 0`, 'none', line), path(`M${x + 7} ${y}q4 4 8 0`, 'none', line), circle(x, y + 7, 2.2, ink)];
  return [...body.draw(colorOf(index)), circle(x - 18, y + 6, 4, '#ff5f8f', { opacity: 0.45 }), circle(x + 18, y + 6, 4, '#ff5f8f', { opacity: 0.45 }), ...face];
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
