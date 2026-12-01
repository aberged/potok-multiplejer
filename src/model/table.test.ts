import { describe, expect, it } from 'vitest';
import { c4Rules, type C4State } from '../games/c4/rules';
import { rulesFor } from '../games/registry';
import type { XoState } from '../games/xo/rules';
import { lobbyCutoff, lobbySections, olderCutoff, OPEN_TABLE_TTL_MS, SECTION_PAGE, shownCount } from './lobby';
import { canClaim, CLAIM_AFTER_MS, foldGame, type Game } from './table';
import { ANA, JELENA, MARKO, seeded, shuffle, writer } from './test-helpers';

const fold = (entries: Parameters<typeof foldGame>[0]) => foldGame(entries, rulesFor) as Game;

describe('the table', () => {
  it('has no game without an open', () => {
    const w = writer();
    expect(foldGame([w.join(MARKO)], rulesFor)).toBeNull();
  });

  it('takes the first open and ignores what came before it', () => {
    const w = writer(5);
    const early = w.join(MARKO);
    const open = w.open(ANA, 'xo');
    const second = w.open(JELENA, 'c4');
    const game = fold([second, open, early]);
    expect(game.kind).toBe('xo');
    expect(game.players[0].id).toBe(ANA);
    expect(game.rejected.map((r) => r.id).sort()).toEqual([early.id, second.id].sort());
  });

  it('ignores an open whose p is not its author', () => {
    const w = writer();
    const forged = w.at(ANA, { t: 'open', g: 'abcdefghij12', game: 'xo', first: 0, p: MARKO, for: null, after: null, commit: null });
    expect(foldGame([forged], rulesFor)).toBeNull();
  });

  it('seats the first valid join', () => {
    const w = writer();
    const game = fold([w.open(ANA, 'xo'), w.join(ANA), w.join(MARKO), w.join(JELENA)]);
    expect(game.phase).toBe('playing');
    expect(game.players[1]?.id).toBe(MARKO);
    expect(game.rejected.map((r) => r.why)).toEqual(['own table', 'spectator']);
  });

  it('lets only the invited player sit at a rematch', () => {
    const w = writer();
    const game = fold([w.open(ANA, 'xo', { for: MARKO }), w.join(JELENA), w.join(MARKO)]);
    expect(game.players[1]?.id).toBe(MARKO);
    expect(game.rejected[0].why).toBe('not invited');
  });

  it('refuses a join without the commit battleship needs', () => {
    const w = writer();
    const game = fold([w.open(ANA, 'bs', { commit: 'a'.repeat(64) }), w.join(MARKO)]);
    expect(game.phase).toBe('open');
  });

  it('never opens a battleship table without a commit', () => {
    const w = writer();
    expect(fold([w.open(ANA, 'bs'), w.join(MARKO, 'b'.repeat(64))]).phase).toBe('cancelled');
  });

  it('cancels only by the creator and only before a join', () => {
    const w = writer();
    expect(fold([w.open(ANA, 'xo'), w.cancel(MARKO)]).phase).toBe('open');
    expect(fold([w.open(ANA, 'xo'), w.cancel(ANA), w.join(MARKO)]).phase).toBe('cancelled');
    const w2 = writer();
    expect(fold([w2.open(ANA, 'xo'), w2.join(MARKO), w2.cancel(ANA)]).phase).toBe('playing');
  });

  it('takes moves only from the player on turn, with the right n', () => {
    const w = writer();
    const game = fold([
      w.open(ANA, 'xo'),
      w.join(MARKO),
      w.move(MARKO, 0, 4), // not Marko's turn: Ana moves first
      w.move(JELENA, 0, 4), // a spectator
      w.move(ANA, 1, 4), // wrong n
      w.move(ANA, 0, 4),
      w.move(ANA, 1, 0), // twice in a row
      w.move(MARKO, 1, 4), // taken
      w.move(MARKO, 1, 0),
    ]);
    const state = game.state as XoState;
    expect(state.cells[4]).toBe(0);
    expect(state.cells[0]).toBe(1);
    expect(game.moves).toBe(2);
    expect(game.rejected.map((r) => r.why)).toEqual(['not your turn', 'spectator', 'wrong n', 'not your turn', 'taken']);
  });

  it('keeps the first of two moves with the same n', () => {
    const w = writer();
    const game = fold([w.open(ANA, 'xo'), w.join(MARKO), w.move(ANA, 0, 4), w.move(ANA, 0, 0)]);
    expect((game.state as XoState).cells[4]).toBe(0);
    expect((game.state as XoState).cells[0]).toBeNull();
  });

  it('lets the second seat move first when the open says so', () => {
    const w = writer();
    const game = fold([w.open(ANA, 'xo', { first: 1 }), w.join(MARKO), w.move(MARKO, 0, 4)]);
    expect((game.state as XoState).cells[4]).toBe(1);
  });

  it('ends with a resignation, which only players may make', () => {
    const w = writer();
    const game = fold([w.open(ANA, 'xo'), w.join(MARKO), w.resign(JELENA), w.resign(MARKO), w.move(ANA, 0, 4)]);
    expect(game.phase).toBe('over');
    expect(game.result).toEqual({ winner: 0, reason: 'resign' });
    expect(game.rejected.map((r) => r.why)).toEqual(['spectator', 'over']);
  });

  it('does not take a resignation before anyone sat down', () => {
    const w = writer();
    expect(fold([w.open(ANA, 'xo'), w.resign(ANA)]).phase).toBe('open');
  });

  describe('claims', () => {
    const t0 = Date.parse('2026-11-01T10:00:00Z');

    it('lets the waiting player claim after 48 hours', () => {
      const w = writer();
      const game = fold([w.open(ANA, 'xo', {}, t0), w.join(MARKO, null, t0), w.move(ANA, 0, 4, t0), w.claim(ANA, t0 + CLAIM_AFTER_MS)]);
      expect(game.result).toEqual({ winner: 0, reason: 'claim' });
    });

    it('refuses an early claim, and one by the player on turn', () => {
      const w = writer();
      const game = fold([
        w.open(ANA, 'xo', {}, t0),
        w.join(MARKO, null, t0),
        w.move(ANA, 0, 4, t0),
        w.claim(ANA, t0 + CLAIM_AFTER_MS - 1),
        w.claim(MARKO, t0 + CLAIM_AFTER_MS * 2),
      ]);
      expect(game.phase).toBe('playing');
      expect(game.rejected.map((r) => r.why)).toEqual(['too early', 'your turn']);
    });

    it('asks for times when a claim came live', () => {
      const w = writer();
      const game = fold([w.open(ANA, 'xo', {}, t0), w.join(MARKO, null, t0), w.move(ANA, 0, 4, t0), w.claim(ANA, null)]);
      expect(game.phase).toBe('playing');
      expect(game.needsTimes).toBe(true);
    });

    it('shows the button only to the waiting player, after 48 hours', () => {
      const w = writer();
      const game = fold([w.open(ANA, 'xo', {}, t0), w.join(MARKO, null, t0), w.move(ANA, 0, 4, t0)]);
      expect(canClaim(game, ANA, t0 + CLAIM_AFTER_MS)).toBe(true);
      expect(canClaim(game, ANA, t0 + CLAIM_AFTER_MS - 1)).toBe(false);
      expect(canClaim(game, MARKO, t0 + CLAIM_AFTER_MS)).toBe(false);
      expect(canClaim(game, JELENA, t0 + CLAIM_AFTER_MS)).toBe(false);
    });
  });

  it('folds the same whatever order and however many copies arrive', () => {
    const w = writer();
    const entries = [
      w.open(ANA, 'c4'),
      w.join(MARKO),
      w.join(JELENA),
      w.move(ANA, 0, 3),
      w.move(MARKO, 1, 3),
      w.move(MARKO, 1, 4),
      w.move(ANA, 2, 2),
      w.move(JELENA, 3, 0),
      w.move(MARKO, 3, 4),
    ];
    const expected = fold(entries);
    const random = seeded(7);
    for (let i = 0; i < 50; i++) {
      const mixed = shuffle([...entries, ...entries.slice(0, i % entries.length)], random);
      expect(fold(mixed)).toEqual(expected);
    }
  });

  it('prefers a listed copy, which has a time, over a live one', () => {
    const w = writer();
    const open = w.open(ANA, 'xo');
    expect(fold([open, { ...open, at: 123 }]).openedAt).toBe(123);
    expect(fold([{ ...open, at: 123 }, open]).openedAt).toBe(123);
  });
});

