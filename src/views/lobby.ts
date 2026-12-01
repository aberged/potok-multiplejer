// The lobby: a way to open a table, then the viewer's games and everyone
// else's, by section. Only games whose whole history is loaded are listed.
// A section shows 20 games and more on request; older games than the first
// loading read come with "Load older games" at the bottom.

import { html, nothing } from 'lit-html';
import { lobbySections, SECTION_PAGE, shownCount } from '../model/lobby';
import type { Game } from '../model/table';
import { openNewDialog, showMore, showTable, sit } from '../store/actions';
import { loadOlder } from '../store/data';
import { state } from '../store/state';
import { ui } from '../words';
import { button, gameIcon, gameName, gameStatus, playersLine } from './common';
import { icon } from './icons';

function row(game: Game, open: boolean) {
  const status = gameStatus(game);
  const invited = game.phase === 'open' && game.forId !== null && game.forId === state.me?.id;
  return html`<li>
    <div class="mp-game-row" id="game-${game.g}" role="button" tabindex="0"
      @click=${() => showTable(game.g)}
      @keydown=${(event: KeyboardEvent) => (event.key === 'Enter' || event.key === ' ') && showTable(game.g)}
    >
      <span class="mp-tile mp-tile-small mp-game-tile" aria-hidden="true">${gameIcon(game.kind)}</span>
      <span class="mp-grow">
        <span class="mp-game-name">${gameName(game.kind)}</span>
        <span class="mp-game-players">${playersLine(game)}${invited ? ` · ${ui.t('statusInvited')}` : ''}</span>
      </span>
      ${open
        ? button(ui.t('sit'), (event) => {
            event.stopPropagation();
            sit(game.g);
          }, { kind: 'primary', small: true, id: `sit-${game.g}`, busy: !!state.busy[`join:${game.g}`] })
        : html`<span class="mp-chip mp-chip-${status.tone}">${status.text}</span>`}
      <span class="mp-muted mp-row-arrow" aria-hidden="true">${icon('right', 'size-4')}</span>
    </div>
  </li>`;
}

/** The first games of a section, as many as the viewer asked for, and the button for more. */
function list(id: string, games: Game[], open: boolean) {
  const count = shownCount(games.length, state.shown[id]);
  const rest = games.length - count;
  return html`<ul class="mp-game-list">${games.slice(0, count).map((game) => row(game, open))}</ul>
    ${rest > 0
      ? html`<div class="mp-center">
          ${button(ui.t('showMore', { n: Math.min(rest, SECTION_PAGE) }), () => showMore(id), { kind: 'text', icon: 'down', id: `${id}-more`, small: true })}
        </div>`
      : nothing}`;
}

function section(id: string, title: string, games: Game[], open = false) {
  if (games.length === 0) return nothing;
  return html`<section class="mp-section" id=${id}>
    <div class="mp-section-head">
      <h2 class="mp-section-title">${title}</h2>
      <span class="mp-count">${games.length}</span>
    </div>
    ${list(id, games, open)}
  </section>`;
}

export function lobbyView() {
  const t = ui.t;
  const games = Object.values(state.games).filter((game) => state.complete[game.g]);
  const sections = lobbySections(games, state.me?.id ?? null, state.now);
  const empty = Object.values(sections).every((list) => list.length === 0);

  return html`
    <section class="mp-card mp-hero" id="lobby-hero">
      <div class="mp-card-head">
        <span class="mp-tile" aria-hidden="true">${icon('users', 'size-6')}</span>
        <div class="mp-grow">
          <h2 class="mp-card-title">${t('heroTitle')}</h2>
          <p class="mp-hint">${t('heroText')}</p>
        </div>
      </div>
      <div class="mp-actions mp-actions-start">
        ${button(t('newTable'), openNewDialog, { kind: 'primary', icon: 'plus', id: 'new-table' })}
      </div>
    </section>
    ${section('section-my-turn', t('sectionMyTurn'), sections.myTurn)}
    ${section('section-open', t('sectionOpen'), sections.open, true)}
    ${section('section-waiting', t('sectionWaiting'), sections.waiting)}
    ${section('section-live', t('sectionLive'), sections.live)}
    ${sections.finished.length
      ? html`<details class="mp-section mp-finished" id="section-finished">
          <summary class="mp-section-head">
            <h2 class="mp-section-title">${t('sectionFinished')}</h2>
            <span class="mp-count">${sections.finished.length}</span>
            <span class="mp-muted mp-summary-arrow" aria-hidden="true">${icon('down', 'size-4')}</span>
          </summary>
          ${list('section-finished', sections.finished, false)}
        </details>`
      : nothing}
    ${empty && !state.loadingLobby
      ? html`<div class="mp-empty" id="lobby-empty">
          <span class="mp-tile" aria-hidden="true">${icon('puzzle', 'size-6')}</span>
          <strong>${t('emptyLobby')}</strong>
          <span class="mp-muted">${t('emptyLobbyHint')}</span>
        </div>`
      : nothing}
    ${state.loadingLobby ? html`<p class="mp-hint mp-center mp-pulse" id="lobby-loading">${t('loadingMore')}</p>` : nothing}
    ${state.hasOlder && !state.loadingLobby
      ? html`<div class="mp-center mp-older">
          ${button(t('loadOlder'), () => void loadOlder(), { kind: 'secondary', icon: 'clock', id: 'load-older', busy: state.loadingOlder })}
        </div>`
      : nothing}
  `;
}
