// Battleship's boards. A player sees the opponent's board, where they shoot,
// and their own fleet with the opponent's shots; a spectator sees both boards
// with the shots only. Ships of the other side show once the fleet is
// revealed at the end. The fleet editor draws the same grid.

import { html, nothing } from 'lit-html';
import { FLEET_LENGTHS, parseFleet, shipCells, SIZE, xOf, yOf, type Ship } from '../../model/fleet';
import type { Seat } from '../../model/protocol';
import { confirmPlacement, cancelPlacement, placeAt, randomizeFleet, rotateShip } from '../../store/actions';
import { readFleet } from '../../store/fleets';
import { state, type Screen } from '../../store/state';
import { button, notice, playerName } from '../../views/common';
import { icon } from '../../views/icons';
import { ui } from '../../words';
import type { BoardContext } from '../board';
import type { BsState, RevealStatus, Side } from './rules';

const LETTERS = 'ABCDEFGHIJ'.split('');
const cellName = (cell: number) => `${LETTERS[xOf(cell)]}${yOf(cell) + 1}`;

const hitMark = html`<svg viewBox="0 0 20 20" class="mp-bs-hitmark" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>`;

type GridOptions = {
  id: string;
  side: Side | null;
  ships: Ship[] | null;
  canShoot: boolean;
  onCell: (cell: number) => void;
  last: number | null;
  /** The fleet editor: every cell takes a tap, and one ship may be picked. */
  editing?: { selected: Ship | null };
};

function grid(options: GridOptions) {
  const { side, ships, editing } = options;
  const shipCell = new Map<number, Ship>();
  ships?.forEach((ship) => shipCells(ship).forEach((cell) => shipCell.set(cell, ship)));
  const sunkCells = new Set<number>(side?.sunk.flatMap((ship) => shipCells(ship)) ?? []);
  const selected = new Set(editing?.selected ? shipCells(editing.selected) : []);

  return html`<div class="mp-bs-grid ${editing ? 'mp-bs-editing' : ''}" id=${options.id} role="group">
    <span class="mp-bs-label" aria-hidden="true"></span>
    ${LETTERS.map((letter) => html`<span class="mp-bs-label" aria-hidden="true">${letter}</span>`)}
    ${Array.from({ length: SIZE }, (_, y) => [
      html`<span class="mp-bs-label" aria-hidden="true">${y + 1}</span>`,
      ...Array.from({ length: SIZE }, (_, x) => {
        const cell = y * SIZE + x;
        const shot = side?.shots[cell] ?? null;
        const water = side?.water[cell] && !shot;
        const sunk = sunkCells.has(cell);
        const hit = shot && (shot.r === 'hit' || shot.r === 'sunk');
        const classes = [
          'mp-bs-cell',
          shipCell.has(cell) ? 'mp-bs-ship' : '',
          selected.has(cell) ? 'mp-bs-selected' : '',
          sunk ? 'mp-bs-sunk' : hit ? 'mp-bs-hit' : '',
          shot?.r === 'miss' ? 'mp-bs-miss' : '',
          shot && shot.r === null ? 'mp-bs-pending' : '',
          water ? 'mp-bs-water' : '',
          options.last === cell ? 'mp-last' : '',
        ].join(' ');
        const enabled = editing ? true : options.canShoot && !shot && !water;
        return html`<button
          type="button"
          class=${classes}
          aria-label=${ui.t('cellAria', { name: cellName(cell) })}
          ?disabled=${!enabled}
          @click=${() => options.onCell(cell)}
        >
          ${hit || sunk ? hitMark : shot?.r === 'miss' || water ? html`<span class="mp-bs-dot"></span>` : shot ? html`<span class="mp-bs-dot mp-pulse"></span>` : nothing}
        </button>`;
      }),
    ])}
  </div>`;
}

function board(title: string, id: string, side: Side, options: Omit<GridOptions, 'id' | 'side'>) {
  return html`<section class="mp-bs-board">
    <div class="mp-bs-board-head">
      <h3 class="mp-bs-board-title">${title}</h3>
      <span class="mp-count" title=${ui.t('sunkOf', { a: side.sunk.length, b: FLEET_LENGTHS.length })}
        >${side.sunk.length}/${FLEET_LENGTHS.length}</span
      >
    </div>
    ${grid({ id, side, ...options })}
  </section>`;
}

const REVEAL_WORDS: Record<RevealStatus, 'revealOk' | 'revealHash' | 'revealFleet' | 'revealLied'> = {
  ok: 'revealOk',
  hash: 'revealHash',
  fleet: 'revealFleet',
  lied: 'revealLied',
};

