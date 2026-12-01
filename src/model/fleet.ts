// Battleship's fleet: on a 10×10 board one ship of 4, two of 3, three of 2
// and four of 1, straight, never touching, not even at a corner. Cells are
// numbered y * 10 + x. A ship is written `xyDL` (column, row, h or v,
// length), and a fleet as its ships sorted and joined by commas, so the same
// fleet always gives the same text, and so the same commit.

export const SIZE = 10;
export const FLEET_LENGTHS = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1];
export const FLEET_CELLS = FLEET_LENGTHS.reduce((sum, len) => sum + len, 0);

export type Direction = 'h' | 'v';
export type Ship = { x: number; y: number; d: Direction; len: number };

export const cellOf = (x: number, y: number) => y * SIZE + x;
export const xOf = (cell: number) => cell % SIZE;
export const yOf = (cell: number) => Math.floor(cell / SIZE);

/** A ship of one cell has no direction; it is always written `h`. */
export function normalize(ship: Ship): Ship {
  return ship.len === 1 && ship.d !== 'h' ? { ...ship, d: 'h' } : ship;
}

export function inBounds(ship: Ship): boolean {
  const endX = ship.d === 'h' ? ship.x + ship.len - 1 : ship.x;
  const endY = ship.d === 'v' ? ship.y + ship.len - 1 : ship.y;
  return ship.x >= 0 && ship.y >= 0 && endX < SIZE && endY < SIZE && ship.len >= 1 && ship.len <= 4;
}

/** The cells of a ship that lies on the board. */
export function shipCells(ship: Ship): number[] {
  return Array.from({ length: ship.len }, (_, i) =>
    ship.d === 'h' ? cellOf(ship.x + i, ship.y) : cellOf(ship.x, ship.y + i),
  );
}

/** The cells around some cells, corners included, without the cells themselves. */
export function ring(cells: number[]): number[] {
  const own = new Set(cells);
  const around = new Set<number>();
  for (const cell of cells) {
    for (const [dx, dy] of NEIGHBORS) {
      const x = xOf(cell) + dx;
      const y = yOf(cell) + dy;
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
      const next = cellOf(x, y);
      if (!own.has(next)) around.add(next);
    }
  }
  return [...around].sort((a, b) => a - b);
}

export const NEIGHBORS: [number, number][] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

export function shipCode(ship: Ship): string {
  const s = normalize(ship);
  return `${s.x}${s.y}${s.d}${s.len}`;
}

export function parseShip(code: string): Ship | null {
  const match = /^([0-9])([0-9])([hv])([1-4])$/.exec(code);
  if (!match) return null;
  const ship = normalize({ x: Number(match[1]), y: Number(match[2]), d: match[3] as Direction, len: Number(match[4]) });
  return inBounds(ship) ? ship : null;
}

const order = (a: Ship, b: Ship) => b.len - a.len || a.y - b.y || a.x - b.x || a.d.localeCompare(b.d);

/** The fleet as one text: ships normalized and sorted, joined by commas. */
export function canonFleet(ships: Ship[]): string {
  return ships.map(normalize).sort(order).map(shipCode).join(',');
}

/** The ships of a fleet's text, or null if a ship does not parse. Says nothing about the rules. */
export function parseFleet(text: string): Ship[] | null {
  const ships = text.split(',').map(parseShip);
  return ships.every((ship): ship is Ship => ship !== null) ? ships : null;
}

/** Why a fleet breaks the rules, or null if it keeps them. */
export function fleetProblem(ships: Ship[]): 'composition' | 'bounds' | 'overlap' | 'touching' | null {
  const lengths = ships.map((ship) => ship.len).sort((a, b) => b - a);
  if (lengths.length !== FLEET_LENGTHS.length || lengths.some((len, i) => len !== FLEET_LENGTHS[i])) return 'composition';
  if (!ships.every(inBounds)) return 'bounds';

  const owner = new Map<number, number>();
  for (const [index, ship] of ships.entries()) {
    for (const cell of shipCells(ship)) {
      if (owner.has(cell)) return 'overlap';
      owner.set(cell, index);
    }
  }
  for (const [index, ship] of ships.entries()) {
    for (const cell of ring(shipCells(ship))) {
      const near = owner.get(cell);
      if (near !== undefined && near !== index) return 'touching';
    }
  }
  return null;
}

/** The ship on a cell, or null. */
export function shipAt(ships: Ship[], cell: number): Ship | null {
  return ships.find((ship) => shipCells(ship).includes(cell)) ?? null;
}

/** A fleet that keeps the rules, placed at random. */
export function randomFleet(random: () => number = Math.random): Ship[] {
  for (;;) {
    const ships: Ship[] = [];
    const blocked = new Set<number>();
    let placed = true;

    for (const len of FLEET_LENGTHS) {
      let ship: Ship | null = null;
      for (let attempt = 0; attempt < 500 && !ship; attempt++) {
        const d: Direction = random() < 0.5 ? 'h' : 'v';
        const x = Math.floor(random() * (d === 'h' ? SIZE - len + 1 : SIZE));
        const y = Math.floor(random() * (d === 'v' ? SIZE - len + 1 : SIZE));
        const candidate = normalize({ x, y, d, len });
        if (shipCells(candidate).every((cell) => !blocked.has(cell))) ship = candidate;
      }
      if (!ship) {
        placed = false;
        break;
      }
      ships.push(ship);
      const cells = shipCells(ship);
      [...cells, ...ring(cells)].forEach((cell) => blocked.add(cell));
    }

    if (placed) return ships;
  }
}

/** Where a ship may go: on the board and clear of the other ships and their water. */
export function fits(ships: Ship[], ship: Ship, ignore: number | null): boolean {
  if (!inBounds(ship)) return false;
  const blocked = new Set<number>();
  ships.forEach((other, index) => {
    if (index === ignore) return;
    const cells = shipCells(other);
    [...cells, ...ring(cells)].forEach((cell) => blocked.add(cell));
  });
  return shipCells(ship).every((cell) => !blocked.has(cell));
}
