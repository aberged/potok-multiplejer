// The rules of every game, by kind. Views of the boards are in ./boards.ts,
// so the pure model and its tests never load lit-html.

import type { GameKind } from '../model/protocol';
import type { Rules, RulesFor } from '../model/table';
import { bsRules } from './bs/rules';
import { c4Rules } from './c4/rules';
import { xoRules } from './xo/rules';

const RULES: Record<GameKind, Rules<never>> = { xo: xoRules, c4: c4Rules, bs: bsRules } as Record<GameKind, Rules<never>>;

export const rulesFor: RulesFor = (kind) => RULES[kind] as unknown as Rules<unknown>;
