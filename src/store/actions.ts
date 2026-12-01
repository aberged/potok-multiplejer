// What the viewer does. Every write goes through `write`, which shows what
// went wrong and takes the answer in right away (Potok sends the same value
// live a moment later, and that copy is dropped by its id). An action that is
// on its way is `busy`, so a second tap does nothing. The screens go through
// `showTable` and `showLobby`, which keep the game on screen in the page's
// address (address.ts).

import type { BsState } from '../games/bs/rules';
import type { C4State } from '../games/c4/rules';
import type { XoState } from '../games/xo/rules';
import { commitOf, newSalt } from '../model/commit';
import { canonFleet, fits, normalize, randomFleet, shipAt, xOf, yOf } from '../model/fleet';
import { SECTION_PAGE } from '../model/lobby';
import { newGameId, type GameKind, type Msg, type Seat } from '../model/protocol';
import { seatOf } from '../model/table';
import type { PotokValue } from '../potok';
import { ui } from '../words';
import { linkTo } from './address';
import { fetchGame, ingestValue } from './data';
import { saveFleet } from './fleets';
import { send, sendError } from './net';
import { state, toast, update, type PlacementFor } from './state';

/** The id of the rematch of a game, kept until it is opened, so a retry opens the same table. */
const rematchIds = new Map<string, string>();

async function run(key: string, task: () => Promise<void>) {
  if (state.busy[key]) return;
  update((s) => (s.busy[key] = true));
  try {
    await task();
  } finally {
    update((s) => delete s.busy[key]);
  }
}

/** Sends a message; the written value, or null after telling the viewer what went wrong. */
async function write(msg: Msg): Promise<PotokValue | null> {
  const reply = await send(msg);
  if (!reply.ok) {
    toast(sendError(reply.error), 'error');
    return null;
  }
  ingestValue(reply.value, true);
  return reply.value;
}

/** The lobby, as a new entry of the browser's history. */
export function showLobby() {
  update((s) => {
    s.screen = { kind: 'lobby' };
    s.dialog = null;
  });
  linkTo(null, true);
}

/** A game, as a new entry of the browser's history. */
export function showTable(g: string) {
  update((s) => {
    s.screen = { kind: 'table', g };
    s.dialog = null;
  });
  const game = state.games[g];
  if (game) linkTo(game.openId, true);
  if (!state.complete[g]) void fetchGame(g);
}

/** A lobby section shows another page of its games. */
export function showMore(section: string) {
  update((s) => (s.shown[section] = (s.shown[section] ?? SECTION_PAGE) + SECTION_PAGE));
}

export function closeDialog() {
  update((s) => (s.dialog = null));
}

export function openNewDialog() {
  update((s) => (s.dialog = { kind: 'new', game: 'xo', g: newGameId() }));
}

export function chooseGame(game: GameKind) {
  update((s) => {
    if (s.dialog?.kind === 'new') s.dialog.game = game;
  });
}

export function confirmNew() {
  const dialog = state.dialog;
  if (dialog?.kind !== 'new') return;
  if (dialog.game === 'bs') startPlacement({ mode: 'open', g: dialog.g, first: 0, forId: null, after: null });
  else void openTable(dialog.game, dialog.g, 0, null, null, null);
}

async function openTable(game: GameKind, g: string, first: Seat, forId: number | null, after: string | null, commit: string | null) {
  const me = state.me;
  if (!me) return;
  await run('open', async () => {
    const value = await write({ t: 'open', g, game, first, p: me.id, for: forId, after, commit });
    if (!value) return;
    if (after) rematchIds.delete(after);
    update((s) => {
      s.dialog = null;
      s.screen = { kind: 'table', g };
    });
    linkTo(value.id, true);
  });
}

export function sit(g: string) {
  const game = state.games[g];
  if (!game || !state.me) return;
  if (game.kind !== 'bs') {
    void join(g, null);
    return;
  }
  // The fleet editor belongs to its table: a reload while placing comes back to the table.
  linkTo(game.openId, true);
  startPlacement({ mode: 'join', g });
}

async function join(g: string, commit: string | null) {
  const me = state.me;
  if (!me) return;
  await run(`join:${g}`, async () => {
    if (!(await write({ t: 'join', g, p: me.id, commit }))) return;
    update((s) => (s.screen = { kind: 'table', g }));
    const game = state.games[g];
    if (game) linkTo(game.openId, true);
  });
}

export function cancelTable(g: string) {
  void run(`cancel:${g}`, async () => void (await write({ t: 'cancel', g })));
}

