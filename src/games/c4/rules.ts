// Connect four: 7 columns, 6 rows, a disc falls to the lowest free cell of
// its column. Cells are numbered row * 7 + column, with row 0 at the bottom.

import type { MoveMsg, ReplyMsg, Seat } from '../../model/protocol';
import type { Result, Rules } from '../../model/table';

export const C4_COLS = 7;
export const C4_ROWS = 6;

export type C4State = {
  cells: (Seat | null)[];
  heights: number[];
  n: number;
  toMove: Seat;
  /** The cell of the last disc. */
  last: number | null;
  line: number[] | null;
};

const DIRECTIONS: [number, number][] = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];

/** Four or more in a row through `cell`, or null. */
export function c4Line(cells: (Seat | null)[], cell: number): number[] | null {
  const seat = cells[cell];
  if (seat === null) return null;
  const col = cell % C4_COLS;
  const row = Math.floor(cell / C4_COLS);

  for (const [dc, dr] of DIRECTIONS) {
    const line = [cell];
    for (const sign of [1, -1]) {
      let c = col + dc * sign;
      let r = row + dr * sign;
      while (c >= 0 && c < C4_COLS && r >= 0 && r < C4_ROWS && cells[r * C4_COLS + c] === seat) {
        line.push(r * C4_COLS + c);
        c += dc * sign;
        r += dr * sign;
      }
    }
    if (line.length >= 4) return line.sort((a, b) => a - b);
  }
  return null;
}

export const c4Rules: Rules<C4State> = {
  kind: 'c4',
  needsCommit: false,

  init: ({ first }) => ({
    cells: Array(C4_COLS * C4_ROWS).fill(null),
    heights: Array(C4_COLS).fill(0),
    n: 0,
    toMove: first,
    last: null,
    line: null,
  }),

  expect: (state) => (state.line || state.n === C4_COLS * C4_ROWS ? null : { seat: state.toMove, t: 'move' }),

  apply(state, msg: MoveMsg | ReplyMsg, seat) {
    if (msg.t !== 'move') return 'not a move';
    if (msg.n !== state.n) return 'wrong n';
    if (msg.at >= C4_COLS) return 'off the board';
    if (state.heights[msg.at] >= C4_ROWS) return 'full column';

    const cell = state.heights[msg.at] * C4_COLS + msg.at;
    state.cells[cell] = seat;
    state.heights[msg.at] += 1;
    state.n += 1;
    state.last = cell;
    state.toMove = seat === 0 ? 1 : 0;
    state.line = c4Line(state.cells, cell);
    return null;
  },

  outcome(state): Result | null {
    if (state.line) return { winner: state.cells[state.line[0]], reason: 'win' };
    if (state.n === C4_COLS * C4_ROWS) return { winner: null, reason: 'draw' };
    return null;
  },
};
