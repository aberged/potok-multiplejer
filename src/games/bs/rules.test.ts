import { describe, expect, it } from 'vitest';
import { commitOf, sha256Hex } from '../../model/commit';
import {
  canonFleet,
  FLEET_CELLS,
  fits,
  fleetProblem,
  parseFleet,
  randomFleet,
  ring,
  shipCells,
  type Ship,
} from '../../model/fleet';
import type { Entry, Msg } from '../../model/protocol';
import { foldGame, type Game } from '../../model/table';
import { ANA, G, JELENA, MARKO, seeded, shuffle, writer } from '../../model/test-helpers';
import { rulesFor } from '../registry';
import { pendingAutoWrites, replyProblem, type BsState, type Side, type StoredFleet } from './rules';

// Both players scan the other's board row by row. Ana's fleet sits low and
// Marko's high, so Ana always finds the whole fleet first.
//
// Ana's fleet:                      Marko's fleet:
//   4 at (0,3) across                 4 at (0,3) across
//   3 at (0,5), (4,5) across          3 at (9,0), (7,0) down
//   2 at (0,7), (3,7), (6,7) across   2 at (0,0), (2,0), (4,0) down
//   1 at (0,9), (2,9), (4,9), (6,9)   1 at (0,5), (2,5), (4,5), (6,5)
const FLEET_A: Ship[] = [
  { x: 0, y: 3, d: 'h', len: 4 },
  { x: 0, y: 5, d: 'h', len: 3 },
  { x: 4, y: 5, d: 'h', len: 3 },
  { x: 0, y: 7, d: 'h', len: 2 },
  { x: 3, y: 7, d: 'h', len: 2 },
  { x: 6, y: 7, d: 'h', len: 2 },
  { x: 0, y: 9, d: 'h', len: 1 },
  { x: 2, y: 9, d: 'h', len: 1 },
  { x: 4, y: 9, d: 'h', len: 1 },
  { x: 6, y: 9, d: 'h', len: 1 },
];
const FLEET_B: Ship[] = [
  { x: 0, y: 3, d: 'h', len: 4 },
  { x: 9, y: 0, d: 'v', len: 3 },
  { x: 7, y: 0, d: 'v', len: 3 },
  { x: 0, y: 0, d: 'v', len: 2 },
  { x: 2, y: 0, d: 'v', len: 2 },
  { x: 4, y: 0, d: 'v', len: 2 },
  { x: 0, y: 5, d: 'h', len: 1 },
  { x: 2, y: 5, d: 'h', len: 1 },
  { x: 4, y: 5, d: 'h', len: 1 },
  { x: 6, y: 5, d: 'h', len: 1 },
];
const SALT_A = 'a'.repeat(32);
const SALT_B = 'b'.repeat(32);

describe('fleet', () => {
  it('takes both test fleets', () => {
    expect(fleetProblem(FLEET_A)).toBeNull();
    expect(fleetProblem(FLEET_B)).toBeNull();
  });

  it('refuses ships that touch, even at a corner', () => {
    const touching = FLEET_A.map((ship, i) => (i === 9 ? { ...ship, x: 7, y: 8 } : ship));
    expect(fleetProblem(touching)).toBe('touching');
  });

  it('refuses overlaps, ships off the board and the wrong ships', () => {
    expect(fleetProblem(FLEET_A.map((ship, i) => (i === 9 ? { ...ship, x: 0, y: 3 } : ship)))).toBe('overlap');
    expect(fleetProblem(FLEET_A.map((ship, i) => (i === 0 ? { ...ship, x: 8 } : ship)))).toBe('bounds');
    expect(fleetProblem(FLEET_A.slice(1))).toBe('composition');
    expect(fleetProblem(FLEET_A.map((ship, i) => (i === 9 ? { ...ship, len: 2 } : ship)))).toBe('composition');
  });

  it('writes the same text whatever the order of the ships', () => {
    const text = canonFleet(FLEET_A);
    expect(canonFleet(shuffle(FLEET_A, seeded(3)))).toBe(text);
    expect(text.split(',')[0]).toBe('03h4');
    expect(canonFleet(parseFleet(text)!)).toBe(text);
    // A ship of one cell is always across.
    expect(canonFleet(FLEET_A.map((ship) => (ship.len === 1 ? { ...ship, d: 'v' as const } : ship)))).toBe(text);
  });

  it('places a valid fleet at random', () => {
    const random = seeded(11);
    for (let i = 0; i < 1000; i++) expect(fleetProblem(randomFleet(random))).toBeNull();
  });

  it('knows where a ship fits', () => {
    expect(fits(FLEET_A, { x: 9, y: 9, d: 'h', len: 1 }, null)).toBe(true);
    expect(fits(FLEET_A, { x: 1, y: 2, d: 'h', len: 1 }, null)).toBe(false);
    expect(fits(FLEET_A, { x: 0, y: 0, d: 'h', len: 4 }, 0)).toBe(true);
    expect(fits(FLEET_A, { x: 0, y: 0, d: 'h', len: 4 }, null)).toBe(true);
    expect(fits(FLEET_A, { x: 7, y: 2, d: 'v', len: 4 }, 0)).toBe(false);
  });

  it('draws the water around cells', () => {
    expect(ring([0])).toEqual([1, 10, 11]);
    expect(ring(shipCells({ x: 4, y: 4, d: 'h', len: 2 }))).toHaveLength(10);
  });
});