export function move(g: string, at: number) {
  const game = state.games[g];
  const me = state.me;
  if (!game || !me || game.state === null) return;
  const seat = seatOf(game, me.id);
  if (seat === null || game.expect?.seat !== seat || game.expect.t !== 'move') return;
  const n = game.kind === 'bs' ? (game.state as BsState).shots.length : (game.state as XoState | C4State).n;
  void run(`move:${g}`, async () => void (await write({ t: 'move', g, n, at })));
}

export function askResign(g: string) {
  update((s) => (s.dialog = { kind: 'resign', g }));
}

export function resign(g: string) {
  void run(`resign:${g}`, async () => {
    if (await write({ t: 'resign', g })) closeDialog();
  });
}

export function claim(g: string) {
  void run(`claim:${g}`, async () => void (await write({ t: 'claim', g })));
}

/** A new table for the same two players, invited by `for`, where the other one moves first. */
export function rematch(g: string) {
  const game = state.games[g];
  const me = state.me;
  if (!game || !me) return;
  const seat = seatOf(game, me.id);
  const opponent = seat === null ? null : game.players[seat === 0 ? 1 : 0];
  if (seat === null || !opponent) return;

  const first: Seat = seat === game.first ? 1 : 0;
  const id = rematchIds.get(g) ?? newGameId();
  rematchIds.set(g, id);
  if (game.kind === 'bs') startPlacement({ mode: 'open', g: id, first, forId: opponent.id, after: g });
  else void openTable(game.kind, id, first, opponent.id, g, null);
}

// --- Placing a battleship fleet ---

function startPlacement(target: PlacementFor) {
  update((s) => {
    s.dialog = null;
    s.screen = { kind: 'placement', target, ships: randomFleet(), selected: null };
  });
}

export function randomizeFleet() {
  update((s) => {
    if (s.screen.kind !== 'placement') return;
    s.screen.ships = randomFleet();
    s.screen.selected = null;
  });
}

/** A tap on a cell: picks the ship there, or moves the picked ship to start there. */
export function placeAt(cell: number) {
  const screen = state.screen;
  if (screen.kind !== 'placement') return;
  const under = shipAt(screen.ships, cell);
  const underIndex = under ? screen.ships.indexOf(under) : null;

  if (screen.selected === null || underIndex === screen.selected) {
    update((s) => {
      if (s.screen.kind === 'placement') s.screen.selected = underIndex === screen.selected ? null : underIndex;
    });
    return;
  }

  const ship = screen.ships[screen.selected];
  const moved = normalize({ ...ship, x: xOf(cell), y: yOf(cell) });
  if (fits(screen.ships, moved, screen.selected)) {
    update((s) => {
      if (s.screen.kind === 'placement' && s.screen.selected !== null) s.screen.ships[s.screen.selected] = moved;
    });
  } else if (underIndex !== null) {
    update((s) => {
      if (s.screen.kind === 'placement') s.screen.selected = underIndex;
    });
  } else toast(ui.t('doesNotFit'), 'error');
}

export function rotateShip() {
  const screen = state.screen;
  if (screen.kind !== 'placement' || screen.selected === null) return;
  const ship = screen.ships[screen.selected];
  const turned = normalize({ ...ship, d: ship.d === 'h' ? 'v' : 'h' });
  if (!fits(screen.ships, turned, screen.selected)) {
    toast(ui.t('doesNotFit'), 'error');
    return;
  }
  update((s) => {
    if (s.screen.kind === 'placement' && s.screen.selected !== null) s.screen.ships[s.screen.selected] = turned;
  });
}

export function confirmPlacement() {
  const screen = state.screen;
  const me = state.me;
  if (screen.kind !== 'placement' || !me) return;
  const target = screen.target;

  const fleet = canonFleet(screen.ships);
  const salt = newSalt();
  const commit = commitOf(target.g, me.id, fleet, salt);
  // The fleet first: a commit must never go out without the fleet behind it.
  if (!saveFleet(commit, { fleet, salt })) {
    toast(ui.t('fleetNotSaved'), 'error');
    return;
  }
  if (target.mode === 'open') void openTable('bs', target.g, target.first, target.forId, target.after, commit);
  else void join(target.g, commit);
}

/** Back where the fleet editor was opened from: the table to sit at, the game a rematch follows, or the lobby. */
export function cancelPlacement() {
  const screen = state.screen;
  if (screen.kind !== 'placement') return;
  const target = screen.target;
  const from = target.mode === 'join' ? target.g : target.after;
  if (from && state.games[from]) showTable(from);
  else showLobby();
}
