// One game, computed from its values. Values only ever get added and anyone
// may write anything, so the state is a fold over all of a game's values in
// the order Potok gave them ids: the first value that fits wins its place,
// and everything else is ignored (and kept in `rejected` to explain why).
// Every client folds the same values the same way, so every client sees the
// same game, whatever order the values reached it in.
//
// The table itself (open, join, cancel, resign, claim) is the same for every
// game; the moves are the game's own rules. This module takes the rules as a
// parameter and never imports the games.

import type { ClaimMsg, Entry, GameKind, MoveMsg, Msg, ReplyMsg, RevealMsg, Seat } from './protocol';

/** A player who waits this long for the other may claim the game. */
export const CLAIM_AFTER_MS = 48 * 60 * 60 * 1000;

export type Phase = 'open' | 'playing' | 'over' | 'cancelled';

export type Player = { id: number; name: string | null; commit: string | null };

export type ResultReason = 'win' | 'draw' | 'resign' | 'claim' | 'lied';

/** `winner` is null for a draw, or when both players broke the rules. */
export type Result = { winner: Seat | null; reason: ResultReason };

export type Expect = { seat: Seat; t: 'move' | 'reply' };

export type RulesContext = {
  g: string;
  first: Seat;
  players: [Player, Player];
};

export type Rules<S> = {
  kind: GameKind;
  /** The players must commit to something hidden when they sit down. */
  needsCommit: boolean;
  init(context: RulesContext): S;
  /** Who is to write what next, or null when the game is decided. */
  expect(state: S): Expect | null;
  /** Applies a move or reply of `seat`, or says why it does not fit. Never changes `state` when it does not. */
  apply(state: S, msg: MoveMsg | ReplyMsg, seat: Seat, id: number): string | null;
  /** The result the moves alone decide, or null while the game goes on. */
  outcome(state: S): Result | null;
  /** After the end: what a player shows of the hidden part. */
  reveal?(state: S, msg: RevealMsg, seat: Seat): string | null;
  /** The final result once reveals are in, from the one the game ended with. */
  settle?(state: S, result: Result): Result;
};

export type Game<S = unknown> = {
  g: string;
  kind: GameKind;
  openId: number;
  /** When the table was opened, if Potok said so. */
  openedAt: number | null;
  first: Seat;
  forId: number | null;
  after: string | null;
  /** Seat 0 opened the table; seat 1 sat down. */
  players: [Player, Player | null];
  phase: Phase;
  /** Null until someone sits down. */
  state: S | null;
  expect: Expect | null;
  result: Result | null;
  /** The id and time of the last value that changed the game. */
  lastId: number;
  lastAt: number | null;
  /** How many moves and replies were made. */
  moves: number;
  /** A claim came without a time: the game must be read again from the list. */
  needsTimes: boolean;
  rejected: { id: number; why: string }[];
};

export type RulesFor = (kind: GameKind) => Rules<unknown>;

/** The seat of a profile in a game, or null for a spectator. */
export function seatOf(game: Pick<Game, 'players'>, id: number | null | undefined): Seat | null {
  if (id === null || id === undefined) return null;
  if (game.players[0].id === id) return 0;
  if (game.players[1]?.id === id) return 1;
  return null;
}

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