describe('commit', () => {
  it('is SHA-256', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('changes with the salt, the game and the player', () => {
    const fleet = canonFleet(FLEET_A);
    const base = commitOf(G, ANA, fleet, SALT_A);
    expect(commitOf(G, ANA, fleet, SALT_B)).not.toBe(base);
    expect(commitOf('zzzzzzzzzzzz', ANA, fleet, SALT_A)).not.toBe(base);
    expect(commitOf(G, MARKO, fleet, SALT_A)).not.toBe(base);
  });
});

/** A game between Ana and Marko, played by a script: shooters scan their target board row by row. */
function game(options: { lie?: (entry: Entry, game: Game<BsState>) => Msg | null; fleetB?: Ship[]; stop?: (game: Game<BsState>) => boolean } = {}) {
  const fleetB = options.fleetB ?? FLEET_B;
  const stored: Record<string, StoredFleet> = {};
  const commitA = commitOf(G, ANA, canonFleet(FLEET_A), SALT_A);
  const commitB = commitOf(G, MARKO, canonFleet(fleetB), SALT_B);
  stored[commitA] = { fleet: canonFleet(FLEET_A), salt: SALT_A };
  stored[commitB] = { fleet: canonFleet(fleetB), salt: SALT_B };
  const fleetFor = (commit: string) => stored[commit] ?? null;

  const w = writer();
  const entries: Entry[] = [w.open(ANA, 'bs', { commit: commitA }), w.join(MARKO, commitB)];
  const fold = () => foldGame(entries, rulesFor) as Game<BsState>;

  for (let guard = 0; guard < 1000; guard++) {
    const current = fold();
    if (options.stop?.(current)) break;
    if (current.phase === 'over') {
      const writes = [ANA, MARKO].flatMap((who) => pendingAutoWrites(current, who, fleetFor).map((write) => [who, write.msg] as const));
      if (writes.length === 0) break;
      writes.forEach(([who, msg]) => entries.push(w.at(who, msg)));
      continue;
    }
    const expected = current.expect!;
    const who = expected.seat === 0 ? ANA : MARKO;
    if (expected.t === 'move') {
      const target = current.state!.sides[expected.seat === 0 ? 1 : 0];
      const cell = target.shots.findIndex((shot, c) => shot === null && !target.water[c]);
      entries.push(w.at(who, { t: 'move', g: G, n: current.state!.shots.length, at: cell }));
    } else {
      const [write] = pendingAutoWrites(current, who, fleetFor);
      const entry = w.at(who, write.msg);
      const lie = options.lie?.(entry, current);
      entries.push(lie ? { ...entry, msg: lie } : entry);
    }
  }
  return { final: fold(), entries };
}

describe('battleship', () => {
  it('plays an honest game to the end, and both fleets check out', () => {
    const { final } = game();
    expect(final.phase).toBe('over');
    expect(final.result).toEqual({ winner: 0, reason: 'win' });
    expect(final.state!.reveals).toEqual(['ok', 'ok']);
    expect(final.state!.sides[1].hits).toBe(FLEET_CELLS);
    expect(final.state!.sides[1].sunk).toHaveLength(10);
    expect(final.rejected).toEqual([]);
  });

  it('keeps the turn after a hit and passes it after a miss', () => {
    const { final } = game({ stop: (g) => (g.state?.shots.length ?? 0) >= 3 && g.expect?.t === 'move' });
    const shots = final.state!.shots;
    // Ana: (0,0) hits Marko's 2 down and she shoots again; (1,0) misses; Marko's (0,0) misses too.
    expect(shots.map((shot) => [shot.by, shot.cell, shot.r])).toEqual([
      [0, 0, 'hit'],
      [0, 1, 'miss'],
      [1, 0, 'miss'],
    ]);
  });

  it('folds the same whatever order the values arrive in', () => {
    const { final, entries } = game();
    const random = seeded(5);
    for (let i = 0; i < 10; i++) expect(foldGame(shuffle(entries, random), rulesFor)).toEqual(final);
  });

  it('takes a reply only for the shot it names, from the defender', () => {
    const { final, entries } = game({ stop: (g) => g.expect?.t === 'reply' });
    const w = writer(entries.at(-1)!.id + 1);
    const shot = final.state!.pending!;
    const more = [
      w.at(ANA, { t: 'reply', g: G, n: shot.n, s: shot.id, r: 'miss', ship: null }),
      w.at(MARKO, { t: 'reply', g: G, n: shot.n, s: shot.id + 1, r: 'hit', ship: null }),
      w.at(JELENA, { t: 'reply', g: G, n: shot.n, s: shot.id, r: 'hit', ship: null }),
      w.at(MARKO, { t: 'move', g: G, n: 1, at: 5 }),
    ];
    const after = foldGame([...entries, ...more], rulesFor) as Game<BsState>;
    expect(after.rejected.map((r) => r.why)).toEqual(['not your turn', 'not this shot', 'spectator', 'not your turn']);
    expect(after.state!.pending?.id).toBe(shot.id);
  });

  it('keeps the first of two identical replies (two tabs of the defender)', () => {
    const { final, entries } = game({ stop: (g) => g.expect?.t === 'reply' });
    const w = writer(entries.at(-1)!.id + 1);
    const shot = final.state!.pending!;
    const reply = { t: 'reply' as const, g: G, n: shot.n, s: shot.id, r: 'hit' as const, ship: null };
    const after = foldGame([...entries, w.at(MARKO, reply), w.at(MARKO, reply)], rulesFor) as Game<BsState>;
    expect(after.state!.sides[1].hits).toBe(1);
    expect(after.rejected).toHaveLength(1);
  });

  it('refuses a shot at a cell shot before', () => {
    const { entries } = game({ stop: (g) => (g.state?.shots.length ?? 0) === 1 && g.expect?.t === 'move' });
    const w = writer(entries.at(-1)!.id + 1);
    const after = foldGame([...entries, w.at(ANA, { t: 'move', g: G, n: 1, at: 0 })], rulesFor) as Game<BsState>;
    expect(after.rejected.at(-1)?.why).toBe('shot already');
  });

  it('catches a lie at the reveal and gives the game to the other player', () => {
    // Marko answers "miss" to Ana's very first hit: the game goes on, and the reveal shows the lie.
    let lied = false;
    const { final } = game({
      lie: (entry, current) => {
        if (lied || entry.by !== MARKO || entry.msg.t !== 'reply' || entry.msg.r !== 'hit') return null;
        lied = true;
        void current;
        return { ...entry.msg, r: 'miss' };
      },
    });
    expect(lied).toBe(true);
    expect(final.state!.reveals[1]).toBe('lied');
    expect(final.result?.winner).toBe(0);
  });

  it('gives the game to the honest player when the liar would have won', () => {
    // Marko hides every hit: Ana runs out of cells first and that proves the lie.
    const { final } = game({
      lie: (entry) => (entry.by === MARKO && entry.msg.t === 'reply' && entry.msg.r !== 'miss' ? { ...entry.msg, r: 'miss', ship: null } : null),
    });
    expect(final.result).toEqual({ winner: 0, reason: 'lied' });
    expect(final.state!.reveals[1]).toBe('lied');
  });

  it('checks the hash and the fleet of a reveal', () => {
    const { entries } = game({ stop: (g) => g.phase === 'over' });
    const w = writer(entries.at(-1)!.id + 1);
    const wrongSalt = w.at(MARKO, { t: 'reveal', g: G, fleet: canonFleet(FLEET_B), salt: 'c'.repeat(32) });
    const after = foldGame([...entries, wrongSalt], rulesFor) as Game<BsState>;
    expect(after.state!.reveals[1]).toBe('hash');
    expect(after.result?.winner).toBe(0);

    // Ana, the winner, reveals a fleet that is not what she committed to: she loses the game.
    const w2 = writer(entries.at(-1)!.id + 1);
    const bad = w2.at(ANA, { t: 'reveal', g: G, fleet: canonFleet(FLEET_B), salt: SALT_A });
    const after2 = foldGame([...entries, bad], rulesFor) as Game<BsState>;
    expect(after2.state!.reveals[0]).toBe('hash');
    expect(after2.result).toEqual({ winner: 1, reason: 'lied' });
  });

  it('refuses a reveal before the end and a second one', () => {
    const { final, entries } = game();
    const w = writer(entries.at(-1)!.id + 1);
    const again = w.at(ANA, { t: 'reveal', g: G, fleet: canonFleet(FLEET_A), salt: SALT_A });
    expect((foldGame([...entries, again], rulesFor) as Game).rejected.at(-1)?.why).toBe('revealed already');
    expect(final.rejected).toEqual([]);

    const early = game({ stop: (g) => (g.state?.shots.length ?? 0) === 2 });
    const w2 = writer(early.entries.at(-1)!.id + 1);
    const tooSoon = w2.at(ANA, { t: 'reveal', g: G, fleet: canonFleet(FLEET_A), salt: SALT_A });
    expect((foldGame([...early.entries, tooSoon], rulesFor) as Game).rejected.at(-1)?.why).toBe('playing');
  });

  it('reveals after a resignation too', () => {
    const { entries } = game({ stop: (g) => (g.state?.shots.length ?? 0) === 4 && g.expect?.t === 'move' });
    const w = writer(entries.at(-1)!.id + 1);
    const resigned = foldGame([...entries, w.resign(MARKO)], rulesFor) as Game<BsState>;
    expect(resigned.result).toEqual({ winner: 0, reason: 'resign' });
    const fleetFor = (commit: string) =>
      commit === resigned.state!.commits[1] ? { fleet: canonFleet(FLEET_B), salt: SALT_B } : null;
    expect(pendingAutoWrites(resigned, MARKO, fleetFor).map((write) => write.key)).toEqual([`${G}:reveal`]);
  });

  describe('pending writes', () => {
    it('writes nothing for a spectator, without the fleet, or once answered', () => {
      const { final } = game({ stop: (g) => g.expect?.t === 'reply' });
      const fleetFor = (commit: string) => (commit === final.state!.commits[1] ? { fleet: canonFleet(FLEET_B), salt: SALT_B } : null);
      expect(pendingAutoWrites(final, JELENA, fleetFor)).toEqual([]);
      expect(pendingAutoWrites(final, MARKO, () => null)).toEqual([]);
      expect(pendingAutoWrites(final, ANA, fleetFor)).toEqual([]);
      const [write] = pendingAutoWrites(final, MARKO, fleetFor);
      expect(write.msg).toMatchObject({ t: 'reply', n: 0, r: 'hit' });
    });
  });
});

describe('answers no fleet could give', () => {
  const side = (hits: number[], sunk: Ship[] = []): Side => {
    const s: Side = { shots: Array(100).fill(null), hits: 0, sunk: [], water: Array(100).fill(false) };
    hits.forEach((cell, n) => {
      s.shots[cell] = { n, id: n + 1, by: 0, cell, r: 'hit', ship: null };
      s.hits += 1;
    });
    for (const ship of sunk) {
      shipCells(ship).forEach((cell, i) => {
        s.shots[cell] = { n: 100 + i, id: 200 + i, by: 0, cell, r: 'sunk', ship };
        s.hits += 1;
      });
      s.sunk.push(ship);
      ring(shipCells(ship)).forEach((cell) => (s.water[cell] = true));
    }
    return s;
  };

  it('takes a miss anywhere', () => {
    expect(replyProblem(side([0]), 11, 'miss', null)).toBeNull();
  });

  it('refuses hits that touch at a corner', () => {
    expect(replyProblem(side([0]), 11, 'hit', null)).toBe('hits touch');
  });

  it('refuses a hit in the water around a sunk ship', () => {
    expect(replyProblem(side([], [{ x: 0, y: 0, d: 'h', len: 1 }]), 1, 'hit', null)).toBe('hit in water');
  });

  it('refuses a run longer than any ship left', () => {
    expect(replyProblem(side([0, 1, 2]), 3, 'hit', null)).toBe('too long');
    expect(replyProblem(side([0, 1, 2]), 3, 'sunk', { x: 0, y: 0, d: 'h', len: 4 })).toBeNull();
  });

  it('takes a sunk ship only if it is exactly the run of hits', () => {
    expect(replyProblem(side([0]), 1, 'sunk', { x: 0, y: 0, d: 'h', len: 2 })).toBeNull();
    expect(replyProblem(side([0]), 1, 'sunk', { x: 1, y: 0, d: 'h', len: 1 })).toBe('not the run');
    expect(replyProblem(side([0]), 1, 'sunk', null)).toBe('no ship');
  });

  it('refuses a sunk ship of a kind already all sunk', () => {
    const fourSunk = side([], [{ x: 0, y: 0, d: 'h', len: 4 }]);
    expect(replyProblem(fourSunk, 66, 'hit', null)).toBeNull();
    const ones = side(
      [],
      [
        { x: 0, y: 9, d: 'h', len: 1 },
        { x: 2, y: 9, d: 'h', len: 1 },
        { x: 4, y: 9, d: 'h', len: 1 },
        { x: 6, y: 9, d: 'h', len: 1 },
      ],
    );
    expect(replyProblem(ones, 55, 'sunk', { x: 5, y: 5, d: 'h', len: 1 })).toBe('no such ship left');
  });
});
