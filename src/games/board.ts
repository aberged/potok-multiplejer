// What a board view gets from the table view.

import type { Seat } from '../model/protocol';
import type { Game } from '../model/table';

export type BoardContext = {
  game: Game;
  /** The viewer's seat, or null for a spectator. */
  seat: Seat | null;
  /** The viewer may move now. */
  canMove: boolean;
  onMove: (at: number) => void;
};
