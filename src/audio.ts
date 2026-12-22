import type { Ev } from "./sim/types";
/** Filled in later: the interface the app talks to. */
export class Audio { constructor() {} vol(_m: number, _mu: number, _s: number) {} ui(_n: string) {} voice(_w: string, _t: string) {} frame(_dt: number, _evs: Ev[]) {} mute() {} }
