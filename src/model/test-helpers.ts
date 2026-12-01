// Test helpers (only the tests import this): entries written by profiles,
// with ids in the order they are made.

import type { Entry, GameKind, Msg, Seat } from './protocol';

export const G = 'abcdefghij12';
export const ANA = 10;
export const MARKO = 11;
export const JELENA = 12;

const NAMES: Record<number, string> = { [ANA]: 'ana', [MARKO]: 'marko', [JELENA]: 'jelena' };

export function writer(start = 1) {
  let id = start;
  const at = (by: number, msg: Msg, time: number | null = null): Entry => ({
    id: id++,
    by,
    name: NAMES[by] ?? null,
    at: time,
    msg,
  });
  return {
    at,
    open: (by: number, game: GameKind, extra: Partial<Extract<Msg, { t: 'open' }>> = {}, time: number | null = null) =>
      at(by, { t: 'open', g: G, game, first: 0 as Seat, p: by, for: null, after: null, commit: null, ...extra }, time),
    join: (by: number, commit: string | null = null, time: number | null = null) => at(by, { t: 'join', g: G, p: by, commit }, time),
    move: (by: number, n: number, cell: number, time: number | null = null) => at(by, { t: 'move', g: G, n, at: cell }, time),
    cancel: (by: number) => at(by, { t: 'cancel', g: G }),
    resign: (by: number) => at(by, { t: 'resign', g: G }),
    claim: (by: number, time: number | null) => at(by, { t: 'claim', g: G }, time),
    nextId: () => id,
  };
}

/** A small seeded random, so tests are the same on every run. */
export function seeded(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1_103_515_245 + 12_345) % 2_147_483_648;
    return x / 2_147_483_648;
  };
}

export function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
