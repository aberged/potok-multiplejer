// Battleship. Each player's fleet stays on their own device; what the group
// sees is a commit (its hash), the shots and the defender's answers. A shot
// is a move; the defender's client answers it on its own with a reply: miss,
// hit, or sunk with the ship. A miss passes the turn, a hit or a sink keeps
// it. The game ends when all 20 cells of a fleet are hit.
//
// Answers are trusted while the game goes on, but not blindly: an answer no
// fleet could give (hits touching at a corner, a hit in the water around a
// sunk ship, a sunk ship that is not exactly the run of hits) is ignored, so
// a lying client only stalls its own game. A board that can no longer hold
// the rest of the fleet proves its owner lied. When the game is over both
// fleets are revealed, and every answer is checked against them.

import { commitOf } from '../../model/commit';
import {
  FLEET_CELLS,
  FLEET_LENGTHS,
  fleetProblem,
  parseFleet,
  parseShip,
  ring,
  shipAt,
  shipCells,
  shipCode,
  SIZE,
  xOf,
  yOf,
  type Ship,
} from '../../model/fleet';
import type { MoveMsg, ReplyMsg, ReplyResult, RevealMsg, Seat } from '../../model/protocol';
import { seatOf, type Game, type Result, type Rules } from '../../model/table';

const CELLS = SIZE * SIZE;

export type Shot = {
  n: number;
  /** The id of the shot's value: its reply names it. */
  id: number;
  by: Seat;
  cell: number;
  r: ReplyResult | null;
  /** The ship this shot sank. */
  ship: Ship | null;
};

/** One player's board, as the shots at it show it. */
export type Side = {
  shots: (Shot | null)[];
  hits: number;
  sunk: Ship[];
  /** Cells around sunk ships, where no ship can be. */
  water: boolean[];
};

/** `hash`: the fleet is not what was committed; `fleet`: it breaks the rules; `lied`: an answer did not match it. */
export type RevealStatus = 'ok' | 'hash' | 'fleet' | 'lied';

export type BsState = {
  g: string;
  ids: [number, number];
  commits: [string, string];
  /** `sides[s]` is seat s's board. */
  sides: [Side, Side];
  shots: Shot[];
  toShoot: Seat;
  /** The shot that waits for its reply. */
  pending: Shot | null;
  reveals: [RevealStatus | null, RevealStatus | null];
  /** Revealed fleets, for the board after the game. */
  fleets: [Ship[] | null, Ship[] | null];
};

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

const emptySide = (): Side => ({ shots: Array(CELLS).fill(null), hits: 0, sunk: [], water: Array(CELLS).fill(false) });

const isHit = (shot: Shot | null) => shot !== null && (shot.r === 'hit' || shot.r === 'sunk');

/** The run of hits through `cell` along x or y, assuming `cell` is hit too. */
function runThrough(side: Side, cell: number): { cells: number[]; bent: boolean } {
  const along = (dx: number, dy: number) => {
    const cells = [cell];
    for (const sign of [1, -1]) {
      let x = xOf(cell) + dx * sign;
      let y = yOf(cell) + dy * sign;
      while (x >= 0 && y >= 0 && x < SIZE && y < SIZE && isHit(side.shots[y * SIZE + x])) {
        cells.push(y * SIZE + x);
        x += dx * sign;
        y += dy * sign;
      }
    }
    return cells.sort((a, b) => a - b);
  };
  const horizontal = along(1, 0);
  const vertical = along(0, 1);
  return {
    cells: horizontal.length >= vertical.length ? horizontal : vertical,
    bent: horizontal.length > 1 && vertical.length > 1,
  };
}

/** The lengths of the ships not sunk yet. */
function remaining(side: Side): number[] {
  const left = [...FLEET_LENGTHS];
  for (const ship of side.sunk) {
    const index = left.indexOf(ship.len);
    if (index >= 0) left.splice(index, 1);
  }
  return left;
}

/** Why no fleet could answer `r` (and `ship`) to a shot at `cell`, or null if one could. */
export function replyProblem(side: Side, cell: number, r: ReplyResult, ship: Ship | null): string | null {
  if (r === 'miss') return null;
  if (side.water[cell]) return 'hit in water';

  const corner = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].some(([dx, dy]) => {
    const x = xOf(cell) + dx;
    const y = yOf(cell) + dy;
    return x >= 0 && y >= 0 && x < SIZE && y < SIZE && isHit(side.shots[y * SIZE + x]);
  });
  if (corner) return 'hits touch';

  const run = runThrough(side, cell);
  if (run.bent) return 'bent';
  const left = remaining(side);

  if (r === 'hit') return left.some((len) => len > run.cells.length) ? null : 'too long';

  if (!ship) return 'no ship';
  const cells = shipCells(ship);
  if (cells.length !== run.cells.length || cells.some((c, i) => c !== run.cells[i])) return 'not the run';
  if (!left.includes(ship.len)) return 'no such ship left';
  if (ring(cells).some((c) => isHit(side.shots[c]))) return 'ship touches';
  return null;
}

/** The answer a fleet gives to a shot at `cell`, with `hits` the cells hit before it. */
export function replyFor(fleet: Ship[], hits: Set<number>, cell: number): { r: ReplyResult; ship: string | null } {
  const ship = shipAt(fleet, cell);
  if (!ship) return { r: 'miss', ship: null };
  const sunk = shipCells(ship).every((c) => c === cell || hits.has(c));
  return sunk ? { r: 'sunk', ship: shipCode(ship) } : { r: 'hit', ship: null };
}

