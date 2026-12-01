// The dialogs: a new table (which game), and the question before resigning.

import { html, nothing } from 'lit-html';
import { GAME_KINDS } from '../model/protocol';
import { chooseGame, closeDialog, confirmNew, resign } from '../store/actions';
import { state } from '../store/state';
import { ui } from '../words';
import { button, dialog, gameAbout, gameIcon, gameName } from './common';

export function dialogView() {
  const t = ui.t;
  const current = state.dialog;
  if (!current) return nothing;

  if (current.kind === 'new') {
    const body = html`<div class="mp-dialog-body">
      <div class="mp-choices" role="radiogroup" aria-label=${t('newTable')}>
        ${GAME_KINDS.map(
          (kind) => html`<button
            type="button"
            role="radio"
            aria-checked=${current.game === kind ? 'true' : 'false'}
            class="mp-choice ${current.game === kind ? 'mp-choice-on' : ''}"
            id="choose-${kind}"
            @click=${() => chooseGame(kind)}
          >
            <span class="mp-tile mp-tile-small mp-game-tile" aria-hidden="true">${gameIcon(kind)}</span>
            <span class="mp-grow">
              <span class="mp-game-name">${gameName(kind)}</span>
              <span class="mp-hint mp-block">${gameAbout(kind)}</span>
            </span>
          </button>`,
        )}
      </div>
    </div>`;
    const actions = html`${button(t('cancel'), closeDialog, { kind: 'text', id: 'new-cancel' })}
    ${button(current.game === 'bs' ? t('placementTitle') : t('openTable'), confirmNew, {
      kind: 'primary',
      icon: current.game === 'bs' ? 'right' : 'check',
      id: 'new-confirm',
      busy: !!state.busy.open,
    })}`;
    return dialog(t('newTable'), body, actions, 'new-dialog', 'plus');
  }

  const g = current.g;
  const body = html`<div class="mp-dialog-body"><p>${t('resignText')}</p></div>`;
  const actions = html`${button(t('cancel'), closeDialog, { kind: 'text', id: 'resign-cancel' })}
  ${button(t('resign'), () => resign(g), { kind: 'danger', icon: 'flag', id: 'resign-confirm', busy: !!state.busy[`resign:${g}`] })}`;
  return dialog(t('resignTitle'), body, actions, 'resign-dialog', 'flag');
}
