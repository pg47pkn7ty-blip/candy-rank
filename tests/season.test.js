import { equal, report, test } from './harness.js';
import { CANDLES, DAY_LINES, SEASON_CHEERS, cake, cardDue, giftBox, greeting, lights, scene, seasonOf } from '../js/season.js';
import { CHEERS, LEVEL_NAMES } from '../js/content.js';
import { sweet } from '../js/sweets.js';
import { snowflake } from '../js/jewels.js';
import { buildBackup, parseBackup } from '../js/store.js';

test('seasons start and end on the right days', () => {
  equal(['2026-11-30', '2026-12-01', '2026-12-14', '2026-12-15', '2026-12-24', '2026-12-25', '2026-12-26', '2027-01-06', '2027-01-07', '2028-02-29', '2027-03-01', '2027-07-01'].map(seasonOf),
    ['', 'winter', 'winter', 'christmas', 'christmas', 'birthday', 'christmas', 'christmas', 'winter', 'winter', '', '']);
  equal(['2026-12-25', '2026-12-26', '2027-01-01', '2027-01-10'].map(greeting), ['Happy Birthday!', 'Merry Christmas!', 'Happy New Year!', 'Today']);
});
test('the card comes once a year, late if needed', () => {
  equal([cardDue('2026-12-24'), cardDue('2026-12-25'), cardDue('2026-12-25', 2026), cardDue('2026-12-28'), cardDue('2027-01-01', 2026), cardDue('2027-12-25', 2026)], [false, true, false, true, false, true]);
});
test('no Indian sweets left; every line is different', () => {
  const names = LEVEL_NAMES.join(' ');
  equal(/laddoo|barfi|jalebi|kulfi|rasgulla|jamun|motichoor|mithai|mishri/i.test(names), false);
  equal(new Set(LEVEL_NAMES).size, 16);
  const all = [...CHEERS, ...Object.values(SEASON_CHEERS).flat()];
  equal(new Set(all).size, all.length);
  equal(Object.values(DAY_LINES).every((d) => d.affirmation && d.study), true);
});
test('drawings hold no broken numbers', () => {
  const parts = [lights(), giftBox(), snowflake(), ...['birthday', 'christmas', 'winter'].map(scene), ...Array.from({ length: CANDLES + 1 }, (_, i) => cake(i)),
    ...Array.from({ length: 19 }, (_, i) => ['', 'birthday', 'christmas', 'winter'].map((s) => sweet(i, true, '', s))).flat()];
  equal(/NaN|undefined|null/.test(JSON.stringify(parts)), false);
});
test('the gift survives a backup', () => {
  const file = (giftOn) => JSON.stringify(buildBackup({ subjects: [], books: [], topics: [], sessions: [], videos: [], mcqs: [], mocks: [], meta: { giftOn } }));
  equal([parseBackup(file('2026-12-25')).giftOn, parseBackup(file('x')).giftOn], ['2026-12-25', null]);
});

report('season.js');
