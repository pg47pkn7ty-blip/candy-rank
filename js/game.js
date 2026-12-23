// Rules for a swap-and-match-three game. No DOM here.
// A board is a flat, row-major array of kinds (0 to KINDS - 1).

export const COLS = 6;
export const ROWS = 7;
export const KINDS = 6;
export const MOVES = 15;

const SIZE = COLS * ROWS;
const MAX_TRIES = 200;

const randomInt = (random, max) => Math.floor(random() * max);

// Fill a board, skipping any kind that would complete a run of three.
function fillBoard(random) {
  const board = [];
  for (let i = 0; i < SIZE; i++) {
    const col = i % COLS;
    const choices = [];
    for (let kind = 0; kind < KINDS; kind++) {
      const across = col >= 2 && board[i - 1] === kind && board[i - 2] === kind;
      const down = i >= 2 * COLS && board[i - COLS] === kind && board[i - 2 * COLS] === kind;
      if (!across && !down) choices.push(kind);
    }
    board.push(choices[randomInt(random, choices.length)]);
  }
  return board;
}

export function createBoard(random = Math.random) {
  for (let i = 0; i < MAX_TRIES; i++) {
    const board = fillBoard(random);
    if (hasMove(board)) return board;
  }
  // The given random source is stuck (for example, constant).
  return createBoard(Math.random);
}

export function findMatches(board) {
  const found = new Set();
  // Mark three cells in a line; longer runs are covered by overlap.
  const check = (i, step) => {
    const kind = board[i];
    if (kind == null || board[i + step] !== kind || board[i + 2 * step] !== kind) return;
    found.add(i).add(i + step).add(i + 2 * step);
  };
  for (let i = 0; i < SIZE; i++) {
    if (i % COLS <= COLS - 3) check(i, 1);
    if (i + 2 * COLS < SIZE) check(i, COLS);
  }
  return [...found].sort((a, b) => a - b);
}

export function areNeighbours(a, b) {
  const inside = (i) => Number.isInteger(i) && i >= 0 && i < SIZE;
  if (!inside(a) || !inside(b)) return false;
  const rows = Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS));
  const cols = Math.abs((a % COLS) - (b % COLS));
  return rows + cols === 1;
}

export function trySwap(board, a, b) {
  if (!areNeighbours(a, b) || board[a] === board[b]) return null;
  const next = board.slice();
  next[a] = board[b];
  next[b] = board[a];
  // The match must come from this swap, not from elsewhere.
  return findMatches(next).some((i) => i === a || i === b) ? next : null;
}

export function collapse(board, matches, random = Math.random) {
  const gone = new Set(matches);
  const next = new Array(SIZE);
  for (let col = 0; col < COLS; col++) {
    // Walk up the column, dropping kept cells to the lowest free row.
    let target = SIZE - COLS + col;
    for (let i = target; i >= 0; i -= COLS) {
      if (gone.has(i) || board[i] == null) continue;
      next[target] = board[i];
      target -= COLS;
    }
    for (; target >= 0; target -= COLS) next[target] = randomInt(random, KINDS);
  }
  return next;
}

export function hasMove(board) {
  for (let i = 0; i < SIZE; i++) {
    if (trySwap(board, i, i + 1) || trySwap(board, i, i + COLS)) return true;
  }
  return false;
}

export function shuffle(board, random = Math.random) {
  for (let tries = 0; tries < MAX_TRIES; tries++) {
    const next = board.slice();
    for (let i = next.length - 1; i > 0; i--) {
      const j = randomInt(random, i + 1);
      [next[i], next[j]] = [next[j], next[i]];
    }
    if (findMatches(next).length === 0 && hasMove(next)) return next;
  }
  return createBoard(random);
}

export function scoreFor(count, chain) {
  return count * 10 * chain;
}
