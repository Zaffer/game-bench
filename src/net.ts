import type { Game } from './game';
import type { Ev } from './sim/world';
import type { Sortie, Result } from './sortie';
export class Net { on = false; constructor(public g: Game) { } cast(_m: any) { } tick(_dt: number) { } events(_e: Ev[]) { } ghostStep(_dt: number) { } hudFrame(_dt: number) { } enterBase() { } launched(_s: Sortie) { } done(_r: Result) { } lobby() { } ringRound(_r: any) { } }
export function netPanel(_g: Game) { }
