// One game: who plays, what it is at, the board, and what the viewer may do.

import { html, nothing } from 'lit-html';
import { BOARDS } from '../games/boards';
import { xoMark } from '../games/xo/board';
import type { Seat } from '../model/protocol';
import { canClaim, seatOf, type Game } from '../model/table';
import { askResign, cancelTable, claim, move, rematch, showLobby, showTable, sit } from '../store/actions';
import { state } from '../store/state';
import { ui } from '../words';
import { button, gameIcon, gameName, gameStatus, invitedName, markOf, notice, playerName } from './common';
import { icon } from './icons';

function mark(game: Game, seat: Seat) {
  const m = markOf(game, seat);
  if (game.kind === 'xo') return html`<span class="mp-player-mark">${xoMark(m)}</span>`;
  if (game.kind === 'c4') return html`<span class="mp-player-mark"><span class="mp-c4-disc mp-mark-${m}"></span></span>`;
  return html`<span class="mp-player-mark mp-player-mark-${m}">${icon('flag', 'size-4')}</span>`;
}

function player(game: Game, seat: Seat) {
  const present = game.players[seat] !== null;
  const turn = game.phase === 'playing' && game.expect?.seat === seat;
  const won = game.phase === 'over' && game.result?.winner === seat;
  return html`<div class="mp-player ${turn ? 'mp-player-turn' : ''} ${present ? '' : 'mp-player-empty'}" id="player-${seat}">
    ${present ? mark(game, seat) : html`<span class="mp-player-mark">${icon('person', 'size-4')}</span>`}
    <span class="mp-player-name">${present ? playerName(game, seat) : ui.t('statusWaitingPlayer')}</span>
    ${won ? html`<span class="mp-accent" aria-hidden="true">${icon('trophy', 'size-4')}</span>` : nothing}
  </div>`;
}

/** The rematch of this game, if one of its players opened it. */
function rematchOf(game: Game): Game | undefined {
  return Object.values(state.games).find(
    (other) => other.after === game.g && other.phase !== 'cancelled' && seatOf(game, other.players[0].id) !== null,
  );
}

function actions(game: Game) {
  const t = ui.t;
  const me = state.me?.id ?? null;
  const seat = seatOf(game, me);
  const g = game.g;
  const items = [];

  if (game.phase === 'open') {
    if (seat === 0) items.push(button(t('cancelTable'), () => cancelTable(g), { kind: 'secondary', icon: 'close', id: 'cancel-table', busy: !!state.busy[`cancel:${g}`] }));
    else if (game.forId === null || game.forId === me)
      items.push(button(t('sitDown'), () => sit(g), { kind: 'primary', icon: 'play', id: 'sit-down', busy: !!state.busy[`join:${g}`] }));
  }
  if (game.phase === 'playing' && seat !== null) {
    if (canClaim(game, me, state.now))
      items.push(button(t('claim'), () => claim(g), { kind: 'primary', icon: 'trophy', id: 'claim', busy: !!state.busy[`claim:${g}`] }));
    items.push(button(t('resign'), () => askResign(g), { kind: 'secondary', icon: 'flag', id: 'resign' }));
  }
  if (game.phase === 'over' && seat !== null) {
    const next = rematchOf(game);
    items.push(
      next
        ? button(t('rematchOpen'), () => showTable(next.g), { kind: 'secondary', icon: 'right', id: 'rematch-open' })
        : button(t('rematch'), () => rematch(g), { kind: 'primary', icon: 'rematch', id: 'rematch', busy: !!state.busy.open }),
    );
  }
  return items.length ? html`<div class="mp-actions mp-actions-start" id="table-actions">${items}</div>` : nothing;
}

function hints(game: Game) {
  const t = ui.t;
  const me = state.me?.id ?? null;
  const seat = seatOf(game, me);
  const list = [];
  if (game.phase === 'open' && seat === 0) list.push(notice(t('openWaitingHint'), 'info', 'hint-open'));
  if (game.phase === 'open' && game.forId !== null && game.forId !== me && seat === null) {
    list.push(notice(t('invitedHint', { name: invitedName(game) }), 'info', 'hint-invited'));
  }
  if (game.phase === 'playing' && canClaim(game, me, state.now)) list.push(notice(t('claimHint'), 'info', 'hint-claim'));
  if (seat === null && game.phase === 'playing') list.push(html`<p class="mp-hint mp-center" id="hint-spectating">${icon('eye', 'size-4')} ${t('spectating')}</p>`);
  return list;
}

export function tableView(g: string) {
  const t = ui.t;
  const game = state.games[g];
  if (!game || !state.complete[g]) {
    const loading = state.fetching[g] || (!game && state.loadingLobby);
    return html`<section class="mp-card" id="table-missing">
      ${loading
        ? html`<p class="mp-muted mp-pulse mp-center" role="status">${t('loadingGame')}</p>`
        : notice(t('gameMissing'), 'warning')}
      <div>${button(t('back'), showLobby, { kind: 'secondary', icon: 'back', id: 'missing-back' })}</div>
    </section>`;
  }

  const me = state.me?.id ?? null;
  const seat = seatOf(game, me);
  const canMove = game.phase === 'playing' && seat !== null && game.expect?.seat === seat && game.expect.t === 'move' && !state.busy[`move:${g}`];
  const status = gameStatus(game);

  return html`
    <section class="mp-card mp-table-card" id="table">
      <div class="mp-card-head">
        <span class="mp-tile mp-tile-small mp-game-tile" aria-hidden="true">${gameIcon(game.kind)}</span>
        <h2 class="mp-card-title">${gameName(game.kind)}</h2>
        ${game.moves > 0 ? html`<span class="mp-hint">${t.plural('moves', game.moves)}</span>` : nothing}
      </div>
      <div class="mp-players">${player(game, 0)}${player(game, 1)}</div>
      <p class="mp-status mp-status-${status.tone}" id="table-status" role="status">${status.text}</p>
      ${game.phase === 'playing' && game.moves === 0 ? html`<p class="mp-hint mp-center">${t('firstMove', { name: playerName(game, game.first) })}</p>` : nothing}
      ${game.kind === 'bs' && game.state === null
        ? nothing
        : html`<div class="mp-board-wrap">${BOARDS[game.kind]({ game, seat, canMove, onMove: (at) => move(g, at) })}</div>`}
      ${hints(game)} ${actions(game)}
    </section>
  `;
}