/** The cells of a board that are hit. */
export function hitCells(side: Side): Set<number> {
  const cells = new Set<number>();
  side.shots.forEach((shot, cell) => isHit(shot) && cells.add(cell));
  return cells;
}

/** Checks a revealed fleet against the commit and every answer. */
export function checkReveal(state: BsState, seat: Seat, fleetText: string, salt: string): { status: RevealStatus; fleet: Ship[] | null } {
  if (commitOf(state.g, state.ids[seat], fleetText, salt) !== state.commits[seat]) return { status: 'hash', fleet: null };
  const fleet = parseFleet(fleetText);
  if (!fleet || fleetProblem(fleet)) return { status: 'fleet', fleet: null };

  const hits = new Set<number>();
  for (const shot of state.shots) {
    if (shot.by === seat || shot.r === null) continue;
    const honest = replyFor(fleet, hits, shot.cell);
    if (honest.r !== shot.r || (shot.r === 'sunk' && honest.ship !== (shot.ship && shipCode(shot.ship)))) {
      return { status: 'lied', fleet };
    }
    if (shot.r !== 'miss') hits.add(shot.cell);
  }
  return { status: 'ok', fleet };
}

export const bsRules: Rules<BsState> = {
  kind: 'bs',
  needsCommit: true,

  init: ({ g, first, players }) => ({
    g,
    ids: [players[0].id, players[1].id],
    commits: [players[0].commit ?? '', players[1].commit ?? ''],
    sides: [emptySide(), emptySide()],
    shots: [],
    toShoot: first,
    pending: null,
    reveals: [null, null],
    fleets: [null, null],
  }),

  expect: (state) =>
    state.pending ? { seat: other(state.pending.by), t: 'reply' } : { seat: state.toShoot, t: 'move' },

  apply(state, msg: MoveMsg | ReplyMsg, seat, id) {
    if (msg.t === 'move') {
      if (msg.n !== state.shots.length) return 'wrong n';
      const side = state.sides[other(seat)];
      if (side.shots[msg.at] !== null) return 'shot already';
      const shot: Shot = { n: msg.n, id, by: seat, cell: msg.at, r: null, ship: null };
      side.shots[msg.at] = shot;
      state.shots.push(shot);
      state.pending = shot;
      return null;
    }

    const shot = state.pending;
    if (!shot || msg.n !== shot.n || msg.s !== shot.id) return 'not this shot';
    const ship = msg.ship === null ? null : parseShip(msg.ship);
    const side = state.sides[seat];
    const why = replyProblem(side, shot.cell, msg.r, ship);
    if (why) return why;

    shot.r = msg.r;
    state.pending = null;
    if (msg.r === 'miss') {
      state.toShoot = seat;
      return null;
    }
    side.hits += 1;
    if (msg.r === 'sunk' && ship) {
      shot.ship = ship;
      side.sunk.push(ship);
      ring(shipCells(ship)).forEach((cell) => (side.water[cell] = true));
    }
    return null;
  },

  outcome(state): Result | null {
    for (const seat of [0, 1] as Seat[]) {
      const side = state.sides[seat];
      if (side.hits >= FLEET_CELLS) return { winner: other(seat), reason: 'win' };
      // Not enough cells left for the ships still afloat: the answers were lies.
      const open = side.shots.filter((shot, cell) => shot === null && !side.water[cell]).length;
      if (open < FLEET_CELLS - side.hits) return { winner: other(seat), reason: 'lied' };
    }
    return null;
  },

  reveal(state, msg: RevealMsg, seat) {
    if (state.reveals[seat] !== null) return 'revealed already';
    const { status, fleet } = checkReveal(state, seat, msg.fleet, msg.salt);
    state.reveals[seat] = status;
    state.fleets[seat] = fleet;
    return null;
  },

  settle(state, result) {
    const bad = ([0, 1] as Seat[]).filter((seat) => state.reveals[seat] !== null && state.reveals[seat] !== 'ok');
    if (bad.length === 2) return { winner: null, reason: 'lied' };
    if (bad.length === 1 && result.winner !== other(bad[0])) return { winner: other(bad[0]), reason: 'lied' };
    return result;
  },
};

/** A fleet kept on this device for a commit. */
export type StoredFleet = { fleet: string; salt: string };

export type AutoWrite =
  | { key: string; msg: ReplyMsg }
  | { key: string; msg: RevealMsg };

/** What the viewer's client must write on its own in a game: a reply to a shot, or the reveal. */
export function pendingAutoWrites(
  game: Game,
  me: number | null,
  fleetFor: (commit: string) => StoredFleet | null,
): AutoWrite[] {
  if (game.kind !== 'bs' || game.state === null) return [];
  const seat = seatOf(game, me);
  if (seat === null) return [];
  const state = game.state as BsState;
  const stored = fleetFor(state.commits[seat]);
  if (!stored) return [];
  const fleet = parseFleet(stored.fleet);
  if (!fleet) return [];

  if (game.phase === 'playing' && game.expect?.seat === seat && game.expect.t === 'reply' && state.pending) {
    const shot = state.pending;
    const { r, ship } = replyFor(fleet, hitCells(state.sides[seat]), shot.cell);
    return [{ key: `${game.g}:reply:${shot.n}`, msg: { t: 'reply', g: game.g, n: shot.n, s: shot.id, r, ship } }];
  }
  if (game.phase === 'over' && state.reveals[seat] === null) {
    return [{ key: `${game.g}:reveal`, msg: { t: 'reveal', g: game.g, fleet: stored.fleet, salt: stored.salt } }];
  }
  return [];
}

