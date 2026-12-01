// The whole app: a bar with the app and the group (or the way back to the
// lobby), the screen, and the dialog and toast over it. It draws in Potok's
// own look: the page's theme, its icons, its pill buttons and cards.

import { html, nothing } from 'lit-html';
import { placementView } from '../games/bs/board';
import { showLobby } from '../store/actions';
import { boot } from '../store/data';
import { state, update } from '../store/state';
import { ui } from '../words';
import { button, gameName, iconButton, notice, playersLine } from './common';
import { dialogView } from './dialogs';
import { icon } from './icons';
import { lobbyView } from './lobby';
import { tableView } from './table';

function topBar() {
  const t = ui.t;
  const screen = state.screen;
  if (screen.kind === 'lobby') {
    return html`<header class="mp-topbar" id="topbar">
      <div class="mp-topbar-row">
        <span class="mp-tile" aria-hidden="true">${icon('puzzle', 'size-6')}</span>
        <div class="mp-topbar-title">
          <span class="mp-topbar-name" id="app-name">${t('appName')}</span>
          <span class="mp-topbar-sub">${state.groupName ? `${state.groupName} · ${t('appTagline')}` : t('appTagline')}</span>
        </div>
      </div>
    </header>`;
  }

  const game = screen.kind === 'table' ? state.games[screen.g] : undefined;
  const title = screen.kind === 'placement' ? t('placementTitle') : game ? gameName(game.kind) : t('appName');
  const sub = game ? playersLine(game) : t('appTagline');
  return html`<header class="mp-topbar" id="topbar">
    <div class="mp-topbar-row">
      ${iconButton('back', t('back'), showLobby, { id: 'back', className: 'mp-back' })}
      <div class="mp-topbar-title">
        <span class="mp-topbar-name">${title}</span>
        <span class="mp-topbar-sub">${sub}</span>
      </div>
    </div>
  </header>`;
}

function phaseView() {
  const t = ui.t;
  switch (state.phase) {
    case 'loading':
      return html`<div class="mp-loading" id="app-loading" role="status">
        <span class="mp-tile mp-pulse" aria-hidden="true">${icon('puzzle', 'size-6')}</span>
        <span class="mp-muted">${t('loading')}</span>
      </div>`;
    case 'failed':
      return html`<div class="mp-column">
        ${notice(t('failed'), 'warning', 'app-failed')}
        <div>${button(t('retry'), () => void boot(), { kind: 'secondary', icon: 'rotate', id: 'app-retry' })}</div>
      </div>`;
    case 'outdated':
      return html`<div class="mp-column">${notice(t('outdated'), 'warning', 'app-outdated')}</div>`;
    case 'previewFrame':
      return html`<div class="mp-column">${notice(t('previewFrame'), 'info', 'app-preview')}</div>`;
    case 'denied':
      return html`<div class="mp-column">
        <div class="mp-empty" id="app-denied">
          <span class="mp-tile" aria-hidden="true">${icon('users', 'size-6')}</span>
          <strong>${t('membersOnly')}</strong>
        </div>
      </div>`;
    case 'guest':
      return html`<div class="mp-column">
        <div class="mp-empty" id="app-guest">
          <span class="mp-tile" aria-hidden="true">${icon('person', 'size-6')}</span>
          <strong>${t('guestTitle')}</strong>
          <span class="mp-muted">${t('guestText')}</span>
          ${button(t('login'), () => void window.potok.openLogin().catch(() => {}), { kind: 'primary', icon: 'login', id: 'login' })}
        </div>
      </div>`;
    default:
      return null;
  }
}

function toast() {
  const current = state.toast;
  if (!current) return nothing;
  return html`<div class="mp-toast mp-toast-${current.kind}" role="status" id="mp-toast" @click=${() => update((s) => (s.toast = null))}>
    <span class="mp-toast-icon" aria-hidden="true">${icon(current.kind === 'error' ? 'warning' : 'check', 'size-4')}</span><span>${current.text}</span>
  </div>`;
}

function screenView() {
  const screen = state.screen;
  if (screen.kind === 'table') return tableView(screen.g);
  if (screen.kind === 'placement') return placementView(screen);
  return lobbyView();
}

export function appView() {
  const phase = phaseView();
  if (phase) return html`<div class="mp-root"><main class="mp-main">${phase}</main></div>`;

  return html`<div class="mp-root">
    ${topBar()}
    <main class="mp-main">
      <div class="mp-column mp-narrow">${screenView()}</div>
    </main>
    ${dialogView()} ${toast()}
  </div>`;
}
