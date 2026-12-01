// The lobby: which games go in which section for the viewer, how many a
// section shows, and how far back each loading reads.

import { seatOf, type Game } from './table';

/** A table nobody sat down at leaves the lobby after a day. */
export const OPEN_TABLE_TTL_MS = 24 * 60 * 60 * 1000;
/** How many tables a loading reads completely: the newest first, then older ones on request. */
export const LOBBY_TABLES = 40;
/** How many games a section shows at first, and how many more each "show more" adds. */
export const SECTION_PAGE = 20;

export type Sections = {
  /** The viewer's games where it is their turn. */
  myTurn: Game[];
  /** The viewer's games where they wait: for a player, or for the other's move. */
  waiting: Game[];
  /** Tables the viewer may sit down at. */
  open: Game[];
  /** Other people's games, to watch. */
  live: Game[];
  finished: Game[];
};

const newestFirst = (a: Game, b: Game) => b.lastId - a.lastId;

export function lobbySections(games: Iterable<Game>, me: number | null, now: number): Sections {
  const sections: Sections = { myTurn: [], waiting: [], open: [], live: [], finished: [] };

  for (const game of games) {
    const seat = seatOf(game, me);
    if (game.phase === 'cancelled') continue;

    if (game.phase === 'open') {
      if (seat !== null) sections.waiting.push(game);
      else if (game.forId === me && me !== null) sections.open.push(game);
      else if (game.forId === null && (game.openedAt === null || now - game.openedAt < OPEN_TABLE_TTL_MS)) sections.open.push(game);
    } else if (game.phase === 'playing') {
      if (seat === null) sections.live.push(game);
      else if (game.expect?.seat === seat) sections.myTurn.push(game);
      else sections.waiting.push(game);
    } else {
      sections.finished.push(game);
    }
  }

  sections.myTurn.sort(newestFirst);
  sections.waiting.sort(newestFirst);
  sections.open.sort(newestFirst);
  sections.live.sort(newestFirst);
  sections.finished.sort(newestFirst);
  return sections;
}

/** The id below which the first loading stops: the open of the K-th newest table. */
export function lobbyCutoff(openIds: Iterable<number>, k = LOBBY_TABLES): number | null {
  return olderCutoff(openIds, Number.POSITIVE_INFINITY, k).cutoff;
}

/**
 * Where the next loading of older games stops, when every value from
 * `covered` up is read already: at the open of the K-th newest table below
 * `covered`. `enough` says whether K such tables are known; without them,
 * older tables must be listed first.
 */
export function olderCutoff(
  openIds: Iterable<number>,
  covered: number,
  k = LOBBY_TABLES,
): { cutoff: number | null; enough: boolean } {
  const below = [...openIds].filter((id) => id < covered).sort((a, b) => b - a);
  if (below.length === 0) return { cutoff: null, enough: false };
  return { cutoff: below[Math.min(k, below.length) - 1], enough: below.length >= k };
}

/** How many games of a list a section shows, given what the viewer asked for. */
export function shownCount(total: number, asked: number | undefined): number {
  return Math.min(total, asked ?? SECTION_PAGE);
}
