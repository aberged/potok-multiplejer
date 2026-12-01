// The app's values. Every write is a plain data value `{v: 1, t, g, ...}`:
// `t` says what happened and `g` names the game, a random string the client
// makes when it opens a table. Anyone in the group can write anything, so a
// value is read strictly: whatever does not have exactly the right shape is
// not a message at all. Who wrote it comes from Potok (`creator_id`), never
// from the data.

import type { PotokData, PotokListedValue, PotokValue } from '../potok';

export const GAME_KINDS = ['xo', 'c4', 'bs'] as const;
export type GameKind = (typeof GAME_KINDS)[number];

export type Seat = 0 | 1;

export type ReplyResult = 'miss' | 'hit' | 'sunk';

export type OpenMsg = {
  t: 'open';
  g: string;
  game: GameKind;
  /** The seat that moves first: 0 is the one who opens the table. */
  first: Seat;
  /** The author's profile id, so `match: {p}` finds a player's games. */
  p: number;
  /** Only this profile may sit down (a rematch). */
  for: number | null;
  /** The game this one is a rematch of. */
  after: string | null;
  /** Battleship: the hash of the hidden fleet. */
  commit: string | null;
};

export type JoinMsg = { t: 'join'; g: string; p: number; commit: string | null };
export type CancelMsg = { t: 'cancel'; g: string };
/** `n` counts the moves of the game from 0; `at` is a cell (xo, bs) or a column (c4). */
export type MoveMsg = { t: 'move'; g: string; n: number; at: number };
/** Battleship: the defender's answer to shot `n`, the value `s`. */
export type ReplyMsg = { t: 'reply'; g: string; n: number; s: number; r: ReplyResult; ship: string | null };
export type ResignMsg = { t: 'resign'; g: string };
export type ClaimMsg = { t: 'claim'; g: string };
/** Battleship: the fleet and the salt behind the commit, once the game is over. */
export type RevealMsg = { t: 'reveal'; g: string; fleet: string; salt: string };

export type Msg = OpenMsg | JoinMsg | CancelMsg | MoveMsg | ReplyMsg | ResignMsg | ClaimMsg | RevealMsg;

/** A message with what Potok says about its value. */
export type Entry<M extends Msg = Msg> = {
  id: number;
  /** `creator_id`. */
  by: number;
  name: string | null;
  /** `inserted_at` in ms; null for a value that came live (Potok sends no time then). */
  at: number | null;
  msg: M;
};

export const GAME_ID = /^[a-z0-9]{12}$/;
export const HASH = /^[0-9a-f]{64}$/;
export const SALT = /^[0-9a-f]{32}$/;
/** A ship as `xyDL`: column, row, h or v, length. */
export const SHIP = /^[0-9][0-9][hv][1-4]$/;
/** A whole fleet: its ships, sorted, joined by commas. */
export const FLEET = /^[0-9][0-9][hv][1-4](,[0-9][0-9][hv][1-4]){0,19}$/;

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

const isInt = (x: unknown, min: number, max: number): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;

/** The largest profile or value id the app takes. */
const MAX_ID = Number.MAX_SAFE_INTEGER;
/** No game has more moves than battleship's 200 shots and 200 replies. */
const MAX_N = 1_000;

/** The message in a value's data, or null if it is not one. */
export function parseData(data: unknown): Msg | null {
  if (!isObject(data) || data.v !== 1 || typeof data.t !== 'string') return null;
  const g = data.g;
  if (typeof g !== 'string' || !GAME_ID.test(g)) return null;

  switch (data.t) {
    case 'open': {
      if (!GAME_KINDS.includes(data.game as GameKind)) return null;
      if (data.first !== 0 && data.first !== 1) return null;
      if (!isInt(data.p, 1, MAX_ID)) return null;
      const forId = data.for ?? null;
      if (forId !== null && !isInt(forId, 1, MAX_ID)) return null;
      const after = data.after ?? null;
      if (after !== null && (typeof after !== 'string' || !GAME_ID.test(after))) return null;
      const commit = data.commit ?? null;
      if (commit !== null && (typeof commit !== 'string' || !HASH.test(commit))) return null;
      return { t: 'open', g, game: data.game as GameKind, first: data.first, p: data.p, for: forId, after, commit };
    }
    case 'join': {
      if (!isInt(data.p, 1, MAX_ID)) return null;
      const commit = data.commit ?? null;
      if (commit !== null && (typeof commit !== 'string' || !HASH.test(commit))) return null;
      return { t: 'join', g, p: data.p, commit };
    }
    case 'cancel':
    case 'resign':
    case 'claim':
      return { t: data.t, g };
    case 'move':
      if (!isInt(data.n, 0, MAX_N) || !isInt(data.at, 0, 99)) return null;
      return { t: 'move', g, n: data.n, at: data.at };
    case 'reply': {
      if (!isInt(data.n, 0, MAX_N) || !isInt(data.s, 1, MAX_ID)) return null;
      if (data.r !== 'miss' && data.r !== 'hit' && data.r !== 'sunk') return null;
      const ship = data.ship ?? null;
      if (data.r === 'sunk' ? typeof ship !== 'string' || !SHIP.test(ship) : ship !== null) return null;
      return { t: 'reply', g, n: data.n, s: data.s, r: data.r, ship: ship as string | null };
    }
    case 'reveal':
      if (typeof data.fleet !== 'string' || !FLEET.test(data.fleet)) return null;
      if (typeof data.salt !== 'string' || !SALT.test(data.salt)) return null;
      return { t: 'reveal', g, fleet: data.fleet, salt: data.salt };
    default:
      return null;
  }
}

/** The entry of a value, or null if the value is not one of the app's messages. */
export function parseValue(value: PotokValue | PotokListedValue): Entry | null {
  const msg = parseData(value.data);
  if (!msg) return null;
  const listed = (value as Partial<PotokListedValue>).inserted_at;
  const at = typeof listed === 'string' ? Date.parse(listed) : NaN;
  return { id: value.id, by: value.creator_id, name: value.creator_username, at: Number.isFinite(at) ? at : null, msg };
}

/** The game a value opened, if it is exactly the `open` with that id (as the page's address names it). */
export function openOf(value: PotokValue | PotokListedValue, openId: number): string | null {
  if (value.id !== openId) return null;
  const entry = parseValue(value);
  return entry && entry.msg.t === 'open' && entry.msg.p === entry.by ? entry.msg.g : null;
}

/** The data to write for a message: `v` first, without the empty fields. */
export function encode(msg: Msg): PotokData {
  const data: PotokData = { v: 1 };
  for (const [key, value] of Object.entries(msg)) {
    if (value !== null && value !== undefined) data[key] = value;
  }
  return data;
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** A game id from random bytes (12 of them or more). */
export function gameIdFrom(bytes: Uint8Array): string {
  let id = '';
  for (let i = 0; i < 12; i++) id += ALPHABET[bytes[i] % ALPHABET.length];
  return id;
}

export function newGameId(): string {
  return gameIdFrom(crypto.getRandomValues(new Uint8Array(12)));
}
