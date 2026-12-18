// Agent / automation helper: state dump, stepping, high-level commands, and an autoplay bot.
import { Ent, K, PS, AS, BTN, type Input } from './sim/ent';
export class Bot {
  active = false;
  constructor(public g: any) {}
  drive(_i: Input, _e: Ent) {}
  state() { const g = this.g, w = g.world; const p = g.locals[0]?.ent; return { mode: g.state, storyComplete: !!w.story.complete, stage: w.story.stage, zone: w.zone.id, day: w.day, tide: +w.tide.toFixed(2), player: p ? { x: +p.x.toFixed(1), y: +p.y.toFixed(1), hp: p.hp, maxHp: p.maxHp, level: p.pl.char.level } : null, objective: w.story.objective() }; }
  describe() { return JSON.stringify(this.state()); }
  command(_c: string, ..._a: any[]) { return 'todo'; }
  step(_s: number, _o: any) { return this.state(); }
  menu(_a: string, ..._args: any[]) { return 'todo'; }
}