describe('tic-tac-toe', () => {
  const play = (cells: number[]) => {
    const w = writer();
    return fold([w.open(ANA, 'xo'), w.join(MARKO), ...cells.map((cell, n) => w.move(n % 2 ? MARKO : ANA, n, cell))]);
  };

  it('finds every line', () => {
    const lines = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ];
    for (const line of lines) {
      const others = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((c) => !line.includes(c));
      const game = play([line[0], others[0], line[1], others[1], line[2]]);
      expect(game.result).toEqual({ winner: 0, reason: 'win' });
      expect((game.state as XoState).line).toEqual(line);
    }
  });

  it('is a draw when the board fills without a line', () => {
    const game = play([0, 1, 2, 4, 3, 5, 7, 6, 8]);
    expect(game.result).toEqual({ winner: null, reason: 'draw' });
  });

  it('takes no move after the end', () => {
    const w = writer();
    const game = fold([
      w.open(ANA, 'xo'),
      w.join(MARKO),
      ...[0, 3, 1, 4, 2].map((cell, n) => w.move(n % 2 ? MARKO : ANA, n, cell)),
      w.move(MARKO, 5, 5),
    ]);
    expect(game.rejected.at(-1)?.why).toBe('over');
  });

  it('refuses a cell off its board', () => {
    expect(play([9]).rejected[0].why).toBe('off the board');
  });
});

