// jewels.js: the jewellery drawings. Nineteen pieces, three loose gems and the pearl strand.
// Like sweets.js, each function returns a list of [tag, attributes] for app.js to build.

/** [base, dark, light] */
export const GEMS = {
  ruby: ['#f0375c', '#a80f35', '#ff9db0'], sapphire: ['#3f7df0', '#1c459f', '#a9c8ff'], emerald: ['#22b573', '#0b7044', '#9aeac4'],
  amethyst: ['#a262ea', '#6529ab', '#dcbfff'], topaz: ['#ff9130', '#bf5200', '#ffd0a0'], pearl: ['#fbf1e6', '#cdb49c', '#ffffff'],
  diamond: ['#c3ebfb', '#6fb2d0', '#f4fdff'], rose: ['#ff86b5', '#d1427f', '#ffd3e4'], turquoise: ['#2ccbc8', '#0f8587', '#aef3ee'],
};

export const PIECES = [
  ['Ruby ring', 'ring', 'ruby'], ['Pearl jhumkas', 'jhumka', 'pearl'], ['Emerald necklace', 'necklace', 'emerald'], ['Rose bangle', 'bangle', 'rose'],
  ['Diamond maang tikka', 'tikka', 'diamond'], ['Sapphire tiara', 'tiara', 'sapphire'], ['Amethyst pendant', 'pendant', 'amethyst'],
  ['Turquoise anklet', 'anklet', 'turquoise'], ['Pearl nose ring', 'nath', 'pearl'], ['Topaz brooch', 'brooch', 'topaz'],
  ['Diamond ring', 'ring', 'diamond'], ['Ruby jhumkas', 'jhumka', 'ruby'], ['Sapphire necklace', 'necklace', 'sapphire'], ['Emerald bangle', 'bangle', 'emerald'],
  ['Ruby maang tikka', 'tikka', 'ruby'], ['Rose tiara', 'tiara', 'rose'], ['Turquoise pendant', 'pendant', 'turquoise'],
  ['Amethyst brooch', 'brooch', 'amethyst'], ['Diamond necklace', 'necklace', 'diamond'],
].map(([name, type, gem]) => ({ name, type, gem }));

const GOLD = '#f2b632';
const DEEP = '#b87a00';
const PALE = '#ffe39a';

