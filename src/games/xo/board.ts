// The tic-tac-toe board: nine buttons, X for the player who moved first.

import { html, nothing } from 'lit-html';
import { markOf } from '../../views/common';
import { ui } from '../../words';
import type { BoardContext } from '../board';
import type { XoState } from './rules';

const ROWS = ['A', 'B', 'C'];

export function xoMark(mark: 0 | 1) {
  return mark === 0
    ? html`<svg viewBox="0 0 40 40" class="mp-xo-mark mp-mark-0" aria-hidden="true"><path d="M10 10l20 20M30 10L10 30" /></svg>`
    : html`<svg viewBox="0 0 40 40" class="mp-xo-mark mp-mark-1" aria-hidden="true"><circle cx="20" cy="20" r="11" /></svg>`;
}

export function xoBoard({ game, canMove, onMove }: BoardContext) {
  const state = game.state as XoState | null;
  const cells = state?.cells ?? Array(9).fill(null);
  return html`<div class="mp-xo" id="xo-board" role="group" aria-label=${ui.t('gameXo')}>
    ${cells.map((seat, cell) => {
      const win = state?.line?.includes(cell);
      return html`<button
        type="button"
        class="mp-xo-cell ${state?.last === cell ? 'mp-last' : ''} ${win ? 'mp-win' : ''}"
        id="xo-${cell}"
        aria-label=${ui.t('cellAria', { name: `${ROWS[Math.floor(cell / 3)]}${(cell % 3) + 1}` })}
        ?disabled=${!canMove || seat !== null}
        @click=${() => onMove(cell)}
      >
        ${seat === null ? nothing : xoMark(markOf(game, seat))}
      </button>`;
    })}
  </div>`;
}