describe('connect four', () => {
  const play = (cols: number[]) => {
    const w = writer();
    return fold([w.open(ANA, 'c4'), w.join(MARKO), ...cols.map((col, n) => w.move(n % 2 ? MARKO : ANA, n, col))]);
  };

  it('drops discs to the bottom', () => {
    const state = play([3, 3, 3]).state as C4State;
    expect([state.cells[3], state.cells[10], state.cells[17]]).toEqual([0, 1, 0]);
    expect(state.heights[3]).toBe(3);
  });

  it('refuses a full column', () => {
    const game = play([0, 0, 0, 0, 0, 0, 0]);
    expect(game.rejected[0].why).toBe('full column');
  });

  it('finds four across, up, and both diagonals, at the edges', () => {
    expect(play([0, 0, 1, 1, 2, 2, 3]).result?.winner).toBe(0);
    expect(play([6, 5, 6, 5, 6, 5, 6]).result?.winner).toBe(0);
    // Diagonal up to the right from the bottom left corner.
    expect(play([0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]).result?.winner).toBe(0);
    // Diagonal down to the right, ending at the bottom right corner.
    expect(play([6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3]).result?.winner).toBe(0);
  });

  it('marks the line', () => {
    expect((play([0, 0, 1, 1, 2, 2, 3]).state as C4State).line).toEqual([0, 1, 2, 3]);
  });

  it('is a draw at 42 discs without a line', () => {
    // Columns filled in pairs so that no four ever line up.
    const order = [0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 2, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 4, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5, 4, 6, 6, 6, 6, 6, 6];
    const game = play(order);
    expect(game.rejected).toEqual([]);
    expect(game.result).toEqual({ winner: null, reason: 'draw' });
    expect(c4Rules.expect(game.state as C4State)).toBeNull();
  });
});