const circle = (cx, cy, r, fill, extra = {}) => ['circle', { cx, cy, r, fill, ...extra }];
const ellipse = (cx, cy, rx, ry, fill, extra = {}) => ['ellipse', { cx, cy, rx, ry, fill, ...extra }];
const path = (d, fill, extra = {}) => ['path', { d, fill, ...extra }];
const shine = (cx, cy, rx, ry, turn = -30) => ellipse(cx, cy, rx, ry, '#fff', { opacity: 0.75, transform: `rotate(${turn} ${cx} ${cy})` });
const round = (stroke, width) => ({ stroke, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
const fix = (n) => Math.round(n * 100) / 100;

/** A gold wire along a path, with a darker edge. */
const wire = (d, width) => [path(d, 'none', round(DEEP, width + 3)), path(d, 'none', round(GOLD, width))];
/** A smooth round stone in a gold setting. */
const stone = (x, y, r, [a, b]) => [circle(x, y, r + 2.6, DEEP), circle(x, y, r + 1.5, GOLD), circle(x, y, r, b), circle(x, y - r * 0.1, r * 0.86, a),
  shine(fix(x - r * 0.3), fix(y - r * 0.4), fix(r * 0.32), fix(r * 0.2))];
const bead = (x, y, r) => [circle(x, y, r, DEEP), circle(x, y - r * 0.12, r * 0.82, GOLD), circle(fix(x - r * 0.25), fix(y - r * 0.35), fix(r * 0.25), '#fff', { opacity: 0.85 })];
/** A hanging teardrop, tip at (x, y), h tall. */
const tear = (x, y, h) => `M${x} ${y}C${fix(x + h * 0.12)} ${fix(y + h * 0.3)} ${fix(x + h * 0.4)} ${fix(y + h * 0.42)} ${fix(x + h * 0.4)} ${fix(y + h * 0.64)}A${fix(h * 0.4)} ${fix(h * 0.38)} 0 0 1 ${fix(x - h * 0.4)} ${fix(y + h * 0.64)}C${fix(x - h * 0.4)} ${fix(y + h * 0.42)} ${fix(x - h * 0.12)} ${fix(y + h * 0.3)} ${x} ${y}Z`;
const drop = (x, y, h, [a, b]) => [path(tear(x, y, h), GOLD, round(DEEP, 2)), path(tear(x, y + h * 0.17, h * 0.74), b), path(tear(x, y + h * 0.19, h * 0.66), a),
  shine(fix(x - h * 0.12), fix(y + h * 0.56), fix(h * 0.06), fix(h * 0.11), 20)];

const ring8 = (x, y, r, start = 22.5) => Array.from({ length: 8 }, (_, i) => {
  const t = ((start + i * 45) * Math.PI) / 180;
  return [fix(x + r * Math.cos(t)), fix(y + r * Math.sin(t))];
});
const poly = (points) => `M${points.map((p) => p.join(' ')).join('L')}Z`;
/** A round-cut stone from above, with facets. */
const brilliant = (x, y, r, [a, b, c]) => {
  const outer = ring8(x, y, r * 0.92);
  const inner = ring8(x, y, r * 0.55, 0);
  return [path(poly(outer), b, round(b, r * 0.16)), path(poly(outer), a),
    ...[4, 5, 6].map((i) => path(poly([outer[i - 1], outer[i], inner[i]]), c, { opacity: 0.8 })),
    ...[0, 1, 2].map((i) => path(poly([outer[(i + 7) % 8], outer[i], inner[i]]), b, { opacity: 0.55 })),
    path(poly(inner), c), path(poly([inner[0], inner[1], inner[2], inner[3]]), a, { opacity: 0.55 }),
    shine(fix(x - r * 0.2), fix(y - r * 0.24), fix(r * 0.2), fix(r * 0.09))];
};

/** Points round an ellipse; angles in degrees, 90 is the bottom. */
const around = (cx, cy, rx, ry, angles) => angles.map((deg) => {
  const t = (deg * Math.PI) / 180;
  return [fix(cx + rx * Math.cos(t)), fix(cy + ry * Math.sin(t))];
});

const TYPES = {
  ring: (g) => [circle(50, 66, 25, 'none', { stroke: DEEP, 'stroke-width': 12 }), circle(50, 66, 25, 'none', { stroke: GOLD, 'stroke-width': 8.5 }),
    path('M27 62a24 24 0 0 0 7 22', 'none', round(PALE, 3)),
    path('M32 40l8 10h20l8-10Z', GOLD, round(DEEP, 2.5)), ...stone(27, 45, 4, g), ...stone(73, 45, 4, g), circle(50, 27, 24, DEEP), circle(50, 27, 22.5, GOLD), ...brilliant(50, 27, 19.5, g)],
  jhumka: (g) => [26, 74].flatMap((x) => [...stone(x, 16, 9, g), ...bead(x, 32, 4.5),
    ...[-15, -5, 5, 15].flatMap((dx) => [path(`M${x + dx} 66v12`, 'none', round(DEEP, 2)), circle(x + dx, 80, 5, g[1]), circle(x + dx, 79.5, 4.2, g[0]), circle(x + dx - 1.2, 78, 1.3, '#fff')]),
    path(`M${x - 20} 64C${x - 20} 45 ${x - 9} 37 ${x} 36c9 1 20 9 20 28Z`, GOLD, round(DEEP, 2.5)),
    path(`M${x - 13} 54q2-9 8-12`, 'none', round('#fff', 3)), ...[-8, 0, 8].flatMap((dx) => [circle(x + dx, 56, 3.4, g[1]), circle(x + dx, 55.6, 2.7, g[0])]),
    ['rect', { x: x - 22, y: 62, width: 44, height: 7, rx: 3.5, fill: DEEP }], ['rect', { x: x - 21, y: 62.5, width: 42, height: 4.5, rx: 2.2, fill: PALE }]]),
  necklace: (g) => [...wire('M12 8C10 40 26 62 50 62S90 40 88 8', 4),
    ...[[14.5, 26, 4], [21, 42, 5], [33, 55, 6], [85.5, 26, 4], [79, 42, 5], [67, 55, 6]].flatMap(([x, y, r]) => stone(x, y, r, g)),
    ...drop(33, 62, 17, g), ...drop(67, 62, 17, g), ...drop(50, 62, 34, g), ...stone(50, 59, 7, g)],
  bangle: (g) => [ellipse(50, 53, 38, 33, 'none', { stroke: DEEP, 'stroke-width': 18 }), ellipse(50, 50, 38, 33, 'none', { stroke: DEEP, 'stroke-width': 18 }),
    ellipse(50, 50, 38, 33, 'none', { stroke: GOLD, 'stroke-width': 15 }), ellipse(50, 50, 38, 33, 'none', { stroke: g[0], 'stroke-width': 8 }),
    ...around(50, 50, 38, 33, [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]).flatMap(([x, y]) => [circle(x, y, 4.6, DEEP), circle(x, y, 3.8, PALE), circle(x, y, 1.8, g[1])]),
    path('M14 38Q20 24 33 18', 'none', { ...round('#fff', 2.6), opacity: 0.8 })],
  tikka: (g) => [path('M50 14V5q0-4 5-4t5 5', 'none', round(DEEP, 3)), ...[13, 20, 27, 34].flatMap((y) => bead(50, y, 4)),
    ...around(50, 57, 22, 22, [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]).flatMap(([x, y]) => bead(x, y, 5.2)),
    circle(50, 57, 21, DEEP), circle(50, 57, 19.5, GOLD), ...around(50, 57, 15, 15, [0, 45, 90, 135, 180, 225, 270, 315]).flatMap(([x, y]) => [circle(x, y, 3.6, g[1]), circle(x, y, 2.8, g[0])]),
    ...brilliant(50, 57, 11, g), ...drop(50, 78, 21, g)],
  tiara: (g) => [path('M9 80 8 40l15 18 9-34 13 27 5-41 5 41 13-27 9 34 15-18-1 40Q50 66 9 80Z', GOLD, round(DEEP, 3)),
    path('M12 74Q50 60 88 74', 'none', round(PALE, 3)), ...[[8, 38, 4], [32, 23, 5], [68, 23, 5], [92, 38, 4]].flatMap(([x, y, r]) => stone(x, y, r, g)), ...stone(50, 13, 7, g),
    ...drop(50, 32, 28, g), ...stone(31, 56, 5, g), ...stone(69, 56, 5, g), ...stone(16, 64, 3.2, g), ...stone(84, 64, 3.2, g)],
  pendant: (g) => [...wire('M10 6Q22 30 50 38 78 30 90 6', 1.8), circle(50, 38, 5, 'none', { stroke: DEEP, 'stroke-width': 5 }), circle(50, 38, 5, 'none', { stroke: GOLD, 'stroke-width': 2.6 }),
    circle(50, 70, 27.5, DEEP), circle(50, 70, 26, GOLD), ...around(50, 70, 23, 23, [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]).map(([x, y]) => circle(x, y, 2.2, '#fff')),
    ...brilliant(50, 70, 19, g)],
  anklet: (g) => [ellipse(50, 40, 41, 23, 'none', { stroke: DEEP, 'stroke-width': 8 }), ellipse(50, 40, 41, 23, 'none', { stroke: GOLD, 'stroke-width': 5 }),
    ...around(50, 40, 41, 23, [10, 36, 63, 90, 117, 144, 170]).flatMap(([x, y], i) => [path(`M${x} ${y}v12`, 'none', round(DEEP, 2.5)), ...(i % 2 ? drop(x, y + 5, 20, g) : [...bead(x, y + 15, 6.2), path(`M${x - 3} ${y + 17}h6`, 'none', round(DEEP, 1.8))]), ...stone(x, y, 4.6, g)]),
    ...around(50, 40, 41, 23, [200, 225, 250, 290, 315, 340]).flatMap(([x, y]) => bead(x, y, 3.6)), ...stone(50, 17, 4, g)],
  nath: (g) => [...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => bead(fix(58 + i * 5.6), fix(27 + Math.sin((i / 6) * Math.PI) * 7 - i * 2.4), 3)), path('M91 13q0-9 5-8t0 8', 'none', round(DEEP, 2.6)),
    ...wire('M46 24A33 33 0 1 0 60 27', 3.6), path('M14 48Q18 35 29 29', 'none', round(PALE, 2)),
    ...around(43, 57, 33, 33, [20, 45, 135, 160]).flatMap(([x, y]) => stone(x, y, 5, g)), ...around(43, 57, 33, 33, [68, 112]).flatMap(([x, y]) => stone(x, y, 6, g)),
    ...drop(43, 58, 22, GEMS.ruby), ...stone(43, 88, 7.5, GEMS.ruby)],
  brooch: (g) => [path('M50 60Q40 84 18 88 18 68 42 58Z', GOLD, round(DEEP, 2.5)), path('M50 60q10 24 32 28 0-20-24-30Z', GOLD, round(DEEP, 2.5)), path('M25 82q13-6 19-18M75 82Q62 76 56 64', 'none', round(DEEP, 2)),
    ...[0, 60, 120, 180, 240, 300].flatMap((deg) => { const transform = `rotate(${deg} 50 44)`; return [ellipse(50, 21, 13, 17, GOLD, { ...round(DEEP, 2.5), transform }), ellipse(50, 20, 8.5, 12, g[1], { transform }), ellipse(50, 19.5, 7, 10.5, g[0], { transform }), ellipse(47.5, 15, 1.8, 4, '#fff', { opacity: 0.75, transform })]; }),
    circle(50, 44, 12, DEEP), circle(50, 44, 10.5, GOLD), ...around(50, 44, 7.6, 7.6, [0, 60, 120, 180, 240, 300]).map(([x, y]) => circle(x, y, 2, PALE)), ...stone(50, 44, 4.5, GEMS.pearl)],
};

export function jewel(index) {
  const piece = PIECES[index % PIECES.length];
  return TYPES[piece.type](GEMS[piece.gem]);
}

/** Loose gems for the game board: 0 round diamond, 1 heart ruby, 2 emerald-cut stone. */
export function gemToken(kind) {
  if (kind % 3 === 0) return [circle(50, 50, 43, '#1668c4'), circle(50, 50, 39.5, '#8fd0ff'), ...brilliant(50, 50, 38, ['#4fb4ff', '#1668c4', '#c9ebff'])];
  if (kind % 3 === 1) {
    const [a, b, c] = GEMS.ruby;
    return [path('M50 88C22 68 12 52 12 36c0-24 28-30 38-10 10-20 38-14 38 10 0 16-10 32-38 52Z', a, round(b, 6)),
      path('M50 88 28 42l22-16 22 16Z', c, { opacity: 0.55 }), path('M50 88l22-46 16-6c0 16-10 32-38 52Z', b, { opacity: 0.55 }), path('M28 42 12 36c0-14 10-22 20-21Z', c, { opacity: 0.8 }),
      path('M28 42l22-16 22 16Z', c), shine(27, 27, 8, 4)];
  }
  const [a, b, c] = GEMS.emerald;
  return [path('M34 10h32l16 16v48L66 90H34L18 74V26Z', a, round(b, 6)), path('M34 10h32l-6 16H40L18 26Z', c, { opacity: 0.8 }), path('M18 26 34 10l6 16-6 6v36L18 74Z', c, { opacity: 0.5 }),
    path('M82 26v48L66 90H34l6-16h20l6-6V32Z', b, { opacity: 0.6 }), path('M40 26h20l6 6v36l-6 6H40l-6-6V32Z', c), path('M66 32v36l-6 6H40l-6-6Z', a, { opacity: 0.6 }), shine(43, 37, 6, 3, -45)];
}

/** The birthday gift: a diamond snowflake on a chain. Not tied to any subject. */
export function snowflake() {
  const g = GEMS.diamond;
  const arms = [0, 60, 120, 180, 240, 300].flatMap((deg) => {
    const transform = `rotate(${deg} 50 58)`;
    return [path('M50 58V25M50 36l-9-7M50 36l9-7M50 45l-8-6M50 45l8-6', 'none', { ...round(DEEP, 5.5), transform }), path('M50 58V25M50 36l-9-7M50 36l9-7M50 45l-8-6M50 45l8-6', 'none', { ...round('#e9f8ff', 3), transform }),
      circle(50, 24, 4.4, DEEP, { transform }), circle(50, 24, 3.4, g[0], { transform }), circle(49, 23, 1.2, '#fff', { transform })];
  });
  return [...wire('M14 1Q24 13 50 17 76 13 86 1', 1.8), ...arms, circle(50, 58, 13, DEEP), circle(50, 58, 11.8, GOLD), ...brilliant(50, 58, 10, g)];
}

/** A drooping strand (viewBox 0 0 300 110) of `total` beads, the first `filled` of them pearls. */
export function pearlStrand(filled, total) {
  const count = Math.max(1, Math.min(60, Math.floor(total) || 1));
  const at = (t) => [150 - 140 * Math.cos(t * Math.PI), 9 + 73 * Math.sin(t * Math.PI)];
  // Walk the curve so that the beads sit at equal distances.
  const walk = [[...at(0), 0]];
  for (let i = 1; i <= 400; i += 1) {
    const [x, y] = at(i / 400);
    const last = walk[i - 1];
    walk.push([x, y, last[2] + Math.hypot(x - last[0], y - last[1])]);
  }
  const length = walk[400][2];
  const r = fix(Math.min(8, (length / count) * 0.5));
  const beads = Array.from({ length: count }, (_, i) => {
    const goal = (length * (i + 0.5)) / count;
    const [x, y] = walk.find((p) => p[2] >= goal);
    const [cx, cy] = [fix(x), fix(y)];
    return i < filled
      ? [circle(cx, cy, r, '#c9a88f'), circle(cx, fix(cy - r * 0.1), fix(r * 0.86), '#fff3ea'), circle(fix(cx - r * 0.28), fix(cy - r * 0.35), fix(r * 0.3), '#fff')]
      : [circle(cx, cy, fix(r * 0.86), 'var(--surface)', { stroke: 'var(--line)', 'stroke-width': 1 })];
  });
  return [path('M10 9A140 73 0 0 0 290 9', 'none', { stroke: 'var(--line)', 'stroke-width': 1.2 }), ...beads.flat(), ...drop(150, 83, 25, GEMS.rose), ...bead(150, 83, 6)];
}
