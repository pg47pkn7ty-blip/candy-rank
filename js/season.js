// season.js: winter and New Year. Dates, words and drawings. Edit freely.
// Outside December to February the app returns to its candy look by itself.

/** What a date is dressed as: 'newyear', 'winter' or ''. key: 'YYYY-MM-DD'. */
export function seasonOf(key) {
  const day = key.slice(5);
  if (day >= '12-25' || day <= '01-07') return 'newyear';
  return day >= '12-01' || day < '03-01' ? 'winter' : '';
}

export const greeting = (key) => (key.slice(5) === '01-01' ? 'Happy New Year!' : 'Today');

/** One line under the date around New Year. */
export function yearLine(key) {
  const [year, month, day] = key.split('-').map(Number);
  if (month === 1) return `Day ${day} of ${year}. Already moving.`;
  const left = 32 - day;
  return left === 1 ? `Last day of ${year}. End it with a video.` : `${left} days left in ${year}. End it ahead.`;
}

const circle = (cx, cy, r, fill, extra = {}) => ['circle', { cx, cy, r, fill, ...extra }];
const ellipse = (cx, cy, rx, ry, fill, extra = {}) => ['ellipse', { cx, cy, rx, ry, fill, ...extra }];
const path = (d, fill, extra = {}) => ['path', { d, fill, ...extra }];
const rect = (x, y, width, height, rx, fill, extra = {}) => ['rect', { x, y, width, height, rx, fill, ...extra }];
const line = (stroke, width) => ({ stroke, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
const INK = '#4a1d3d';

/** A hat for a sweet whose top edge is at y = top. */
export function hat(kind, top) {
  const move = { transform: `translate(0 ${top - 14})` };
  const parts = {
    winter: [path('M27 16C27-8 73-8 73 16Z', '#3f7df0'), path('M38 14Q38 2 46-1M50 14V-2M62 14Q62 2 54-1', 'none', line('#a9c8ff', 2.5)), circle(50, -4, 6, '#fff'), rect(23, 11, 54, 11, 5.5, '#ffd0e6')],
  }[kind] || [];
  return parts.map(([tag, props]) => [tag, { ...props, ...move }]);
}

const face = (x, y) => [circle(x - 7, y, 2.8, INK), circle(x + 7, y, 2.8, INK), circle(x - 6, y - 1, 1, '#fff'), circle(x + 8, y - 1, 1, '#fff'),
  circle(x - 12, y + 4, 2.6, '#ff5f8f', { opacity: 0.5 }), circle(x + 12, y + 4, 2.6, '#ff5f8f', { opacity: 0.5 }), path(`M${x - 3.5} ${y + 3.5}q3.5 4 7 0`, 'none', line(INK, 1.9))];

const pine = (x, base, size) => {
  const w = size * 0.4;
  const tier = (y, k) => path(`M${x} ${base - size * y}L${x + w * k} ${base - size * (y - 0.42)}Q${x} ${base - size * (y - 0.5)} ${x - w * k} ${base - size * (y - 0.42)}Z`, k === 1 ? '#0c6b4d' : k > 0.7 ? '#118260' : '#189a72');
  return [rect(x - size * 0.05, base - size * 0.12, size * 0.1, size * 0.16, 1, '#7a4a2a'), tier(0.52, 1), tier(0.76, 0.78), tier(1, 0.55),
    path(`M${x} ${base - size}l${w * 0.24} ${size * 0.17}q${-w * 0.24} ${size * 0.06} ${-w * 0.48} 0Z`, '#fff')];
};

/** A burst of fireworks. */
const burst = (x, y, r, color, k) => Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6;
  const at = (d) => `${(x + d * Math.cos(a)).toFixed(1)} ${(y + d * Math.sin(a)).toFixed(1)}`;
  return path(`M${at(r * 0.35)}L${at(i % 2 ? r * 0.75 : r)}`, 'none', { ...line(color, 2.4), class: `bulb u${k}` });
});

/** The snowy scene on Today (viewBox 0 0 360 118). */
export const scene = (season) => [
  ...(season === 'newyear' ? [...burst(128, 28, 22, '#ffd84d', 0), ...burst(262, 26, 20, '#ff8fc0', 1), ...burst(305, 10, 12, '#7fe6c8', 2), ...burst(40, 14, 13, '#8fd0ff', 2)] : []),
  path('M0 74Q60 44 130 66T270 56Q320 46 360 62V118H0Z', '#8fb9dd'),
  ...pine(26, 80, 44), ...pine(334, 76, 50), ...pine(306, 78, 36),
  path('M0 92Q70 66 170 84T360 78V118H0Z', '#dcedf9'),
  ...pine(76, 100, 78),
  ellipse(196, 110, 30, 5, '#a9c9e2'), circle(196, 88, 23, '#fff'), circle(196, 54, 17, '#fff'), circle(196, 84, 2.3, INK), circle(196, 93, 2.3, INK),
  path('M217 84l17-13m-5 4 1-7M175 84l-17-10', 'none', line('#7a4a2a', 3)), ...face(196, 52), path('M181 67q15 9 30 0l2 6q-17 9-34 0Zm20 6 9 1-1 16-8-1Z', '#d63b86'),
  ...hat('winter', 14).map(([tag, p]) => [tag, { ...p, transform: 'translate(161 28) scale(0.7)' }]),
  ellipse(272, 104, 26, 4, '#a9c9e2'), rect(258, 84, 26, 20, 7, '#d63b86'), path('M284 88h4a5 5 0 0 1 0 11h-5', 'none', line('#d63b86', 4)), ellipse(271, 85, 11, 3, '#5b2e18'), rect(265, 80, 6, 6, 2, '#fff'), rect(272, 81, 6, 6, 2, '#fff'),
  path('M0 106Q90 92 190 106T360 100V118H0Z', '#ffffff'),
];
