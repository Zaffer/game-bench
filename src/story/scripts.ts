// Every script in chapter one, by id.
import type { ScriptTable } from './types';
import { OPENING } from './dialogue/opening';
import { HUB } from './dialogue/hub';
import { FLAME } from './dialogue/flame';
import { OIL } from './dialogue/oil';
import { GLASS } from './dialogue/glass';
import { FINALE } from './dialogue/finale';
import { ENDGAME } from './dialogue/endgame';

export const SCRIPTS: ScriptTable = { ...OPENING, ...HUB, ...FLAME, ...OIL, ...GLASS, ...FINALE, ...ENDGAME };
