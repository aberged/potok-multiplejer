// Reading. The listener for new values comes first, so nothing written while
// the lists load is missed; every value goes into its game's entries (one per
// id) and the game is folded again from all of them, so values may arrive in
// any order and any number of times.
//
// The lobby reads the newest tables, then every value back to the open of
// the 40th newest, so those games are whole. The viewer's own older games
// and older games that moved recently are then read one by one. "Load older
// games" reads on the same way, 40 tables further back each time. A game
// opened from a link or a value is read whole when it is needed.

import { rulesFor } from '../games/registry';
import { lobbyCutoff, olderCutoff } from '../model/lobby';
import { parseValue, type Entry } from '../model/protocol';
import { foldGame, type Game } from '../model/table';
import type { PotokError, PotokListedValue, PotokListOptions, PotokValue } from '../potok';
import { ui } from '../words';
import { runAuto } from './auto';
import { pruneFleets } from './fleets';
import { state, toast, update, type Phase } from './state';

const PAGE = 200;
/** The most values the first loading reads for the lobby. */
const WINDOW = 3_000;
/** The viewer's older games, and older games with new moves, read after the lobby. */
const OLDER_GAMES = 20;
/** A game is never longer than this many pages. */
const GAME_PAGES = 10;

/** Every entry of every game: `g` → id → entry. */
const entries = new Map<string, Map<number, Entry>>();
/** Live claims (by id) a game was read again for, to learn their times. */
const timedClaims = new Set<number>();

function errorPhase(error: PotokError['error']): Phase {
  if (error === 'unknown_method') return 'outdated';
  if (error === 'preview') return 'previewFrame';
  if (error === 'not_a_member' || error === 'forbidden') return 'denied';
  return 'failed';
}

type ListReply = { ok: true; values: PotokListedValue[]; has_more: boolean } | PotokError;

async function list(options: PotokListOptions): Promise<ListReply> {
  try {
    return await window.potok.listValues(options);
  } catch {
    return { ok: false, error: 'timeout' };
  }
}

export async function boot() {
  update((s) => (s.phase = 'loading'));
  pruneFleets();

  const profile = await window.potok.getCurrentProfile().catch(() => undefined);
  if (profile === undefined) {
    update((s) => (s.phase = 'failed'));
    return;
  }
  if (profile === null) {
    update((s) => (s.phase = 'guest'));
    return;
  }
  update((s) => (s.me = { id: profile.id, name: profile.username }));

  void window.potok
    .getGroup()
    .then((reply) => reply.ok && update((s) => (s.groupName = reply.group.name)))
    .catch(() => {});

  window.potok.onNewValue((value) => ingestValue(value, true));
  await loadLobby();
}

// How far back the lobby has read. Every value with an id at or above
// `covered` is read (0 once all are), so every game opened there is whole.
// Tables (`open` values) are listed newest first, a page after another.
const NOTHING_READ = Number.MAX_SAFE_INTEGER;
let covered = NOTHING_READ;
let opensBefore: number | undefined;
let opensDone = false;
/** The ids of every `open` taken in, from lists and live. */
const openIds = new Set<number>();
const OPENS_PAGE = 100;

/** The next page of tables, older than those listed so far. */
async function listOpens(): Promise<ListReply> {
  const reply = await list({ match: { v: 1, t: 'open' }, orderDir: 'desc', limit: OPENS_PAGE, ...(opensBefore ? { beforeId: opensBefore } : {}) });
  if (!reply.ok) return reply;
  reply.values.forEach((value) => ingestValue(value));
  const oldest = reply.values.at(-1)?.id;
  if (oldest !== undefined) opensBefore = oldest;
  if (!reply.has_more) opensDone = true;
  return reply;
}

/** Whether there are games older than what is read: tables below `covered`, listed or not yet. */
const olderWait = () => covered > 0 && (!opensDone || [...openIds].some((id) => id < covered));

/** Reads the values below `covered`, newest first, down to `cutoff`, at most WINDOW of them; then marks the games that are whole. */
async function readBack(cutoff: number): Promise<boolean> {
  let ok = true;
  let count = 0;
  for (;;) {
    const page = await list({ orderDir: 'desc', limit: PAGE, ...(covered < NOTHING_READ ? { beforeId: covered } : {}) });
    if (!page.ok) {
      ok = false;
      break;
    }
    page.values.forEach((value) => ingestValue(value));
    count += page.values.length;
    const lowest = page.values.at(-1)?.id;
    if (!page.has_more || lowest === undefined) {
      covered = 0;
      break;
    }
    covered = lowest;
    if (lowest <= cutoff || count >= WINDOW) break;
  }

  await settled();
  const whole: string[] = [];
  update((s) => {
    for (const game of Object.values(s.games)) {
      if (game.openId < covered || s.complete[game.g]) continue;
      s.complete[game.g] = true;
      whole.push(game.g);
    }
    s.hasOlder = olderWait();
  });
  // Folded again now that they are whole, so their automatic writes may go.
  whole.forEach(refold);
  return ok;
}

/** How many games the lobby can list. */
const listed = () => Object.values(state.games).filter((game) => state.complete[game.g] && game.phase !== 'cancelled').length;