/** The fleet of the viewer's seat kept on this device. */
export function localFleet(state: BsState, seat: Seat | null): Ship[] | null {
  if (seat === null) return null;
  const stored = readFleet(state.commits[seat]);
  return stored ? parseFleet(stored.fleet) : null;
}

export function bsBoards({ game, seat, canMove, onMove }: BoardContext) {
  const t = ui.t;
  const bs = game.state as BsState | null;
  if (!bs) return nothing;
  const last = bs.shots.at(-1) ?? null;
  const lastOn = (target: Seat) => (last && last.by !== target ? last.cell : null);

  const boards =
    seat === null
      ? ([0, 1] as Seat[]).map((s) =>
          board(t('boardOf', { name: playerName(game, s) }), `bs-board-${s}`, bs.sides[s], {
            ships: bs.fleets[s],
            canShoot: false,
            onCell: () => {},
            last: lastOn(s),
          }),
        )
      : [
          board(t('boardOpponent'), 'bs-board-opponent', bs.sides[seat === 0 ? 1 : 0], {
            ships: bs.fleets[seat === 0 ? 1 : 0],
            canShoot: canMove,
            onCell: onMove,
            last: lastOn(seat === 0 ? 1 : 0),
          }),
          board(t('boardMine'), 'bs-board-mine', bs.sides[seat], {
            ships: localFleet(bs, seat) ?? bs.fleets[seat],
            canShoot: false,
            onCell: () => {},
            last: lastOn(seat),
          }),
        ];

  const missing = seat !== null && game.phase === 'playing' && !localFleet(bs, seat);

  return html`
    ${missing ? notice(t('fleetElsewhere'), 'warning', 'bs-fleet-elsewhere') : nothing}
    <div class="mp-bs-boards">${boards}</div>
    <div class="mp-bs-legend" aria-hidden="true">
      <span><span class="mp-bs-cell mp-bs-hit">${hitMark}</span>${t('legendHit')}</span>
      <span><span class="mp-bs-cell mp-bs-sunk">${hitMark}</span>${t('legendSunk')}</span>
      <span><span class="mp-bs-cell mp-bs-miss"><span class="mp-bs-dot"></span></span>${t('legendMiss')}</span>
      <span><span class="mp-bs-cell mp-bs-water"><span class="mp-bs-dot"></span></span>${t('legendWater')}</span>
    </div>
    ${game.phase === 'over'
      ? html`<ul class="mp-bs-reveals" id="bs-reveals">
          ${([0, 1] as Seat[]).map((s) => {
            const status = bs.reveals[s];
            const ok = status === 'ok';
            return html`<li class=${status === null ? 'mp-muted' : ok ? '' : 'mp-warn-text'}>
              ${icon(status === null ? 'clock' : ok ? 'shield' : 'warning', 'size-4')}
              <span>${t('fleetOf', { name: playerName(game, s) })} · ${t(status === null ? 'revealMissing' : REVEAL_WORDS[status])}</span>
            </li>`;
          })}
        </ul>`
      : nothing}
  `;
}

export function placementView(screen: Extract<Screen, { kind: 'placement' }>) {
  const t = ui.t;
  const selected = screen.selected === null ? null : screen.ships[screen.selected];
  const busy = screen.target.mode === 'open' ? !!state.busy.open : !!state.busy[`join:${screen.target.g}`];
  return html`<section class="mp-card" id="placement">
    <div class="mp-card-head">
      <span class="mp-tile mp-tile-small" aria-hidden="true">${icon('puzzle')}</span>
      <h2 class="mp-card-title">${t('placementTitle')}</h2>
    </div>
    <p class="mp-hint">${t('placementHint')}</p>
    <div class="mp-bs-place">
      ${grid({ id: 'placement-grid', side: null, ships: screen.ships, canShoot: false, onCell: placeAt, last: null, editing: { selected } })}
    </div>
    <div class="mp-actions mp-actions-start">
      ${button(t('random'), randomizeFleet, { kind: 'secondary', icon: 'random', id: 'placement-random' })}
      ${button(t('rotate'), rotateShip, { kind: 'secondary', icon: 'rotate', id: 'placement-rotate', disabled: selected === null })}
      <span class="mp-hint" id="placement-selected"
        >${selected === null
          ? t('noShipSelected')
          : selected.len === 1
            ? t('selectedShipOne')
            : t('selectedShip', { n: selected.len })}</span
      >
    </div>
    ${notice(html`${t('placementDevice')}`, 'info', 'placement-device')}
    <div class="mp-actions">
      ${button(t('cancel'), cancelPlacement, { kind: 'text', id: 'placement-cancel' })}
      ${button(screen.target.mode === 'open' ? t('openTable') : t('sitDown'), confirmPlacement, {
        kind: 'primary',
        icon: 'check',
        id: 'placement-confirm',
        busy,
      })}
    </div>
  </section>`;
}
