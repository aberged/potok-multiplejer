// One state for the whole app and one way to change it. Every change draws the
// page again on the next frame; lit-html touches only what changed.

import type { Ship } from '../model/fleet';
import type { GameKind, Seat } from '../model/protocol';
import type { Game } from '../model/table';

export type Phase = 'loading' | 'failed' | 'outdated' | 'previewFrame' | 'denied' | 'guest' | 'ready';

export type Me = { id: number; name: string };

/** Where a new battleship fleet goes once placed. */
export type PlacementFor =
  | { mode: 'open'; g: string; first: Seat; forId: number | null; after: string | null }
  | { mode: 'join'; g: string };

export type Screen =
  | { kind: 'lobby' }
  | { kind: 'table'; g: string }
  | { kind: 'placement'; target: PlacementFor; ships: Ship[]; selected: number | null };

export type Dialog = { kind: 'new'; game: GameKind; g: string } | { kind: 'resign'; g: string };

export type State = {
  phase: Phase;
  me: Me | null;
  groupName: string;

  /** Every known game, by `g`. */
  games: Record<string, Game>;
  /** Games whose whole history is loaded. */
  complete: Record<string, true>;
  /** Games being read from the list. */
  fetching: Record<string, true>;
  /** The first loading of the lobby is still on its way. */
  loadingLobby: boolean;
  /** Older games wait beyond what is loaded. */
  hasOlder: boolean;
  /** Older games are on their way, on request. */
  loadingOlder: boolean;
  /** How many games each lobby section shows, once the viewer asked for more. */
  shown: Record<string, number>;

  screen: Screen;
  dialog: Dialog | null;
  /** Actions on their way, so a second tap does not send them again. */
  busy: Record<string, true>;
  toast: { text: string; kind: 'ok' | 'error' } | null;
  now: number;
};

export const state: State = {
  phase: 'loading',
  me: null,
  groupName: '',

  games: {},
  complete: {},
  fetching: {},
  loadingLobby: false,
  hasOlder: false,
  loadingOlder: false,
  shown: {},

  screen: { kind: 'lobby' },
  dialog: null,
  busy: {},
  toast: null,
  now: Date.now(),
};

let draw: () => void = () => {};
let scheduled = false;

export function onChange(render: () => void) {
  draw = render;
}

/** Changes the state and draws on the next frame. */
export function update(change: (current: State) => void) {
  change(state);
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    draw();
  });
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export function toast(text: string, kind: 'ok' | 'error' = 'ok') {
  update((s) => (s.toast = { text, kind }));
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => update((s) => (s.toast = null)), kind === 'error' ? 6_000 : 3_500);
}