describe('the lobby', () => {
  const now = Date.parse('2026-11-30T12:00:00Z');

  it('puts every game in its section for the viewer', () => {
    const g = (id: string) => id.padEnd(12, 'x');
    const games = [
      fold([{ id: 1, by: ANA, name: 'ana', at: now, msg: { t: 'open', g: g('a'), game: 'xo', first: 0, p: ANA, for: null, after: null, commit: null } }]),
      fold([
        { id: 2, by: MARKO, name: 'marko', at: now, msg: { t: 'open', g: g('b'), game: 'xo', first: 0, p: MARKO, for: null, after: null, commit: null } },
      ]),
      fold([
        { id: 3, by: MARKO, name: 'marko', at: now - OPEN_TABLE_TTL_MS, msg: { t: 'open', g: g('c'), game: 'xo', first: 0, p: MARKO, for: null, after: null, commit: null } },
      ]),
      fold([
        { id: 4, by: MARKO, name: 'marko', at: now, msg: { t: 'open', g: g('d'), game: 'xo', first: 0, p: MARKO, for: ANA, after: null, commit: null } },
      ]),
      fold([
        { id: 5, by: MARKO, name: 'marko', at: now, msg: { t: 'open', g: g('e'), game: 'xo', first: 0, p: MARKO, for: null, after: null, commit: null } },
        { id: 6, by: ANA, name: 'ana', at: now, msg: { t: 'join', g: g('e'), p: ANA, commit: null } },
      ]),
      fold([
        { id: 7, by: MARKO, name: 'marko', at: now, msg: { t: 'open', g: g('f'), game: 'xo', first: 0, p: MARKO, for: null, after: null, commit: null } },
        { id: 8, by: JELENA, name: 'jelena', at: now, msg: { t: 'join', g: g('f'), p: JELENA, commit: null } },
      ]),
      fold([
        { id: 9, by: MARKO, name: 'marko', at: now, msg: { t: 'open', g: g('h'), game: 'xo', first: 1, p: MARKO, for: null, after: null, commit: null } },
        { id: 10, by: ANA, name: 'ana', at: now, msg: { t: 'join', g: g('h'), p: ANA, commit: null } },
        { id: 11, by: ANA, name: 'ana', at: now, msg: { t: 'resign', g: g('h') } },
      ]),
    ];
    const sections = lobbySections(games, ANA, now);
    const ids = (list: Game[]) => list.map((game) => game.g[0]);
    expect(ids(sections.waiting)).toEqual(['e', 'a']);
    expect(ids(sections.open)).toEqual(['d', 'b']);
    expect(ids(sections.live)).toEqual(['f']);
    expect(ids(sections.finished)).toEqual(['h']);
    expect(sections.myTurn).toEqual([]);

    expect(ids(lobbySections(games, MARKO, now).myTurn)).toEqual(['f', 'e']);
  });

  it('reads back to the open of the K-th newest table', () => {
    expect(lobbyCutoff([])).toBeNull();
    expect(lobbyCutoff([5, 9, 1], 2)).toBe(5);
    expect(lobbyCutoff([5, 9, 1], 10)).toBe(1);
  });

  it('reads older games back to the K-th table below what is read', () => {
    const opens = [100, 90, 80, 70, 60, 50];
    expect(olderCutoff(opens, 85, 2)).toEqual({ cutoff: 70, enough: true });
    // Only two tables below 65: read down to the oldest, but more tables may wait to be listed.
    expect(olderCutoff(opens, 65, 3)).toEqual({ cutoff: 50, enough: false });
    expect(olderCutoff(opens, 50, 3)).toEqual({ cutoff: null, enough: false });
    expect(olderCutoff(new Set(opens), Number.POSITIVE_INFINITY, 1)).toEqual({ cutoff: 100, enough: true });
  });

  it('keeps every game of a section and shows a page of them at a time', () => {
    // 45 games Ana resigned, each with ids of its own.
    const finished = Array.from({ length: 45 }, (_, i) => {
      const g = `g${String(i).padStart(11, '0')}`;
      const id = i * 10;
      return fold([
        { id: id + 1, by: ANA, name: 'ana', at: null, msg: { t: 'open', g, game: 'xo', first: 0, p: ANA, for: null, after: null, commit: null } },
        { id: id + 2, by: MARKO, name: 'marko', at: null, msg: { t: 'join', g, p: MARKO, commit: null } },
        { id: id + 3, by: ANA, name: 'ana', at: null, msg: { t: 'resign', g } },
      ]);
    });
    const sections = lobbySections(finished, ANA, now);
    expect(sections.finished).toHaveLength(45);
    expect(sections.finished[0].lastId).toBeGreaterThan(sections.finished[44].lastId);
    expect(shownCount(45, undefined)).toBe(SECTION_PAGE);
    expect(shownCount(45, SECTION_PAGE * 2)).toBe(40);
    expect(shownCount(45, SECTION_PAGE * 3)).toBe(45);
    expect(shownCount(3, undefined)).toBe(3);
  });
});
