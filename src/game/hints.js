// First-run coaching. Each hint waits for the moment it matters and leaves once the player has done the thing.
import { store, KEYS, keyName } from '../core/save.js';
import { dist2 } from '../core/util.js';
const H = [
  { id: 'move', keys: ['W A S D', 'Left stick'], text: 'to move', when: () => true, done: (g, p, s) => s.moved > 1.5 },
  { id: 'cover', keys: ['Sandbags'], text: 'stop their rounds, not yours. Get close to one', when: (g) => g.mission.num === 1 && g.stats.shots > 3, done: (g) => g.time > 13, max: 4 },
  { id: 'fire', keys: ['Mouse', 'Right stick'], text: 'to aim, hold to fire', pad: 'aims, push it all the way to fire', when: () => true, done: (g) => g.stats.shots > 6 },
  { id: 'roll', keys: ['Space', 'A'], text: 'to roll. Bullets pass straight through a roll', when: (g, p) => g.combat.bullets.some((b) => b.team === 1 && dist2(b.x, b.z, p.x, p.z) < 60), done: (g) => g.stats.rolls > 0 },
  { id: 'reload', keys: ['R', 'X'], text: 'again as the marker crosses yellow: instant reload, hotter rounds', when: (g, p) => p.reloadT >= 0 && !p.gun.w.shells, done: (g) => g.stats.perfect > 0, hold: 3 },
  { id: 'frag', keys: ['Right click', 'Right bumper'], text: 'hold to aim a frag, release to throw', touch: 'hold it, drag to where the frag should land, let go', when: (g, p) => p.frags > 0 && g.time > 14 && g.enemies.filter((e) => e.alive && dist2(e.x, e.z, p.x, p.z) < 260).length > 2, done: (g) => g.stats.frags > 0 },
  { id: 'support', keys: ['F', 'Left trigger'], text: 'hold to mark fire support, release to call it', touch: 'hold it, drag to mark fire support, let go to call it', when: (g, p) => p.charge >= 44 && g.time > 7 && g.enemies.filter((e) => e.alive && e.state === 'fight' && dist2(e.x, e.z, p.x, p.z) < 330).length > 1, done: (g) => g.stats.calls > 0 },
  { id: 'close', keys: ['Danger close'], text: 'Blasts that kill within eight metres of you pay triple', when: (g) => g.stats.frags + g.stats.calls > 1, done: (g) => g.stats.dc > 0, max: 7 },
];
export class Hints {
  constructor(g) { this.g = g; this.seen = g.save.hints ?? (g.save.hints = {}); this.cur = null; this.gap = 0.3; this.s = {}; this.left = H.filter((h) => !this.seen[h.id]); }
  update(dt) {
    const g = this.g, p = g.players[0]; if (p) this.s.moved = (this.s.moved ?? 0) + Math.hypot(p.vx, p.vz) * g.dt; if (!this.left.length || !p || p.dead || p.vehicle || g.coop || g.over || g.cine || g.mission.gauntlet || (g.mission.num ?? 1) > 1 || g.enemies.some((e) => e.isBoss && e.alive)) { this.cur = null; g.hud?.hint(null); return; } this.gap -= dt; if (!this.cur) { if (this.gap > 0) return; for (const h of this.left) { if (h.done(g, p, this.s)) { this.finish(h); return; } if (h.when(g, p)) { this.cur = h; this.t = 0; break; } } if (!this.cur) return; }
    this.t += dt; const h = this.cur, dv = g.input.device, pad = dv === 'pad', KN = (k) => keyName(g.settings.binds?.[k] ?? KEYS[k]), T = { move: 'Left thumb', fire: 'Right thumb', roll: 'Roll', reload: 'Load', frag: 'Frag', support: 'Call' }; g.hud?.hint((dv === 'touch' && ((h.id === 'support' && g.hud?.tb?.support.textContent) || T[h.id])) || (dv === 'kb' && { roll: KN('roll'), reload: KN('reload'), support: KN('support'), move: ['up', 'left', 'down', 'right'].map(KN).join(' ') }[h.id]) || (h.keys[pad ? 1 : 0] ?? h.keys[0]), (dv === 'touch' && h.touch) || (pad && h.pad ? h.pad : h.text)); if (this.t > 0.7 && h.done(g, p, this.s)) this.finish(h, true); else if (this.t > (h.max ?? 7)) { this.n = this.n ?? {}; this.n[h.id] = (this.n[h.id] ?? 0) + 1; if (this.n[h.id] >= 2) this.finish(h); this.cur = null; this.gap = 20; g.hud?.hint(null); if (h.max) this.finish(h); }
  }
  finish(h, chime) { this.seen[h.id] = 1; this.left = this.left.filter((q) => q !== h); this.cur = null; this.gap = 1.2; this.g.hud?.hint(null); if (chime) this.g.audio.ui('confirm', 0.4); store(this.g.save); }
}
