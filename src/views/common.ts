// Pieces every screen uses: buttons, notices and the dialog, each in the
// shape Potok's page gives it, and the words for a game's players and state.

import { html, nothing, type TemplateResult } from 'lit-html';
import type { GameKind, Seat } from '../model/protocol';
import { seatOf, type Game } from '../model/table';
import { closeDialog } from '../store/actions';
import { state } from '../store/state';
import { ui } from '../words';
import { icon, type IconName } from './icons';

export type ButtonKind = 'primary' | 'secondary' | 'soft' | 'text' | 'danger';

export function button(
  label: string,
  onClick: (event: Event) => void,
  options: { kind?: ButtonKind; id?: string; disabled?: boolean; icon?: IconName; title?: string; busy?: boolean; small?: boolean } = {},
) {
  return html`<button
    type="button"
    id=${options.id ?? nothing}
    class="mp-button mp-button-${options.kind ?? 'text'} ${options.small ? 'mp-button-small' : ''}"
    title=${options.title ?? nothing}
    ?disabled=${options.disabled || options.busy}
    aria-busy=${options.busy ? 'true' : nothing}
    @click=${onClick}
  >
    ${options.busy ? html`<span class="mp-spinner" aria-hidden="true"></span>` : options.icon ? icon(options.icon, 'size-4') : nothing}<span
      >${label}</span
    >
  </button>`;
}

export function iconButton(name: IconName, label: string, onClick: (event: Event) => void, options: { id?: string; className?: string } = {}) {
  return html`<button
    type="button"
    id=${options.id ?? nothing}
    class="mp-icon-button ${options.className ?? ''}"
    title=${label}
    aria-label=${label}
    @click=${onClick}
  >
    ${icon(name, 'size-5')}
  </button>`;
}

/** A dialog as Potok draws one: a sheet from the bottom on a phone, a card in the middle on a wide screen. */
export function dialog(title: string, body: TemplateResult, actions: TemplateResult, id: string, symbol: IconName | null) {
  return html`<div class="mp-backdrop" @click=${closeDialog}>
    <div
      class="mp-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="${id}-title"
      id=${id}
      @click=${(event: Event) => event.stopPropagation()}
      @keydown=${(event: KeyboardEvent) => event.key === 'Escape' && closeDialog()}
    >
      <header class="mp-dialog-head">
        ${symbol ? html`<span class="mp-tile mp-tile-small" aria-hidden="true">${icon(symbol)}</span>` : nothing}
        <h2 id="${id}-title" class="mp-dialog-title">${title}</h2>
        <button type="button" class="mp-icon-button" id="${id}-close" aria-label=${ui.t('close')} @click=${closeDialog}>${icon('close')}</button>
      </header>
      ${body}
      <footer class="mp-dialog-actions">${actions}</footer>
    </div>
  </div>`;
}

export function notice(text: string | TemplateResult, kind: 'info' | 'warning' = 'info', id?: string) {
  return html`<div class="mp-notice mp-notice-${kind}" role="status" id=${id ?? nothing}>
    <span class="mp-notice-icon" aria-hidden="true">${icon(kind === 'warning' ? 'warning' : 'info', 'size-4')}</span><span>${text}</span>
  </div>`;
}

// --- Games in words ---

const GAME_NAMES = { xo: 'gameXo', c4: 'gameC4', bs: 'gameBs' } as const;
const GAME_ABOUT = { xo: 'aboutXo', c4: 'aboutC4', bs: 'aboutBs' } as const;

export const gameName = (kind: GameKind) => ui.t(GAME_NAMES[kind]);
export const gameAbout = (kind: GameKind) => ui.t(GAME_ABOUT[kind]);

/** A profile's name as the app knows it from the values. */
export function personName(id: number, name: string | null): string {
  if (id === state.me?.id) return ui.t('you');
  return name ?? ui.t('unknownPlayer', { n: id });
}

export function playerName(game: Game, seat: Seat): string {
  const player = game.players[seat];
  return player ? personName(player.id, player.name) : '—';
}

/** The mark of a seat: 0 for the one who moves first (X, the red disc), 1 for the other. */
export const markOf = (game: Game, seat: Seat): 0 | 1 => (seat === game.first ? 0 : 1);

