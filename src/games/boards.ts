// The board view of every game, by kind.

import type { nothing, TemplateResult } from 'lit-html';
import type { GameKind } from '../model/protocol';
import type { BoardContext } from './board';
import { bsBoards } from './bs/board';
import { c4Board } from './c4/board';
import { xoBoard } from './xo/board';

export const BOARDS: Record<GameKind, (context: BoardContext) => TemplateResult | typeof nothing> = {
  xo: xoBoard,
  c4: c4Board,
  bs: bsBoards,
};