/** Sorts by id and keeps one entry per id. */
export function ordered(entries: Iterable<Entry>): Entry[] {
  const byId = new Map<number, Entry>();
  for (const entry of entries) {
    const known = byId.get(entry.id);
    // A listed copy carries the time that a live one lacks.
    if (!known || (known.at === null && entry.at !== null)) byId.set(entry.id, entry);
  }
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

/** The game the entries of one `g` make, or null while its `open` is unknown. */
export function foldGame(entries: Iterable<Entry>, rulesFor: RulesFor): Game | null {
  const list = ordered(entries);
  const openIndex = list.findIndex((entry) => entry.msg.t === 'open' && entry.msg.p === entry.by);
  if (openIndex < 0) return null;

  const openEntry = list[openIndex];
  const open = openEntry.msg as Extract<Msg, { t: 'open' }>;
  const rules = rulesFor(open.game);
  const game: Game = {
    g: open.g,
    kind: open.game,
    openId: openEntry.id,
    openedAt: openEntry.at,
    first: open.first,
    forId: open.for,
    after: open.after,
    players: [{ id: openEntry.by, name: openEntry.name, commit: open.commit }, null],
    phase: 'open',
    state: null,
    expect: null,
    result: null,
    lastId: openEntry.id,
    lastAt: openEntry.at,
    moves: 0,
    needsTimes: false,
    rejected: [],
  };

  const reject = (entry: Entry, why: string) => game.rejected.push({ id: entry.id, why });
  if (rules.needsCommit !== (open.commit !== null)) {
    // A table without the commit its game needs (or with one it does not) never opens.
    game.phase = 'cancelled';
    reject(openEntry, 'commit');
  }
  list.slice(0, openIndex).forEach((entry) => reject(entry, 'before open'));

  const changed = (entry: Entry) => {
    game.lastId = entry.id;
    game.lastAt = entry.at;
  };

  for (const entry of list.slice(openIndex + 1)) {
    const msg = entry.msg;
    const seat = seatOf(game, entry.by);

    if (game.phase === 'cancelled') {
      reject(entry, 'cancelled');
      continue;
    }

    if (game.phase === 'open') {
      if (msg.t === 'cancel') {
        if (seat !== 0) reject(entry, 'not the creator');
        else {
          game.phase = 'cancelled';
          changed(entry);
        }
      } else if (msg.t === 'join') {
        if (seat === 0) reject(entry, 'own table');
        else if (msg.p !== entry.by) reject(entry, 'p');
        else if (game.forId !== null && game.forId !== entry.by) reject(entry, 'not invited');
        else if (rules.needsCommit !== (msg.commit !== null)) reject(entry, 'commit');
        else {
          game.players[1] = { id: entry.by, name: entry.name, commit: msg.commit };
          game.phase = 'playing';
          game.state = rules.init({ g: game.g, first: game.first, players: game.players as [Player, Player] });
          game.expect = rules.expect(game.state);
          changed(entry);
        }
      } else reject(entry, 'not started');
      continue;
    }

    if (game.phase === 'playing') {
      const state = game.state;
      if (seat === null) reject(entry, 'spectator');
      else if (msg.t === 'resign') {
        game.result = { winner: other(seat), reason: 'resign' };
        game.phase = 'over';
        changed(entry);
      } else if (msg.t === 'claim') {
        const why = claimProblem(game, entry as Entry<ClaimMsg>, seat);
        if (why === 'no time') game.needsTimes = true;
        if (why) reject(entry, why);
        else {
          game.result = { winner: seat, reason: 'claim' };
          game.phase = 'over';
          changed(entry);
        }
      } else if (msg.t === 'move' || msg.t === 'reply') {
        const expected = game.expect;
        if (!expected || expected.seat !== seat || expected.t !== msg.t) reject(entry, 'not your turn');
        else {
          const why = rules.apply(state, msg, seat, entry.id);
          if (why) reject(entry, why);
          else {
            game.moves += 1;
            changed(entry);
            game.result = rules.outcome(state);
            if (game.result) game.phase = 'over';
            game.expect = game.result ? null : rules.expect(state);
          }
        }
      } else reject(entry, 'playing');
      if (game.phase === 'over') game.expect = null;
      continue;
    }

    // Over: only what a game shows afterwards.
    if (msg.t === 'reveal' && rules.reveal && seat !== null && game.state !== null) {
      const why = rules.reveal(game.state, msg, seat);
      if (why) reject(entry, why);
    } else reject(entry, 'over');
  }

  if (game.result && game.state !== null && rules.settle) game.result = rules.settle(game.state, game.result);
  return game;
}

/** Why a claim does not hold, or null if it does. */
function claimProblem(game: Game, entry: Entry<ClaimMsg>, seat: Seat): string | null {
  // Only the player who waits may claim.
  if (!game.expect || game.expect.seat === seat) return 'your turn';
  if (entry.at === null || game.lastAt === null) return 'no time';
  if (entry.at - game.lastAt < CLAIM_AFTER_MS) return 'too early';
  return null;
}

/** The viewer may claim the game now (the button; the fold decides for real). */
export function canClaim(game: Game, me: number | null, now: number): boolean {
  const seat = seatOf(game, me);
  if (seat === null || game.phase !== 'playing' || !game.expect || game.expect.seat === seat) return false;
  return game.lastAt !== null && now - game.lastAt >= CLAIM_AFTER_MS;
}
