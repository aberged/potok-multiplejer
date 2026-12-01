// The connect four board: seven columns, each a button that drops a disc.
// Row 0 of the state is the bottom, so the rows are drawn top down.

import { html } from 'lit-html';
import { markOf } from '../../views/common';
import { ui } from '../../words';
import type { BoardContext } from '../board';
import { C4_COLS, C4_ROWS, type C4State } from './rules';

export function c4Board({ game, canMove, onMove }: BoardContext) {
  const state = game.state as C4State | null;
  const rows = Array.from({ length: C4_ROWS }, (_, i) => C4_ROWS - 1 - i);
  return html`<div class="mp-c4" id="c4-board" role="group" aria-label=${ui.t('gameC4')}>
    ${Array.from({ length: C4_COLS }, (_, col) => {
      const full = (state?.heights[col] ?? 0) >= C4_ROWS;
      return html`<button
        type="button"
        class="mp-c4-col"
        id="c4-col-${col}"
        aria-label=${ui.t('columnAria', { n: col + 1 })}
        ?disabled=${!canMove || full}
        @click=${() => onMove(col)}
      >
        ${rows.map((row) => {
          const cell = row * C4_COLS + col;
          const seat = state?.cells[cell] ?? null;
          const classes = [
            'mp-c4-disc',
            seat === null ? 'mp-c4-empty' : `mp-mark-${markOf(game, seat)}`,
            state?.last === cell ? 'mp-last' : '',
            state?.line?.includes(cell) ? 'mp-win' : '',
          ].join(' ');
          return html`<span class="mp-c4-slot"><span class=${classes}></span></span>`;
        })}
      </button>`;
    })}
  </div>`;
}
