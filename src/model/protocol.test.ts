import { describe, expect, it } from 'vitest';
import { encode, gameIdFrom, openOf, parseData, parseValue, type Msg } from './protocol';

const G = 'abcdefghij12';
const HASH = 'a'.repeat(64);

describe('parseData', () => {
  it('takes every message in its exact shape', () => {
    const messages: Msg[] = [
      { t: 'open', g: G, game: 'xo', first: 0, p: 10, for: null, after: null, commit: null },
      { t: 'open', g: G, game: 'bs', first: 1, p: 10, for: 11, after: 'zzzzzzzzzzzz', commit: HASH },
      { t: 'join', g: G, p: 11, commit: null },
      { t: 'join', g: G, p: 11, commit: HASH },
      { t: 'cancel', g: G },
      { t: 'move', g: G, n: 0, at: 99 },
      { t: 'reply', g: G, n: 3, s: 120, r: 'miss', ship: null },
      { t: 'reply', g: G, n: 3, s: 120, r: 'sunk', ship: '34h3' },
      { t: 'resign', g: G },
      { t: 'claim', g: G },
      { t: 'reveal', g: G, fleet: '00h4,60h3', salt: 'f'.repeat(32) },
    ];
    for (const msg of messages) expect(parseData(encode(msg))).toEqual(msg);
  });

  it('leaves out empty fields when encoding', () => {
    expect(encode({ t: 'join', g: G, p: 11, commit: null })).toEqual({ v: 1, t: 'join', g: G, p: 11 });
  });

  it('refuses anything that is not exactly a message', () => {
    const bad: unknown[] = [
      null,
      [],
      'x',
      { v: 2, t: 'cancel', g: G },
      { t: 'cancel', g: G },
      { v: 1, t: 'cancel', g: 123456789012 },
      { v: 1, t: 'cancel', g: 'ABCDEFGHIJ12' },
      { v: 1, t: 'cancel', g: 'short' },
      { v: 1, t: 'dance', g: G },
      { v: 1, t: 'open', g: G, game: 'chess', first: 0, p: 1 },
      { v: 1, t: 'open', g: G, game: 'xo', first: 2, p: 1 },
      { v: 1, t: 'open', g: G, game: 'xo', first: 0, p: '1' },
      { v: 1, t: 'open', g: G, game: 'xo', first: 0, p: 1, commit: 'abc' },
      { v: 1, t: 'move', g: G, n: 0, at: 100 },
      { v: 1, t: 'move', g: G, n: 0, at: 1.5 },
      { v: 1, t: 'move', g: G, n: -1, at: 1 },
      { v: 1, t: 'move', g: G, n: '0', at: 1 },
      { v: 1, t: 'reply', g: G, n: 0, s: 5, r: 'sunk' },
      { v: 1, t: 'reply', g: G, n: 0, s: 5, r: 'hit', ship: '00h1' },
      { v: 1, t: 'reply', g: G, n: 0, s: 5, r: 'sunk', ship: '00h5' },
      { v: 1, t: 'reply', g: G, n: 0, s: 5, r: 'boom' },
      { v: 1, t: 'reveal', g: G, fleet: '00h4', salt: 'xyz' },
      { v: 1, t: 'reveal', g: G, fleet: '00h4;11v2', salt: 'f'.repeat(32) },
    ];
    for (const data of bad) expect(parseData(data), JSON.stringify(data)).toBeNull();
  });
});

describe('parseValue', () => {
  const value = {
    id: 7,
    content: '',
    data: { v: 1, t: 'cancel', g: G },
    content_format: 'markdown' as const,
    is_data: true,
    group_id: 1,
    parent_id: null,
    creator_id: 10,
    creator_username: 'ana',
    description_id: null,
  };

  it('takes the author from Potok and the time when listed', () => {
    expect(parseValue(value)).toEqual({ id: 7, by: 10, name: 'ana', at: null, msg: { t: 'cancel', g: G } });
    const listed = { ...value, inserted_at: '2026-11-30T10:00:00Z', updated_at: '2026-11-30T10:00:00Z' };
    expect(parseValue(listed)?.at).toBe(Date.parse('2026-11-30T10:00:00Z'));
  });

  it('skips values that are not messages', () => {
    expect(parseValue({ ...value, data: { x: 1 } })).toBeNull();
    expect(parseValue({ ...value, data: null })).toBeNull();
  });
});

describe('openOf', () => {
  const open = {
    id: 42,
    content: '',
    data: { v: 1, t: 'open', g: G, game: 'xo', first: 0, p: 10 },
    content_format: 'markdown' as const,
    is_data: true,
    group_id: 1,
    parent_id: null,
    creator_id: 10,
    creator_username: 'ana',
    description_id: null,
  };

  it('finds the game of the open the address names', () => {
    expect(openOf(open, 42)).toBe(G);
  });

  it('finds nothing in another value, a value that is not an open, or a forged one', () => {
    expect(openOf(open, 41)).toBeNull();
    expect(openOf({ ...open, data: { v: 1, t: 'join', g: G, p: 10 } }, 42)).toBeNull();
    expect(openOf({ ...open, creator_id: 11 }, 42)).toBeNull();
    expect(openOf({ ...open, data: { x: 1 } }, 42)).toBeNull();
  });
});

describe('gameIdFrom', () => {
  it('makes 12 characters a game id takes', () => {
    const id = gameIdFrom(new Uint8Array([0, 1, 25, 26, 35, 36, 255, 100, 7, 8, 9, 10]));
    expect(id).toMatch(/^[a-z0-9]{12}$/);
    expect(id.slice(0, 6)).toBe('abz09a');
  });
});