/** The name of the profile a rematch invites, from the game it follows. */
export function invitedName(game: Game): string {
  const id = game.forId;
  if (id === null) return '';
  if (id === state.me?.id) return ui.t('you');
  const before = game.after ? state.games[game.after] : undefined;
  const player = before?.players.find((p) => p?.id === id);
  return personName(id, player?.name ?? null);
}

export type Tone = 'turn' | 'wait' | 'done' | 'muted';

/** What a game is at, for the viewer, in a few words. */
export function gameStatus(game: Game): { text: string; tone: Tone } {
  const t = ui.t;
  const me = state.me?.id ?? null;
  const mySeat = seatOf(game, me);

  switch (game.phase) {
    case 'cancelled':
      return { text: t('statusCancelled'), tone: 'muted' };
    case 'open':
      if (game.forId !== null && game.forId === me) return { text: t('statusInvited'), tone: 'turn' };
      if (game.forId !== null) return { text: t('statusInvitedOther', { name: invitedName(game) }), tone: 'wait' };
      return { text: t('statusWaitingPlayer'), tone: 'wait' };
    case 'playing': {
      const expect = game.expect;
      if (!expect) return { text: '', tone: 'wait' };
      if (expect.seat === mySeat) return { text: t('statusYourTurn'), tone: 'turn' };
      const name = playerName(game, expect.seat);
      return { text: t(expect.t === 'reply' ? 'statusReplyOf' : 'statusTurnOf', { name }), tone: 'wait' };
    }
    case 'over': {
      const result = game.result;
      if (!result) return { text: '', tone: 'done' };
      const reason = result.reason === 'resign' ? 'reasonResign' : result.reason === 'claim' ? 'reasonClaim' : result.reason === 'lied' ? 'reasonLied' : null;
      const why = reason ? ` · ${t(reason)}` : '';
      if (result.winner === null) return { text: (result.reason === 'draw' ? t('statusDraw') : t('statusNoWinner')) + why, tone: 'done' };
      if (result.winner === mySeat) return { text: t('statusYouWon') + why, tone: 'done' };
      return { text: t('statusWin', { name: playerName(game, result.winner) }) + why, tone: 'done' };
    }
  }
}

/** The two players' names: "ana – marko", or the one waiting. */
export function playersLine(game: Game): string {
  const second = game.players[1];
  if (!second) return playerName(game, 0);
  return `${playerName(game, 0)} – ${playerName(game, 1)}`;
}

/** A small picture of a game, for lists and the new table dialog. */
export function gameIcon(kind: GameKind): TemplateResult {
  if (kind === 'xo') {
    return html`<svg class="mp-game-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 3v18M16 3v18M3 8h18M3 16h18" class="mp-icon-grid" />
      <path d="M3.8 3.8l2.4 2.4M6.2 3.8L3.8 6.2" class="mp-icon-x" />
      <circle cx="12" cy="12" r="1.6" class="mp-icon-o" />
      <path d="M17.8 17.8l2.4 2.4M20.2 17.8l-2.4 2.4" class="mp-icon-x" />
    </svg>`;
  }
  if (kind === 'c4') {
    return html`<svg class="mp-game-icon" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2.5" y="4" width="19" height="16" rx="2.5" class="mp-icon-frame" />
      <circle cx="7" cy="16" r="2" class="mp-icon-one" />
      <circle cx="12" cy="16" r="2" class="mp-icon-two" />
      <circle cx="17" cy="16" r="2" class="mp-icon-one" />
      <circle cx="12" cy="10" r="2" class="mp-icon-one" />
      <circle cx="17" cy="10" r="2" class="mp-icon-two" />
    </svg>`;
  }
  return html`<svg class="mp-game-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 15.5h18l-2.2 4H5.2z" class="mp-icon-hull" />
    <path d="M8 15.5v-4h6l2 4M11 11.5V7.5h2.5v4" class="mp-icon-tower" />
    <path d="M2.5 21.5c1.5-.8 2.5-.8 4 0s2.5.8 4 0 2.5-.8 4 0 2.5.8 4 0 2.5-.8 3 0" class="mp-icon-wave" />
  </svg>`;
}
