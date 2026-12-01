// What the viewer's client writes on its own in battleship: the reply to a
// shot at their fleet, and the reveal of the fleet once the game is over.
// Only for games whose whole history is loaded, at most once per write in
// this tab, after a short random wait (another tab of the same player may
// answer first; the fold keeps one reply anyway), and again later if Potok
// refused it.

import { pendingAutoWrites, type BsState } from '../games/bs/rules';
import { seatOf, type Game } from '../model/table';
import type { PotokValue } from '../potok';
import { readFleet, removeFleet } from './fleets';
import { send } from './net';
import { state } from './state';

const JITTER_MS = 400;
const RETRY_LIMITED_MS = 3_000;
const RETRY_MS = 8_000;

const attempted = new Set<string>();

type Ingest = (value: PotokValue) => void;

export function runAuto(game: Game, ingest: Ingest) {
  const me = state.me;
  if (!me || game.kind !== 'bs' || !state.complete[game.g] || game.state === null) return;

  // Once the viewer's reveal is in, the fleet is public and needs no keeping.
  const seat = seatOf(game, me.id);
  const commit = seat === null ? null : game.players[seat]?.commit;
  if (seat !== null && commit && (game.state as BsState).reveals[seat] !== null) removeFleet(commit);

  for (const write of pendingAutoWrites(game, me.id, readFleet)) {
    if (attempted.has(write.key)) continue;
    attempted.add(write.key);
    setTimeout(() => void deliver(game.g, write.key, ingest), Math.random() * JITTER_MS);
  }
}

async function deliver(g: string, key: string, ingest: Ingest) {
  const game = state.games[g];
  const me = state.me;
  // Look again: another tab may have answered in the meantime.
  const write = game && me ? pendingAutoWrites(game, me.id, readFleet).find((w) => w.key === key) : undefined;
  if (!write) return;

  const reply = await send(write.msg);
  if (reply.ok) {
    ingest(reply.value);
    return;
  }
  setTimeout(
    () => {
      attempted.delete(key);
      const now = state.games[g];
      if (now) runAuto(now, ingest);
    },
    reply.error === 'rate_limited' ? RETRY_LIMITED_MS : RETRY_MS,
  );
}
