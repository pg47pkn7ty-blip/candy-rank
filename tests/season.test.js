import { equal, report, test } from './harness.js';
import { greeting, scene, seasonOf, yearLine } from '../js/season.js';
import { sweet } from '../js/sweets.js';

test('seasons start and end on the right days', () => {
  equal(['2026-11-30', '2026-12-01', '2026-12-24', '2026-12-25', '2027-01-07', '2027-01-08', '2028-02-29', '2027-03-01'].map(seasonOf), ['', 'winter', 'winter', 'newyear', 'newyear', 'winter', 'winter', '']);
  equal([greeting('2027-01-01'), greeting('2026-12-25')], ['Happy New Year!', 'Today']);
  equal(['2026-12-25', '2026-12-31', '2027-01-03'].map(yearLine), ['7 days left in 2026. End it ahead.', 'Last day of 2026. End it with a video.', 'Day 3 of 2027. Already moving.']);
});
test('drawings hold no broken numbers', () => {
  equal(/NaN|undefined|null/.test(JSON.stringify([scene('newyear'), scene('winter'), ...Array.from({ length: 19 }, (_, i) => sweet(i, true, '', 'winter'))])), false);
});

report('season.js');
