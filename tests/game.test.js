import { test, equal, report } from './harness.js';
import {
  COLS, ROWS, KINDS, MOVES, createBoard, findMatches, areNeighbours,
  trySwap, collapse, hasMove, shuffle, scoreFor,
} from '../js/game.js';

// Small seeded random source, so runs repeat.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A board with no matches and no legal move.
const dead = () => Array.from({ length: 42 }, (_, i) => ((i % 6) + 2 * Math.floor(i / 6)) % 6);
const empty = () => new Array(42).fill(null);
const withKind = (cells, kind = 1) => {
  const board = empty();
  cells.forEach((i) => { board[i] = kind; });
  return board;
};
const sorted = (board) => board.slice().sort((a, b) => a - b);
const playable = (board) => board.length === 42
  && board.every((k) => Number.isInteger(k) && k >= 0 && k < KINDS)
  && findMatches(board).length === 0 && hasMove(board);

test('constants', () => {
  equal([COLS, ROWS, KINDS, MOVES], [6, 7, 6, 15], 'sizes');
});

test('createBoard is playable over 200 seeds', () => {
  let bad = 0;
  for (let seed = 0; seed < 200; seed++) if (!playable(createBoard(seeded(seed)))) bad++;
  equal(bad, 0, 'bad boards');
});

test('createBoard repeats for the same seed', () => {
  equal(createBoard(seeded(7)), createBoard(seeded(7)), 'same board');
});

test('createBoard survives a constant random source', () => {
  equal(playable(createBoard(() => 0)), true, 'playable');
});

test('findMatches finds rows, columns and crossings', () => {
  equal(findMatches(withKind([0, 1, 2])), [0, 1, 2], 'row');
  equal(findMatches(withKind([5, 11, 17, 23])), [5, 11, 17, 23], 'column of four');
  equal(findMatches(withKind([39, 40, 41])), [39, 40, 41], 'last row');
  equal(findMatches(withKind([12, 13, 14, 0, 6])), [0, 6, 12, 13, 14], 'L shape, unique and sorted');
});

test('findMatches ignores pairs, nulls and row wrap', () => {
  equal(findMatches(withKind([0, 1, 6])), [], 'pairs');
  equal(findMatches(empty()), [], 'nulls');
  equal(findMatches(withKind([4, 5, 6])), [], 'wrap 4-5-6');
  equal(findMatches(withKind([5, 6, 7])), [], 'wrap 5-6-7');
  equal(findMatches(dead()), [], 'dead board');
});

test('areNeighbours', () => {
  equal(areNeighbours(0, 1), true, 'right');
  equal(areNeighbours(7, 1), true, 'up');
  equal(areNeighbours(5, 6), false, 'row wrap');
  equal(areNeighbours(0, 7), false, 'diagonal');
  equal(areNeighbours(0, 2), false, 'two apart');
  equal(areNeighbours(3, 3), false, 'same cell');
  equal(areNeighbours(0, -1), false, 'before the board');
  equal(areNeighbours(41, 47), false, 'past the board');
});

test('trySwap makes a match without mutating', () => {
  const board = dead();
  board[0] = 1;
  board[1] = 1;
  board[2] = 5;
  board[3] = 1;
  const before = board.slice();
  const next = trySwap(board, 2, 3);
  equal(next.slice(0, 4), [1, 1, 1, 5], 'swapped');
  equal(findMatches(next), [0, 1, 2], 'match made');
  equal(board, before, 'input unchanged');
});

test('trySwap refuses bad swaps', () => {
  const board = dead();
  equal(trySwap(board, 0, 1), null, 'no match');
  equal(trySwap(board, 5, 6), null, 'row wrap');
  equal(trySwap(board, 0, 12), null, 'far apart');
  equal(board, dead(), 'input unchanged');
});

test('collapse drops cells and fills from the top', () => {
  const board = dead();
  const next = collapse(board, [12, 18, 24], () => 0.99);
  const column = (b, c) => Array.from({ length: ROWS }, (_, r) => b[r * COLS + c]);
  const old = column(board, 0);
  equal(column(next, 0), [5, 5, 5, old[0], old[1], old[5], old[6]], 'column 0');
  for (let c = 1; c < COLS; c++) equal(column(next, c), column(board, c), `column ${c}`);
  equal(board, dead(), 'input unchanged');
});

test('collapse handles gaps and no matches', () => {
  const board = dead();
  const next = collapse(board, [6, 18], () => 0);
  equal([next[0], next[6], next[12], next[18]], [0, 0, board[0], board[12]], 'two gaps');
  equal(collapse(board, [], () => 0), board, 'nothing removed');
});

test('hasMove', () => {
  equal(hasMove(dead()), false, 'dead board');
  const board = dead();
  board[0] = 1;
  board[1] = 1;
  board[2] = 5;
  board[3] = 1;
  const before = board.slice();
  equal(hasMove(board), true, 'one swap away');
  equal(board, before, 'input unchanged');
});

test('shuffle keeps the kinds over 200 boards', () => {
  let bad = 0;
  for (let seed = 0; seed < 200; seed++) {
    const random = seeded(seed);
    const board = seed % 2 ? createBoard(random) : dead();
    const before = board.slice();
    const next = shuffle(board, random);
    const same = String(sorted(next)) === String(sorted(before));
    if (!playable(next) || !same || String(board) !== String(before)) bad++;
  }
  equal(bad, 0, 'bad shuffles');
});

test('shuffle falls back to a new board', () => {
  equal(playable(shuffle(new Array(42).fill(2), seeded(1))), true, 'playable');
});

test('scoreFor', () => {
  equal(scoreFor(3, 1), 30, 'first match');
  equal(scoreFor(4, 3), 120, 'chain of three');
});

report('game.js');