export async function loadLobby() {
  const me = state.me;
  if (!me) return;
  update((s) => (s.loadingLobby = true));

  const opens = await listOpens();
  if (!opens.ok) {
    update((s) => {
      s.phase = errorPhase(opens.error);
      s.loadingLobby = false;
    });
    return;
  }

  const cutoff = lobbyCutoff(openIds);
  if (cutoff === null) covered = 0;
  else await readBack(cutoff);
  update((s) => {
    s.phase = 'ready';
    s.hasOlder = olderWait();
  });

  const wanted = new Set<string>();
  const mine = await Promise.all([
    list({ match: { v: 1, t: 'open', p: me.id }, orderDir: 'desc', limit: OLDER_GAMES / 2 }),
    list({ match: { v: 1, t: 'join', p: me.id }, orderDir: 'desc', limit: OLDER_GAMES / 2 }),
  ]);
  for (const reply of mine) {
    if (!reply.ok) continue;
    for (const value of reply.values) {
      const entry = parseValue(value);
      if (entry && entry.by === me.id) wanted.add(entry.msg.g);
    }
  }
  // Games that moved recently but were opened before the window.
  for (const g of entries.keys()) if (!state.games[g]) wanted.add(g);

  const older = [...wanted].filter((g) => !state.complete[g]).slice(0, OLDER_GAMES);
  for (const g of older) await fetchGame(g);
  update((s) => (s.loadingLobby = false));

  // Values of unknown games that came live while the lobby loaded.
  for (const g of entries.keys()) if (!state.games[g] && !state.complete[g]) void fetchGame(g);
}

/**
 * The next older part of the history, on request: down to the open of the
 * 40th table below what is read, listing older tables first when fewer are
 * known. Says how many games the lobby gained.
 */
export async function loadOlder() {
  if (state.loadingOlder || state.loadingLobby || !olderWait()) return;
  update((s) => (s.loadingOlder = true));
  const before = listed();

  let ok = true;
  let next = olderCutoff(openIds, covered);
  if (!next.enough && !opensDone) {
    ok = (await listOpens()).ok;
    next = olderCutoff(openIds, covered);
  }
  if (ok && next.cutoff !== null) ok = await readBack(next.cutoff);

  update((s) => {
    s.loadingOlder = false;
    s.hasOlder = olderWait();
  });
  if (!ok) toast(ui.t('loadFailed'), 'error');
  else {
    const gained = listed() - before;
    toast(gained > 0 ? ui.t('olderLoaded', { n: gained }) : ui.t('noOlder'));
  }
}

/** Reads one game whole. */
export async function fetchGame(g: string): Promise<boolean> {
  if (state.fetching[g]) return false;
  update((s) => (s.fetching[g] = true));

  let ok = true;
  let afterId: number | undefined;
  for (let page = 0; page < GAME_PAGES; page++) {
    const reply = await list({ match: { v: 1, g }, orderDir: 'asc', limit: PAGE, ...(afterId ? { afterId } : {}) });
    if (!reply.ok) {
      ok = false;
      break;
    }
    reply.values.forEach((value) => ingestValue(value));
    const last = reply.values.at(-1)?.id;
    if (!reply.has_more || last === undefined) break;
    afterId = last;
  }

  update((s) => {
    delete s.fetching[g];
    if (ok) s.complete[g] = true;
  });
  refold(g);
  return ok;
}

/** Takes in a value, from a list, from Potok live, or as the answer to the viewer's own write. */
export function ingestValue(value: PotokValue | PotokListedValue, live = false) {
  const entry = parseValue(value);
  if (!entry) return;
  const g = entry.msg.g;

  let known = entries.get(g);
  const unknownGame = !known;
  if (!known) {
    known = new Map();
    entries.set(g, known);
  }
  const before = known.get(entry.id);
  if (before && !(before.at === null && entry.at !== null)) return;
  known.set(entry.id, entry);
  if (entry.msg.t === 'open') openIds.add(entry.id);

  if (live && unknownGame) {
    // A table opened right now has nothing before it; any other value of an unknown game needs its history.
    if (entry.msg.t === 'open') update((s) => (s.complete[g] = true));
    else if (!state.loadingLobby) void fetchGame(g);
  }
  refold(g);
}

const dirty = new Set<string>();
let flushing: Promise<void> | null = null;

/** Folds the game again, together with the others that changed in the same task. */
function refold(g: string) {
  dirty.add(g);
  flushing ??= Promise.resolve().then(flush);
}

/** Waits for the folds already asked for. */
const settled = () => flushing ?? Promise.resolve();

function flush() {
  flushing = null;
  const changed = [...dirty];
  dirty.clear();

  const folded: Game[] = [];
  update((s) => {
    for (const g of changed) {
      const game = foldGame(entries.get(g)?.values() ?? [], rulesFor);
      if (game) {
        s.games[g] = game;
        folded.push(game);
      } else delete s.games[g];
    }
  });

  for (const game of folded) {
    if (game.needsTimes) readTimes(game.g);
    runAuto(game, (value) => ingestValue(value, true));
  }
}

/** A claim came live, without its time: read the game again to judge it. */
function readTimes(g: string) {
  if (!state.complete[g] || state.fetching[g]) return;
  const untimed = [...(entries.get(g)?.values() ?? [])].filter((entry) => entry.msg.t === 'claim' && entry.at === null);
  const fresh = untimed.filter((entry) => !timedClaims.has(entry.id));
  if (fresh.length === 0) return;
  fresh.forEach((entry) => timedClaims.add(entry.id));
  void fetchGame(g);
}
