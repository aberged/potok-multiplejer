// Tic-tac-toe on 3×3. Cells are numbered 0–8, row by row. The player who
// moves first plays X.

import type { MoveMsg, ReplyMsg, Seat } from '../../model/protocol';
import type { Result, Rules } from '../../model/table';

export type XoState = {
  cells: (Seat | null)[];
  /** The number of the next move. */
  n: number;
  toMove: Seat;
  last: number | null;
  line: number[] | null;
};

export const XO_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export const xoRules: Rules<XoState> = {
  kind: 'xo',
  needsCommit: false,

  init: ({ first }) => ({ cells: Array(9).fill(null), n: 0, toMove: first, last: null, line: null }),

  expect: (state) => (state.line || state.n === 9 ? null : { seat: state.toMove, t: 'move' }),

  apply(state, msg: MoveMsg | ReplyMsg, seat) {
    if (msg.t !== 'move') return 'not a move';
    if (msg.n !== state.n) return 'wrong n';
    if (msg.at > 8) return 'off the board';
    if (state.cells[msg.at] !== null) return 'taken';

    state.cells[msg.at] = seat;
    state.n += 1;
    state.last = msg.at;
    state.toMove = seat === 0 ? 1 : 0;
    state.line = XO_LINES.find((line) => line.every((cell) => state.cells[cell] === seat)) ?? null;
    return null;
  },

  outcome(state): Result | null {
    if (state.line) return { winner: state.cells[state.line[0]], reason: 'win' };
    if (state.n === 9) return { winner: null, reason: 'draw' };
    return null;
  },
};
