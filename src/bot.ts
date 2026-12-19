// Autoplay bot + agent API. The brain only touches the sim, so it also runs headless (tools/test/bot.ts).
import { Ent, K, PS, AS, BTN, type Input } from './sim/ent';
import type { World } from './sim/world';
import { findPath, ENEMIES } from './sim/enemies';
import { chooseKnack } from './sim/player';
import { itemPower, WEAPONS, SKILL, MEALS, type Item } from './sim/items';
import * as A from './sim/actions';
import { angDiff, clamp } from './sim/util';
import { POI } from './sim/map';

const KNACK_PREF = ['hide', 'brine', 'hearty', 'wind', 'riptide', 'sealegs', 'deadeye', 'breaker', 'draught', 'backbiter', 'slip', 'close', 'hands', 'reach', 'momentum', 'storm', 'salt', 'hitter', 'unbowed', 'counter', 'lifeline', 'scav', 'greed', 'tidereader', 'oilwater', 'lampwise', 'tinker', 'kennel', 'shantyman', 'ghost'];

export interface Goal { x: number; y: number; zone: string; use?: boolean; text?: string; r?: number; hit?: boolean }

export class Brain {
  path: number[] | null = null; pathI = 0; pathT = 0; pathGoalX = 0; pathGoalY = 0;
  stuckT = 0; lastX = 0; lastY = 0; jitter = 0; jitterDir = 1;
  useHold = 0; errand = 0; restWanted = false; log: string[] = []; t = 0;
  dodgeCd = 0; heavyHold = 0; tickN = 0; wantAll = true; ending = 1; skillT = 0; atkT = 0;
  skill = 1; rs = 12345; willDodge = true; hadThreat = false; lull = 0; hadTarget = false;
  rnd() { this.rs = (Math.imul(this.rs, 1664525) + 1013904223) | 0; return ((this.rs >>> 8) & 0xffff) / 65536; }
  companion: Ent | null = null; duelTgt: Ent | null = null; manualGoal: Goal | null = null; mode: 'story' | 'goto' | 'fight' | 'idle' = 'story'; arrived = false; visited: Record<string, number> = {};
  constructor(public w: World, public e: Ent) {}

  // ------------------------------------------------------------ housekeeping (what a player does in menus)
  manage() {
    const w = this.w, e = this.e, pl = e.pl!, c = pl.char;
    while (c.offer) { let best = 0, bs = 99; c.offer.forEach((id, i) => { const s = KNACK_PREF.indexOf(id); if (s >= 0 && s < bs) { bs = s; best = i; } }); chooseKnack(w, e, best); }
    // equip upgrades
    for (const it of c.bag.slice()) {
      const cur: Item | null = it.slot === 'charm' ? (c.gear.charm1 && c.gear.charm2 ? (itemPower(c.gear.charm1) < itemPower(c.gear.charm2) ? c.gear.charm1 : c.gear.charm2) : null) : (c.gear as any)[it.slot];
      if (it.slot === 'weapon' && it.wc === 'gun') continue; // the bot fights in melee
      const need = it.slot === 'charm' && (!c.gear.charm1 || !c.gear.charm2);
      if (need || !cur || itemPower(it) > itemPower(cur) + 1) A.equip(w, e, it.id, it.slot === 'charm' && cur === c.gear.charm2 ? 1 : 0);
    }
    // skills into slots
    const pref = ['whirl', 'flaskfire', 'coil', 'charge', 'conch', 'net', 'shanty', 'flare', 'ward', 'ballista', 'barnacle', 'grapple', 'ink'];
    const have = pref.filter((s) => c.skills.includes(s)).slice(0, 3); have.forEach((s, i) => { if (c.slots[i] !== s) A.setSkillSlot(w, e, i, s); });
  }

  private target(): Ent | null {
    const w = this.w, e = this.e; let best: Ent | null = null, bs = 1e9;
    for (const t of w.near(e.x, e.y, 11)) {
      if (!t.alive || t.k !== K.Enemy || !w.hostile(e, t) || !t.ai) continue;
      if (t.def === 'undertow' && t.data?.immune) continue;
      if (t.def === 'undertow') return t; // the maw is open: nothing else matters
      if (t.def === 'tendril' && w.bossId) continue; // step off them, don't waste the window on them
      if (t.def === 'ut_arm' && t.ai.st !== AS.Recover && w.ents.some((o) => o.def === 'ut_arm' && o.alive && o.ai!.st === AS.Recover)) continue;
      const d = Math.hypot(t.x - e.x, t.y - e.y);
      if (this.companion && d > 3.5 && Math.hypot(t.x - this.companion.x, t.y - this.companion.y) > 9) continue; // a hired hand does not leave its skipper to chase
      const awake = t.ai.st !== AS.Idle && t.ai.st !== AS.Wander && t.ai.st !== AS.Hidden && t.ai.st !== AS.Return;
      if (t.ai.st === AS.Hidden && !(t.def === 'oldglim' && t.data?.woke)) { if (d > 2.2 || t.def === 'eel') continue; }
      if (!awake && d > 6.5 && !t.ai.boss) continue;
      if (t.flying && t.z > 1.6 && d > 2) { if (bs > 500) { bs = 500 + d; best = t; } continue; }
      if (w.depthAt(t.x, t.y) > 0.55) continue;
      const s = d - (awake ? 3 : 0) - (t.def === 'w_lamp' ? 3 : 0) - (t.def === 'spitter' && d < 5 ? 1 : 0) - (t.stagT > 0 ? 2 : 0);
      if (s < bs) { bs = s; best = t; }
    }
    return best && bs < 400 ? best : null;
  }

  private nav(i: Input, gx: number, gy: number, speed = 1) {
    const w = this.w, e = this.e; this.pathT--;
    let tx = gx, ty = gy;
    if (!w.los(e.x, e.y, gx, gy, false) || Math.hypot(gx - e.x, gy - e.y) > 14) {
      if (!this.path || this.pathT <= 0 || Math.hypot(this.pathGoalX - gx, this.pathGoalY - gy) > 2) {
        // long trips: path to an intermediate point
        const d = Math.hypot(gx - e.x, gy - e.y); const k = d > 40 ? 40 / d : 1; let px = e.x + (gx - e.x) * k, py = e.y + (gy - e.y) * k;
        this.path = findPath(w, e.x, e.y, px, py, 6000); if (!this.path && k < 1) { for (const off of [12, -12, 24, -24]) { const ox = -(gy - e.y) / d * off, oy = (gx - e.x) / d * off; this.path = findPath(w, e.x, e.y, px + ox, py + oy, 6000); if (this.path) break; } }
        this.pathI = 0; this.pathT = 45; this.pathGoalX = gx; this.pathGoalY = gy;
      }
      if (this.path && this.path.length) {
        while (this.pathI < this.path.length - 2 && Math.hypot(this.path[this.pathI] - e.x, this.path[this.pathI + 1] - e.y) < 0.8) this.pathI += 2;
        while (this.pathI < this.path.length - 2 && w.los(e.x, e.y, this.path[this.pathI + 2], this.path[this.pathI + 3], false)) this.pathI += 2;
        tx = this.path[Math.min(this.pathI, this.path.length - 2)]; ty = this.path[Math.min(this.pathI + 1, this.path.length - 1)];
      }
    } else this.path = null;
    let dx = tx - e.x, dy = ty - e.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    // unstick
    if ((this.tickN % 30) === 0) { if (Math.hypot(e.x - this.lastX, e.y - this.lastY) < 0.25) this.stuckT++; else this.stuckT = 0; this.lastX = e.x; this.lastY = e.y; if (this.stuckT >= 2) { this.jitter = 40; this.jitterDir = -this.jitterDir; this.pathT = 0; if (this.stuckT >= 4) { i.pressed |= BTN.DODGE; } } }
    if (this.jitter > 0) { this.jitter--; const t = dx; dx = dx * 0.3 - dy * this.jitterDir; dy = dy * 0.3 + t * this.jitterDir; if ((this.jitter % 13) === 0) i.pressed |= BTN.ATK; }
    i.mx = dx * speed; i.my = dy * speed;
  }

  /** Decide the input for this tick. */
  think(i: Input) {
    const w = this.w, e = this.e, pl = e.pl!, c = pl.char; this.tickN++; this.t += 1 / 60;
    i.mx = i.my = 0; i.held = 0; i.pressed = 0; i.aiming = false;
    if (this.dodgeCd > 0) this.dodgeCd--; if (this.skillT > 0) this.skillT--; if (this.atkT > 0) this.atkT--;
    if ((this.tickN % 45) === 1) this.manage();
    if (pl.ps === PS.Down || pl.ps === PS.Washed) return;
    if (pl.ps === PS.Fish) { i.pressed = BTN.DODGE; return; }
    const hpF = e.hp / e.maxHp;
    if (hpF < 0.45 && pl.flask > 0 && pl.ps === PS.Free) i.pressed |= BTN.FLASK;
    if (pl.char.pet && pl.petCd <= 0 && pl.combatT < 1.5 && this.skill > 0.15 && (w.tick % 20) === 0) i.pressed |= BTN.PET;
    // hazards: telegraphed ground attacks, fire, acid
    for (const a of w.ents) { if (a.k !== K.Area || !a.alive) continue; const d = Math.hypot(a.x - e.x, a.y - e.y); if (d > a.r + 0.6) continue; if ((a.def === 'tele' && a.ttl < 0.7) || a.def === 'acid' || (a.def === 'fire' && a.team !== e.team)) { const dx = d > 0.05 ? (e.x - a.x) / d : 1, dy = d > 0.05 ? (e.y - a.y) / d : 0; i.mx = dx; i.my = dy; if (a.def === 'tele' && this.dodgeCd <= 0 && pl.stam > 25) { i.pressed |= BTN.DODGE; this.dodgeCd = 30; } return; } }
    // matron's pool charge → get to dry ground
    const boss = w.get(w.bossId);
    // Bloom tendrils root you and bite: anyone would step off them
    for (const o of w.near(e.x, e.y, 1.5)) if (o.alive && o.def === 'tendril') { const dx = e.x - o.x, dy = e.y - o.y, l = Math.hypot(dx, dy) || 1; i.mx = dx / l; i.my = dy / l; if (this.dodgeCd <= 0 && pl.stam > 60 && this.skill > 0.3) { i.pressed |= BTN.DODGE; this.dodgeCd = 50; } return i; }
    // the Captain's charge: step out of the lane (anyone can read a red line on the deck)
    if (boss && boss.alive && boss.def === 'captain' && boss.data?.dash) { const bd = boss.data; const rx = e.x - boss.x, ry = e.y - boss.y; const along = rx * bd.dx + ry * bd.dy; const side = rx * -bd.dy + ry * bd.dx; if (along > -1 && along < 12 && Math.abs(side) < 1.9 && (this.skill > 0.05 || bd.dash === 1 && bd.dashT < 0.6)) { const sg = side >= 0 ? 1 : -1; i.mx = -bd.dy * sg; i.my = bd.dx * sg; if (bd.dash === 2 && this.dodgeCd <= 0 && pl.stam > 20 && this.skill > 0.3) { i.pressed |= BTN.DODGE; this.dodgeCd = 26; } return i; } }
    if (boss && boss.alive && boss.def === 'matron' && boss.data?.cast > 0 && w.depthAt(e.x, e.y) > 0.02) { const dx = e.x - POI.sinkhole[0], dy = e.y - POI.sinkhole[1]; const l = Math.hypot(dx, dy) || 1; i.mx = dx / l; i.my = dy / l; if (this.dodgeCd <= 0 && pl.stam > 25) { i.pressed |= BTN.DODGE; this.dodgeCd = 26; } return; }
    if (this.companion && this.companion.pl!.ps === PS.Down && !w.flags.duel) { const c2 = this.companion; if (pl.prompt && /^Haul up/.test(pl.prompt) && pl.promptId) { i.held |= BTN.USE; if (pl.ps !== PS.Channel) i.pressed |= BTN.USE; } else if (Math.hypot(c2.x - e.x, c2.y - e.y) > 0.8) this.nav(i, c2.x, c2.y); return; } // the skipper is down: nothing else matters
    if (this.duelTgt && this.duelTgt.alive && this.duelTgt.pl && this.duelTgt.pl.ps !== PS.Down && w.flags.duel) { this.duel(i, this.duelTgt); return; }
    const tgt = this.mode === 'idle' ? null : this.target();
    if (tgt && !(this.mode === 'goto' && !this.fightOnWay(tgt))) { this.hadTarget = true; this.fight(i, tgt); return; }
    if (this.hadTarget) { this.hadTarget = false; this.lull = Math.round((1 - this.skill) * 80); }
    if (this.lull > 0) { this.lull--; return; }
    // carrying crates / opening things we pass
    if (this.companion && pl.prompt && /^Haul up/.test(pl.prompt) && pl.promptId) { i.held |= BTN.USE; if (pl.ps !== PS.Channel) i.pressed |= BTN.USE; return; }
    if (!this.companion && pl.prompt && /Shoulder|Open|Light the beacon|Search the diving/.test(pl.prompt) && pl.promptId) { i.held |= BTN.USE; if (pl.ps !== PS.Channel) i.pressed |= BTN.USE; return; }
    // drowning risk
    if (pl.swim) { const z = w.zone; let bx = e.x - 1, by = e.y; let bd = 1e9; for (const k of Object.keys(w.story.beacons)) { const m = z.markers[k]; if (!m) continue; const d = Math.hypot(m.x - e.x, m.y - e.y); if (d < bd) { bd = d; bx = m.x; by = m.y; } } const l = Math.hypot(bx - e.x, by - e.y) || 1; i.mx = (bx - e.x) / l; i.my = (by - e.y) / l; return; }
    const g = this.mode === 'goto' || this.mode === 'fight' ? this.manualGoal : this.goal();
    if (!g) return;
    if (g.zone !== w.zone.id) { const ex = this.exitToward(g.zone); if (ex) this.approach(i, ex.x, ex.y, true, ex.r ?? 1.2); return; }
    if (g.hit) { const d = Math.hypot(g.x - e.x, g.y - e.y); if (d > 1.9) this.nav(i, g.x, g.y); else { i.aiming = true; i.ax = (g.x - e.x) / (d || 1); i.ay = (g.y - e.y) / (d || 1); i.ad = d; if (this.atkT <= 0 && (pl.ps === PS.Free || (pl.ps === PS.Attack && pl.phase === 2))) { i.pressed |= BTN.ATK; this.atkT = 6; } } return; }
    this.approach(i, g.x, g.y, !!g.use, g.r ?? 1.4);
  }
  private fightOnWay(t: Ent) { return Math.hypot(t.x - this.e.x, t.y - this.e.y) < 4 && t.ai!.st !== AS.Idle && t.ai!.st !== AS.Wander; }
  private approach(i: Input, x: number, y: number, use: boolean, r: number) {
    const e = this.e, pl = e.pl!; const d = Math.hypot(x - e.x, y - e.y);
    if (d > r) { this.nav(i, x, y); this.arrived = false; if (pl.prompt && use && d < r + 1.2 && pl.promptId) { /* close enough to interact */ } else return; }
    this.arrived = true;
    const pt = pl.promptId > 0 ? this.w.get(pl.promptId) : null; if (use && pt && Math.hypot(pt.x - x, pt.y - y) > 2.6) { if (d > 0.4) this.nav(i, x, y, 0.7); return; }
    if (use) { if (pl.prompt) { i.held |= BTN.USE; if (pl.ps !== PS.Channel && (this.tickN % 20) === 0) i.pressed |= BTN.USE; } else if (d > 0.5) this.nav(i, x, y, 0.6); }
  }
  private exitToward(zone: string): Goal | null {
    const z = this.w.zone; const route: Record<string, Record<string, string>> = { overworld: { lighthouse: 'cave', cave: 'cave', stern: 'stern', trench: 'trench', deeps: 'trench' }, cave: { lighthouse: 'lighthouse', overworld: 'overworld' }, lighthouse: { overworld: 'overworld', cave: 'cave' }, stern: { overworld: 'overworld' }, trench: { overworld: 'overworld' } };
    const next = route[z.id]?.[zone] ?? 'overworld';
    let want = next; if (z.id === 'overworld' && zone === 'lighthouse' && this.w.flags.candle_key) want = 'lighthouse';
    const ex = z.exits.find((x) => x.to === want) ?? z.exits.find((x) => x.to === next); if (!ex) return null;
    return { x: ex.x, y: ex.y, zone: z.id, use: true, r: ex.r * 0.6 };
  }

  /** A crew bout in the Ring: the hired hand spars with its skipper (close in, strike on a cadence, sometimes roll out of a swing). */
  private duel(i: Input, t: Ent) {
    const e = this.e, pl = e.pl!, wd = WEAPONS[pl.char.gear.weapon.wc!]; const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy) || 0.01, ux = dx / d, uy = dy / d;
    i.aiming = true; i.ax = ux; i.ay = uy; i.ad = d; const reach = Math.min(6, wd.light[0].range * pl.stats.range) + t.r - 0.3; const tp = t.pl!;
    const swinging = tp.ps === PS.Attack && tp.phase <= 1 && d < 3.4;
    if (swinging && !this.hadThreat) this.willDodge = this.rnd() < 0.2 + 0.5 * this.skill; this.hadThreat = swinging;
    if (swinging && this.willDodge && this.dodgeCd <= 0 && pl.stam > 22 && pl.ps !== PS.Dodge) { i.mx = -uy; i.my = ux; i.pressed |= BTN.DODGE; this.dodgeCd = 36; return; }
    if (d > reach) { i.mx = ux; i.my = uy; return; }
    if (this.atkT <= 0 && (pl.ps === PS.Free || (pl.ps === PS.Attack && pl.phase === 2)) && pl.stam > 8) { i.pressed |= BTN.ATK; this.atkT = 14 + Math.round((1 - this.skill) * 18); }
  }
  private fight(i: Input, t: Ent) {
    const w = this.w, e = this.e, pl = e.pl!, c = pl.char; const wd = WEAPONS[c.gear.weapon.wc!];
    const dx = t.x - e.x, dy = t.y - e.y; const d = Math.hypot(dx, dy) || 0.01; const ux = dx / d, uy = dy / d; const ai = t.ai!;
    i.aiming = true; i.ax = ux; i.ay = uy; i.ad = d;
    const reach = wd.light[0].range * pl.stats.range + t.r - 0.35;
    const def = ENEMIES[t.def]; const atk = def.atks[ai.atk % def.atks.length];
    // incoming blows: roll through at the last moment
    let threat = false;
    for (const o of w.near(e.x, e.y, 6)) { if (!o.alive || o.k !== K.Enemy || !o.ai || !w.hostile(e, o)) continue; const od = ENEMIES[o.def]; const oa = od.atks[o.ai.atk % od.atks.length]; const dd = Math.hypot(o.x - e.x, o.y - e.y) - o.r; if (o.ai.st === AS.Windup && o.ai.stT > oa.wind - 0.2 && dd < oa.range + (oa.lunge || 0) + 0.8) threat = true; if (o.def === 'urchin' && o.ai.st === AS.Strike && dd < 3) threat = true; if (o.def === 'ut_arm' && o.ai.st === AS.Windup && o.ai.stT > 0.7) { const al = (e.x - o.x) * o.ai.dirX + (e.y - o.y) * o.ai.dirY, pp = Math.abs((e.x - o.x) * -o.ai.dirY + (e.y - o.y) * o.ai.dirX); if (al > -0.5 && al < 4.2 && pp < 1.4) threat = true; } }
    for (const o of w.ents) if (o.k === K.Proj && o.team !== e.team && !o.data?.lob && Math.hypot(o.x - e.x, o.y - e.y) < 2.2) threat = true;
    if (threat && !this.hadThreat) this.willDodge = this.rnd() < 0.3 + 0.7 * this.skill; this.hadThreat = threat;
    if (threat && this.willDodge && this.dodgeCd <= 0 && pl.stam > 22 && pl.ps !== PS.Dodge) { i.mx = -uy; i.my = ux; i.pressed |= BTN.DODGE; this.dodgeCd = 28; return; }
    if (e.hp / e.maxHp < 0.25 && pl.flask === 0 && !ai.boss) { i.mx = -ux; i.my = -uy; return; } // back off and regen
    // flying things out of reach: wait under them, guard up
    if (t.flying && t.z > 1.6) { if (d > 3) { i.mx = ux * 0.6; i.my = uy * 0.6; } return; }
    // skills
    if (this.skillT <= 0 && pl.ps === PS.Free) for (let s = 0; s < 3; s++) { const id = c.slots[s]; if (!id || pl.cds[s] > 0) continue; let n = 0; for (const o of w.near(e.x, e.y, 5)) if (o.alive && o.k === K.Enemy && w.hostile(e, o)) n++;
      const ok = id === 'whirl' ? d < 2.4 : id === 'flaskfire' ? d < 7 && d > 2 && (n >= 2 || ai.boss || ai.elite) && w.depthAt(t.x, t.y) < 0.05 : id === 'coil' ? d < 7 : id === 'charge' ? d > 2.5 && d < 6 : id === 'conch' ? d < 4 && n >= 2 : id === 'net' ? d < 4.5 && n >= 2 : id === 'shanty' ? n >= 2 || ai.boss : id === 'barnacle' ? ai.boss || n >= 3 : id === 'ballista' ? ai.boss || n >= 3 : id === 'ward' ? n >= 3 : false;
      if (ok) { i.pressed |= BTN.S1 << s; this.skillT = 30; return; } }
    const armoredFront = this.skill > 0.35 && !!def.armorFront && ai.st !== AS.Stagger && t.stagT <= 0 && Math.abs(angDiff(t.face, Math.atan2(-uy, -ux))) < 1.2;
    const closed = (t.def === 'spitter' && ai.flag === 1) || (t.def === 'hullback' && ai.t2 > 0);
    if (pl.ps === PS.Charge) { i.held |= BTN.HEAVY; this.heavyHold--; if (d > reach + 0.6) { i.mx = ux * 0.9; i.my = uy * 0.9; } if (this.heavyHold <= 0 || pl.charge >= 1) i.held &= ~BTN.HEAVY; return; }
    if (d > reach) {
      // circle to the back of armoured things, otherwise close in
      if (armoredFront && d < 4) { const bx = t.x - Math.cos(t.face) * 1.6, by = t.y - Math.sin(t.face) * 1.6; this.nav(i, bx, by); } else this.nav(i, t.x, t.y);
      return;
    }
    if (pl.ps === PS.Free || (pl.ps === PS.Attack && pl.phase === 2)) {
      if ((armoredFront || closed || t.stagT > 0.5) && pl.stam > 30 && pl.ps === PS.Free) { i.pressed |= BTN.HEAVY; i.held |= BTN.HEAVY; this.heavyHold = t.stagT > 0.5 ? 30 : 12; return; }
      if (pl.stam > 10 && this.atkT <= 0) { i.pressed |= BTN.ATK; this.atkT = 5 + Math.round((1 - this.skill) * 16); }
      else if (pl.stam <= 10) { i.mx = -ux * 0.7; i.my = -uy * 0.7; }
    }
    void atk; void clamp;
  }

  // ------------------------------------------------------------ story script
  goal(): Goal | null {
    const w = this.w, e = this.e, pl = e.pl!, c = pl.char, f = w.flags, st = w.story; const ow = w.getZone('overworld').markers;
    const G = (x: number, y: number, use = false, zone = 'overworld', r?: number): Goal => ({ x, y, zone, use, r });
    const E = (m: { x: number; y: number }): Goal => ({ x: m.x + 0.8, y: m.y + 0.8, zone: 'overworld', use: false, r: 0.7 });
    const at = (m: { x: number; y: number }) => Math.hypot(e.x - m.x, e.y - m.y) < 2.6;
    const seen = (k: string) => this.visited[k]; const mark = (k: string) => { this.visited[k] = 1; };
    // the Deeps: walk to whatever still moves on this fathom; when it is quiet take the chest, go down two fathoms, then climb out
    if (w.zone.id === 'deeps') {
      let best: Ent | null = null, bd = 1e9; for (const o of w.ents) if (o.k === K.Enemy && o.alive && o.team !== 0) { const d = Math.hypot(o.x - e.x, o.y - e.y); if (d < bd) { bd = d; best = o; } }
      if (best) return G(best.x, best.y, false, 'deeps', 2.2);
      const chest = w.ents.find((o) => o.k === K.Obj && o.data?.use === 'chest'); if (chest) return G(chest.x, chest.y + 0.9, true, 'deeps', 1.2);
      const want = (f.deepsFloor ?? 1) < 3 ? 'descend' : 'surface'; const ex = w.ents.filter((o) => o.k === K.Obj && o.data?.use === want).sort((a, b2) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b2.x - e.x, b2.y - e.y))[0];
      if (ex) return G(ex.x, ex.y + 0.8, true, 'deeps', 1.3);
    }
    // tide safety on the flats: when the flood is coming and we are far out, go rest
    if (w.zone.id === 'overworld' && !w.timeFrozen && (w.phase() > 0.47 && w.phase() < 0.9) && e.x > 62 && st.stage !== 'strand' && st.stage !== 'surge' && !f.surge) {
      let best: Goal | null = null, bd = 1e9; for (const k of Object.keys(st.beacons)) { if (!st.beacons[k]) continue; const m = w.zone.markers[k]; if (!m) continue; const d = Math.hypot(m.x - e.x, m.y - e.y); if (d < bd) { bd = d; best = G(k === 'beacon0' ? ow.bed.x : m.x - 2.9, k === 'beacon0' ? ow.bed.y - 0.4 : m.y - 0.1, true, 'overworld', 1.3); } }
      if (best) return best;
    }
    switch (st.stage) {
      case 'wake': return G(ow.cook.x - 0.6, ow.cook.y + 0.8, true);
      case 'strand': if (!st.beacons.beacon1) return G(ow.beacon1.x - 0.4, ow.beacon1.y - 0.4, true, 'overworld', 1.6); return G(ow.gate.x + 1, ow.gate.y);
      case 'surge': { const d = Math.hypot(e.x - 61, e.y - 128.5); return d > 5 ? G(61, 128.5) : null; }
      case 'town': case 'leads': case 'ebb': case 'end': {
        // errands in town when we are there with something to do
        const inTown = w.zone.id === 'overworld' && e.x < 62;
        if (inTown || st.stage === 'town') {
          if (!c.skills.includes('flaskfire') || c.haul.length || (f.surge1 && !c.seen.rack)) { if (at(ow.tally)) { const n = w.ents.find((o) => o.k === K.Npc && o.def === 'tally'); if (n) { if (!c.skills.includes('flaskfire')) w.story.talk(n, e); if (f.surge1 && !c.seen.rack) A.pickRack(w, e, 'cutlass'); A.openCrates(w, e); } } else return E(ow.tally); }
          if (f.surge1 && !c.skills.includes('ballista')) { if (at(ow.brannock)) { const n = w.ents.find((o) => o.k === K.Npc && o.def === 'brannock'); if (n) w.story.talk(n, e); A.upgrade(w, e, c.gear.weapon); } else return E(ow.brannock); }
          if (f.surge1 && !c.pet) { if (at(ow.pip)) A.pickPet(w, e, 'otter'); else return E(ow.pip); }
          if (c.pet && !c.skills.includes('net')) { if (at(ow.pip)) { const n = w.ents.find((o) => o.k === K.Npc && o.def === 'pip'); if (n) w.story.talk(n, e); } else return E(ow.pip); }
          if (inTown && !seen('up' + c.gear.weapon.id + c.gear.weapon.ups) && A.canAfford(c, { brass: 30 * (c.gear.weapon.ups + 1) ** 2 + 20, mats: {} })) { if (at(ow.brannock)) { if (!A.upgrade(w, e, c.gear.weapon)) mark('up' + c.gear.weapon.id + c.gear.weapon.ups); } else return E(ow.brannock); }
        }
        if (st.stage === 'town') return G(31.4, 118, true, 'overworld', 1.3);
        if (st.stage === 'end') { if (f.surge) return Math.hypot(e.x - 62, e.y - 128.5) > 4 ? G(62, 128.5) : null; return null; }
        if (st.stage === 'ebb') { if (!f.has_lamp) { const n = w.ents.find((o) => o.k === K.Npc && o.def === 'ansel'); if (n && Math.hypot(n.x - e.x, n.y - e.y) < 2.4) { if (!f.reeve_called) w.story.talk(n, e); return null; } return G(ow.gate.x + 1.2, ow.gate.y + 0.2, false, 'overworld', 0.8); } if (w.zone.id === 'trench') { const b = w.get(w.bossId); return b && b.alive ? G(30, 21, false, 'trench', 2.5) : null; } return G(236, 132, true, 'trench'); }
        // leads
        if (st.leads() >= 3 && !f.long_ebb) { if (w.zone.id !== 'overworld') return G(ow.bed.x, ow.bed.y - 0.4, true); return G(ow.bed.x, ow.bed.y - 0.4, true, 'overworld', 1.3); }
        const bk = (k: string): Goal | null => (!st.beacons[k] && w.zone.id === 'overworld' ? G(ow[k].x - 0.4, ow[k].y - 0.4, true, 'overworld', 1.6) : null);
        if (!f.lead_stern) { const g2 = bk('beacon2'); if (g2) return g2; if (w.zone.id === 'stern') { if (f.dead_captain) return G(55.5, 8.2, true, 'stern', 1.3); return G(51, 12, false, 'stern', 2); } if (w.zone.id === 'overworld') return G(POI.stern[0] + 0.4, POI.stern[1] + 1.4, true, 'stern'); return G(0, 0, false, 'overworld'); }
        if (w.zone.id === 'stern') return G(0, 0, false, 'overworld');
        if (!f.lead_tangle) { if (w.zone.id !== 'overworld') return G(0, 0, false, 'overworld'); const g3 = bk('beacon3'); if (g3) return g3; if (!f.note_diver) return G(POI.sinkhole[0] - 12.5 + 1, POI.sinkhole[1] - 9.5 + 1, true, 'overworld', 1.5); for (const o of w.ents) if (o.k === K.Obj && o.def === 'bloomheart' && o.alive) return { x: o.x, y: o.y, zone: 'overworld', hit: true }; return G(POI.sinkhole[0] - 2, POI.sinkhole[1] - 1, false, 'overworld', 2); }
        if (!f.lead_candle) { if (w.zone.id === 'overworld') { const g5 = bk('beacon5'); if (g5) return g5; } if (w.zone.id === 'lighthouse') return G(8.6, 6.3, true, 'lighthouse', 1.3); if (w.zone.id === 'cave') return f.dead_oldglim ? G(31.5, 5, true, 'lighthouse') : G(24, 21.5, false, 'cave', 1.2); return G(0, 0, false, 'lighthouse'); }
        if (w.zone.id !== 'overworld') return G(0, 0, false, 'overworld');
        return G(ow.bed.x, ow.bed.y - 0.4, true, 'overworld', 1.3);
      }
      case 'choice': { if (w.zone.id !== 'trench') return G(236, 132, true, 'trench'); const o = w.ents.find((x) => x.k === K.Obj && x.data?.use === ['', 'end_smash', 'end_carry', 'end_sink'][this.ending]); return o ? G(o.x, o.y + 1, true, 'trench', 1.5) : null; }
    }
    return null;
  }
}

// ---------------------------------------------------------------------------------------------- in-browser wrapper
export class Bot {
  active = false; brain: Brain | null = null;
  script: { t: number; fn: (i: Input, e: Ent) => void; done: (v: any) => void; until?: () => boolean } | null = null;
  constructor(public g: any) {}
  private ensure(e: Ent) { if (!this.brain || this.brain.e !== e || this.brain.w !== this.g.world) this.brain = new Brain(this.g.world, e); return this.brain; }
  drive(i: Input, e: Ent) {
    const b = this.ensure(e);
    // an agent at the wheel does not wait for dialogue to type out: the lines are in state().lastScene
    { const w = this.g.world; if (w.cine > 0 && (this.agentMode || this.script)) { this.cineT += 1 / 60; if (this.cineT > 1.0 && w.cineId && !w.cineId.startsWith('beat')) w.story.sceneDone(w.cineId); } else this.cineT = 0; }
    if (this.script) { const s = this.script; s.t -= 1 / 60; s.fn(i, e); if (s.t <= 0 || (s.until && s.until())) { this.script = null; if (!this.autoplay) { this.active = false; this.g.agentPause = this.agentMode; } s.done(this.state()); } return; }
    if (this.autoplay) { b.mode = 'story'; b.think(i); }
  }
  /** Called every frame while the world is held (a menu, the epilogue, the card table) and an agent's command is waiting. Nothing the agent cannot see may hold its promise: what can be dismissed is dismissed, and the command still ends on time. */
  blockedTick(dt: number) {
    const s = this.script; if (!s) return; const g = this.g, ui = g.ui; this.blockT += dt;
    if (this.blockT > 0.45 && !this.keepUi) {
      this.blockT = 0;
      if (ui.epiOpen && ui.epiEl) { const b = ui.epiEl.querySelector('.btn') as HTMLElement | null; if (ui.introEnd) ui.introEnd(); else if (b) b.click(); }
      else if (g.cardsOpen && typeof window !== 'undefined' && (window as any).__cardsClose) (window as any).__cardsClose();
      else if (ui.menu) { if (ui.menu.name === 'knack') { const l = g.locals.find((x: any) => x.slot === ui.menu.slot) ?? g.locals[0]; if (l) this.ensure(l.ent).manage(); } ui.close(true); }
    }
    s.t -= dt; if (s.t <= 0 || (s.until && s.until())) { this.script = null; if (!this.autoplay) { this.active = false; g.agentPause = this.agentMode; } s.done(this.state()); }
  }
  blockT = 0; keepUi = false;
  /** what is written on the card table right now (for agents playing Tidelines through menu('cardkey', ...)) */
  cardText() { if (typeof document === 'undefined') return { open: false }; const el = document.querySelector('.tl-root') as HTMLElement | null; return { open: !!el, text: el ? el.innerText.replace(/\n+/g, ' | ').slice(0, 1400) : '', focus: el ? ((el.querySelector('.tl-foc') as HTMLElement | null)?.innerText ?? '').replace(/\n+/g, ' ').slice(0, 120) : '' }; }
  autoplay = false; agentMode = false; cineT = 0; lastScene: { id: string; lines: { who: string; text: string }[] } | null = null;
  private run(seconds: number, fn: (i: Input, e: Ent) => void, until?: () => boolean): Promise<any> {
    return new Promise((res) => { if (this.g.state !== 'play') { res({ error: 'not playing — call wrecklight.start() first' }); return; } this.script = { t: seconds, fn, done: res, until }; this.active = true; this.g.agentPause = false; });
  }
  step(seconds: number, o: any = {}) {
    const first = { v: true };
    this.keepUi = true; setTimeout(() => { this.keepUi = false; }, Math.min(30, Math.max(0.05, seconds)) * 1000 + 400);
    return this.run(Math.min(30, Math.max(0.05, seconds)), (i, e) => {
      i.mx = i.my = 0; i.held = 0; i.pressed = 0; i.aiming = false;
      if (o.move) { const sx = o.move[0], sy = o.move[1]; const wx = sx / 2 + sy, wy = sy - sx / 2; const l = Math.hypot(wx, wy) || 1; const m = Math.min(1, Math.hypot(sx, sy)); i.mx = (wx / l) * m; i.my = (wy / l) * m; }
      if (o.moveWorld) { const l = Math.hypot(o.moveWorld[0], o.moveWorld[1]) || 1; i.mx = o.moveWorld[0] / l; i.my = o.moveWorld[1] / l; }
      if (o.aimAt) { const dx = o.aimAt[0] - e.x, dy = o.aimAt[1] - e.y; const l = Math.hypot(dx, dy) || 1; i.aiming = true; i.ax = dx / l; i.ay = dy / l; i.ad = l; }
      const b = (k: string, bit: number, hold = false) => { if (o[k]) { if (hold || o[k] === 'hold') i.held |= bit; if (first.v || (k === 'attack' && e.pl!.ps === PS.Free) || (k === 'attack' && e.pl!.ps === PS.Attack && e.pl!.phase === 2)) i.pressed |= bit; } };
      b('attack', BTN.ATK); b('heavy', BTN.HEAVY, true); b('dodge', BTN.DODGE); b('block', BTN.BLOCK, true); b('use', BTN.USE, true); b('flask', BTN.FLASK); b('pet', BTN.PET);
      if (o.skill && first.v) i.pressed |= BTN.S1 << (o.skill - 1);
      first.v = false;
    });
  }
  command(cmd: string, ...a: any[]): any {
    const g = this.g, w: World = g.world; const l = g.locals[0]; if (!l) return Promise.resolve({ error: 'not playing — call wrecklight.start() first' });
    const b = this.ensure(l.ent); const e = l.ent;
    switch (cmd) {
      case 'goto': { const [x, y, secs] = a; b.manualGoal = { x, y, zone: w.zone.id, r: 1.0 }; return this.run(secs ?? 20, (i) => { b.mode = 'goto'; b.think(i); }, () => Math.hypot(e.x - x, e.y - y) < 1.3).then((st: any) => { const left = Math.hypot(e.x - x, e.y - y); return { ...st, arrived: left < 1.6, distanceLeft: +left.toFixed(1), ...(left >= 1.6 ? { why: w.zone.id === 'overworld' && w.tide > 0.45 ? 'the tide is in and deep water lies on the way: wait for the ebb (command("rest") at a bed or lit beacon skips the flood), then go again' : 'ran out of time or the way is blocked: call goto again, or pick a nearer point' } : {}) }; }); }
      case 'objective': { const secs = a[0] ?? 20; const stage0 = w.story.stage, zone0 = w.zone.id; let idle = 0; return this.run(secs, (i) => { b.mode = 'story'; b.think(i); }, () => { if (w.story.complete && w.zone.id === 'overworld' && !b.goal()) idle++; else idle = 0; return w.story.stage !== stage0 || w.zone.id !== zone0 || idle > 90; }); }
      case 'fight': { const secs = a[0] ?? 12; let calm = 0; b.manualGoal = { x: e.x, y: e.y, zone: w.zone.id, r: 30 }; return this.run(secs, (i) => { b.mode = 'fight'; b.think(i); }, () => { let n = 0; for (const o of w.near(e.x, e.y, 9)) if (o.k === K.Enemy && o.alive && w.hostile(e, o) && o.ai && o.ai.st !== AS.Idle && o.ai.st !== AS.Wander && o.ai.st !== AS.Hidden) n++; calm = n ? 0 : calm + 1; return calm > 40; }); }
      case 'interact': return this.run(a[0] ?? 2.5, (i) => { i.mx = i.my = 0; i.held = BTN.USE; i.pressed = e.pl!.ps === PS.Channel ? 0 : BTN.USE; }, () => false);
      case 'fish': { // walk to the nearest fishing spot, cast, strike on the bite, reel and ease off on the runs
        const secs = a[0] ?? 60; if (w.zone.id !== 'overworld') return Promise.resolve({ error: 'fishing spots are on the flats and by the town: see state().places.fishing' });
        const spots = w.ents.filter((o) => o.k === K.Obj && o.def === 'fishspot').sort((p1, p2) => Math.hypot(p1.x - e.x, p1.y - e.y) - Math.hypot(p2.x - e.x, p2.y - e.y)); const wet = spots.find((o) => w.depthAt(o.x, o.y) > 0.03);
        if (!wet) return Promise.resolve({ error: 'the tide is out: fish when it is in (state().tidePhase; wait, or rest and come back at the flood)' });
        let fished = false, got = '', quiet = 0, cd = 0; b.manualGoal = { x: wet.x, y: wet.y, zone: 'overworld', r: 1.1 };
        return this.run(secs, (i) => { const pl = e.pl!; const f = pl.fish as any;
          if (pl.ps === PS.Fish && f) { fished = true; i.mx = i.my = 0; i.held = 0; i.pressed = 0; if (f.st === 'bite') i.pressed = BTN.USE; else if (f.st === 'reel' && !f.run) i.held = BTN.USE; if (f.got) got = f.got; }
          else if (fished) { quiet++; i.mx = i.my = 0; i.held = 0; i.pressed = 0; }
          else if (Math.hypot(e.x - wet.x, e.y - wet.y) > 1.5) { b.mode = 'goto'; b.think(i); }
          else { i.mx = i.my = 0; i.held = 0; i.pressed = 0; if (pl.prompt === 'Fish' && cd-- <= 0) { i.pressed = BTN.USE; cd = 40; } }
        }, () => quiet > 20).then((st: any) => ({ ...st, fishing: fished ? (got || st.player?.fish?.got || 'the line came back empty: try again') : 'did not reach the water in time' })); }
      case 'wait': this.keepUi = true; return this.run(a[0] ?? 1, (i) => { i.mx = i.my = 0; i.held = 0; i.pressed = 0; }).then((r) => { this.keepUi = false; return r; });
      case 'manage': b.manage(); return Promise.resolve(this.state());
      case 'talk': { const n = w.ents.find((o) => o.k === K.Npc && (o.def === a[0] || o.s.toLowerCase().includes(String(a[0]).toLowerCase()))); if (!n) return Promise.resolve({ error: 'no such person here' }); if (Math.hypot(n.x - e.x, n.y - e.y) > 3) return Promise.resolve({ error: 'too far — goto first', x: n.x, y: n.y }); w.story.talk(n, e); return Promise.resolve(this.state()); }
      case 'rest': w.story.rest(e); return this.run(2.5, (i) => { i.mx = i.my = 0; });
    }
    return Promise.resolve({ error: 'unknown command ' + cmd });
  }
  menu(action: string, ...a: any[]) {
    const g = this.g, w: World = g.world; const l = g.locals[0]; if (!l) return { error: 'not playing' }; const e = l.ent, c = e.pl!.char;
    switch (action) {
      case 'knack': return chooseKnack(w, e, a[0] ?? 0) ? this.state() : { error: 'no knack on offer' };
      case 'equip': return A.equip(w, e, a[0], a[1] ?? 0) ? this.state() : { error: 'no such item id in bag' };
      case 'slot': A.setSkillSlot(w, e, a[0], a[1]); return this.state();
      case 'crates': return A.openCrates(w, e);
      case 'sell': return A.sell(w, e, a[0]); case 'sellJunk': return A.sellJunk(w, e);
      case 'shop': return A.shopStock(w).map((s) => ({ id: s.item.id, name: s.item.name, price: s.price }));
      case 'buy': return A.buy(w, e, a[0]);
      case 'upgrade': { const it = [c.gear.weapon, c.gear.coat, c.gear.hat, ...c.bag].find((x) => x && x.id === a[0]) ?? c.gear.weapon; return A.upgrade(w, e, it!); }
      case 'cook': { const need = MEALS[a[0]]?.need ?? null; const c2 = e.pl!.char; if (!need) return { error: 'no such meal; meals: ' + Object.keys(MEALS).join(', ') }; const lack = Object.keys(need).filter((k) => (c2.mats[k] ?? 0) < need[k]).map((k) => `${need[k]} ${k} (have ${c2.mats[k] ?? 0})`); if (lack.length) { const WHERE: Record<string, string> = { fish: 'fish: command(\'fish\') at a fishing spot while the tide is in', spud: 'spud, kale, berry: plant a plot west of the tavern (menu plant) and harvest it a day or two later', kale: '', berry: '', gland: 'gland: eels drop them', pearl: 'pearl: chests, dig spots and nets' }; const src = [...new Set(Object.keys(need).filter((k) => (c2.mats[k] ?? 0) < need[k]).map((k) => WHERE[k] || WHERE.spud))].join('; '); return { error: 'missing ' + lack.join(', '), where: src }; } return A.cook(w, e, a[0]); }
      case 'cook_': return A.cook(w, e, a[0]); case 'pet': return A.pickPet(w, e, a[0] ?? 'otter'); case 'feed': return A.feedPet(w, e, a[0] ?? 'fish'); case 'scrap': { const ok = A.petSpar(w, e); return ok ? { started: true, note: 'whistle (step {pet:true}) when the rival rears up, strike (step {attack:true}) when it curls up; banner SCRAP WON / SCRAP LOST ends it' } : { started: false, error: !e.pl!.char.pet ? 'you have no animal yet: menu("pet", "otter"|"puffin"|"crablet")' : 'a scrap is already on, or you are not on the flats near Pip (state().places.pip), or a surge is running' }; }
      case 'build': return A.build(w, e, a[0], a[1]); case 'plant': return A.plotAct(w, e, a[0], a[1]); case 'ferry': { if (!w.story.beacons[a[0]]) return { error: 'that beacon is not lit yet: walk there and light it first', lit: Object.keys(w.story.beacons).filter((k) => w.story.beacons[k]) }; if (w.zone.id !== 'overworld' || w.flags.surge) return { error: 'the ferry only runs from the flats, and not during a surge' }; return A.ferryTo(w, e, a[0]); }
      case 'stormbell': return A.stormBell(w, e, a[0] ?? 1); case 'duel': { if (!w.flags.surge1) return { started: false, error: 'the Ring opens after the first night' }; if (w.zone.id !== 'overworld' || w.flags.surge) return { started: false, error: 'the Ring is on the sand south-west of Lowmark (state().places.ring), and not during a surge' }; if ((a[0] ?? 0) >= 5) { if (w.players.length < 2) return { started: false, error: 'a crew bout needs a second sailor: a second controller, or wrecklight.game.hireHand()' }; A.setDuel(w, e, 1); return { started: true, opponent: 'crew bout: ' + w.players.filter((q) => q !== e).map((q) => q.pl!.char.name).join(', ') }; } const before = w.ents.some((o) => o.def === 'duelist' && o.alive); A.startDuel(w, a[0] ?? 0); const now = w.ents.find((o) => o.def === 'duelist' && o.alive); return { started: !before && !!now, opponent: now?.data?.title ?? null, note: 'you are moved to the Ring; fight with command("fight") — the bout ends when one of you falls (banner BOUT WON / BOUT LOST)' }; }
      case 'cards': { if (!g.cardsOpen) g.openCards(e.pl!.slot); return this.cardText(); }
      case 'cardkey': { const nv = (typeof window !== 'undefined' && (window as any).__cardsNav) as ((n: any) => void) | undefined; if (!nv || !g.cardsOpen) return { error: 'the card table is not open: menu("cards") first' }; for (const k of a) nv({ [String(k)]: true }); return this.cardText(); }
      case 'close': if (typeof window !== 'undefined' && (window as any).__cardsClose) (window as any).__cardsClose(); g.ui.close(true); return this.state();
    }
    return { error: 'unknown menu action ' + action };
  }
  state() {
    const g = this.g, w: World = g.world; const l = g.locals[0]; const e: Ent | undefined = l?.ent;
    const owm = w.getZone('overworld').markers; const pl2 = (k: string) => (owm[k] ? { x: +owm[k].x.toFixed(1), y: +owm[k].y.toFixed(1) } : null);
    const dpx = w.getZone('overworld').exits.find((x: any) => x.to === 'deeps');
    const places: any = { zone: 'overworld', deepsEntrance: dpx ? { x: +dpx.x.toFixed(1), y: +dpx.y.toFixed(1), note: 'opens after the story; it is on the dry rise of the far cairn (beacon4). Walk out at the ebb, or at any tide take the ferry to that cairn once it is lit (menu ferry beacon4 beside the Ferryman), then interact' } : null, town: pl2('town'), gate: pl2('gate'), bed: pl2('bed'), tally: pl2('tally'), brannock: pl2('brannock'), pip: pl2('pip'), cookpot: pl2('pot'), cardTable: pl2('cards'), noticeBoard: pl2('board'), ring: pl2('ring'), stormBell: pl2('bell'), ferryman: pl2('ferry'), plots: [0, 1, 2, 3, 4, 5].map((i) => { const p = w.getZone('overworld').propByTag('plot' + i); return p ? { x: +p.x.toFixed(1), y: +p.y.toFixed(1) } : null; }).filter(Boolean), fishing: Object.keys(owm).filter((k) => k.startsWith('fish')).map((k) => pl2(k)), beacons: Object.keys(owm).filter((k) => /^beacon\d/.test(k)).map((k) => { const pr = w.getZone('overworld').propByTag(k); return { id: k, lit: !!w.story.beacons[k], ...(pr ? { x: +(pr.x - 0.3).toFixed(1), y: +(pr.y + 1.2).toFixed(1) } : pl2(k)) }; }) };
    const epi = w.story.complete ? w.story.journal.find((j: any) => j.id === 'q_end') : null;
    const out: any = { places, deepsFathom: w.zone.id === 'deeps' ? (w.flags.deepsFloor ?? 1) : 0, deepsBest: w.flags.deepsBest ?? 0, sail: w.flags.sail ?? 0, epilogue: epi ? { title: epi.title, lines: epi.lines } : null, endingNumber: w.flags.ending ?? 0, endingTitle: ['', 'The True Light', 'The Wreckers', 'The Deep Keeps It'][w.flags.ending ?? 0] ?? '', lastScene: this.lastScene, scenePlaying: w.cine > 0, weather: { rain: +w.rain.toFixed(2), fog: +w.fog.toFixed(2) }, deeds: w.flags.town_intro ? A.deedState(w).map((d) => ({ id: d.id, text: d.text, done: d.done, paid: d.paid })) : [], mode: g.state, storyComplete: !!w.story.complete, ending: w.story.ending || null, stage: w.story.stage, zone: w.zone.id, zoneName: w.zone.name, day: w.day, tide: +w.tide.toFixed(2), tidePhase: w.timeFrozen ? 'held' : w.phase() < 0.5 ? 'ebb (flats are dry)' : w.phase() < 0.62 ? 'rising' : w.phase() < 0.9 ? 'flood (flats are under water)' : 'falling', secondsToTurn: w.timeFrozen ? null : Math.round(((w.phase() < 0.5 ? 0.5 : w.phase() < 0.9 ? 0.9 : 1.5) - w.phase()) * 840), objectives: w.story.objective(), paused: !!g.agentPause, menuOpen: g.ui?.menu?.name ?? null };
    if (e) {
      const pl = e.pl!, c = pl.char;
      out.player = { fish: pl.fish ? { st: pl.fish.st, run: !!pl.fish.run, tens: +(pl.fish.tens ?? 0).toFixed(2), prog: +(pl.fish.prog ?? 0).toFixed(2), got: pl.fish.got } : null, x: +e.x.toFixed(1), y: +e.y.toFixed(1), hp: Math.ceil(e.hp), maxHp: e.maxHp, stamina: Math.round(pl.stam), flask: pl.flask, level: c.level, xp: c.xp, brass: c.brass, state: ['free', 'attacking', 'charging', 'rolling', 'blocking', 'stunned', 'DOWN', 'casting', 'channeling', 'fishing', 'down (washing ashore)', 'sitting'][pl.ps], prompt: pl.prompt || null, weapon: c.gear.weapon.name + ' (' + c.gear.weapon.wc + ')', skills: c.slots.map((s, i2) => (s ? { slot: i2 + 1, name: SKILL[s].name, ready: pl.cds[i2] <= 0 } : null)), knackOffer: c.offer, haul: c.haul.length, depth: +pl.depth.toFixed(2), bag: c.bag.map((it) => ({ id: it.id, name: it.name, slot: it.slot, rarity: it.rar, tier: it.tier })), mats: c.mats, pet: c.pet?.name ?? null };
      out.nearby = []; for (const o of w.ents) { const d = Math.hypot(o.x - e.x, o.y - e.y); if (d > 16 || o === e) continue; if (o.k === K.Enemy && o.alive && o.team === 0) { if (o.data?.mender) out.nearby.push({ type: 'person', name: 'the Net-Mender (harmless; follows your light — lead it to the town gate)', x: +o.x.toFixed(1), y: +o.y.toFixed(1), dist: +d.toFixed(1) }); continue; } if (o.k === K.Enemy && o.alive) out.nearby.push({ type: 'enemy', name: o.data?.title ? String(o.data.title) : ENEMIES[o.def].name, x: +o.x.toFixed(1), y: +o.y.toFixed(1), dist: +d.toFixed(1), hp: o.hp, maxHp: o.maxHp, state: ['idle', 'wandering', 'suspicious', 'chasing', 'circling', 'WINDING UP', 'striking', 'recovering', 'fleeing', 'STAGGERED', 'hidden', 'special', 'returning', 'dead', 'stunned'][o.ai!.st], boss: o.ai!.boss || undefined }); else if (o.k === K.Npc) out.nearby.push({ type: 'person', name: o.s, id: o.def, x: +o.x.toFixed(1), y: +o.y.toFixed(1), dist: +d.toFixed(1) }); else if (o.k === K.Obj && o.data?.use) { const p = w.story.promptFor(o, e); if (p) out.nearby.push({ type: 'object', action: p, x: +o.x.toFixed(1), y: +o.y.toFixed(1), dist: +d.toFixed(1) }); } else if (o.k === K.Drop) out.nearby.push({ type: 'loot', what: o.s, x: +o.x.toFixed(1), y: +o.y.toFixed(1), dist: +d.toFixed(1) }); }
      out.nearby.sort((p: any, q: any) => p.dist - q.dist); out.nearby = out.nearby.slice(0, 14);
      out.exits = w.zone.exits.map((x) => ({ label: x.label, x: x.x, y: x.y, open: w.story.exitOpen(x) }));
    }
    return out;
  }
  describe() {
    const s = this.state(); if (!s.player) return 'Title screen. Call wrecklight.start().';
    const lines = [`WRECKLIGHT — ${s.zoneName}, day ${s.day}, tide ${s.tidePhase}${s.secondsToTurn !== null ? ` (${s.secondsToTurn}s to the turn)` : ''}.`, s.storyComplete ? `MAIN STORY COMPLETE (ending: ${s.endingTitle || s.ending}). Endgame is open.` : `Story stage: ${s.stage}.`, ...s.objectives.map((o: any) => `Objective: ${o.text} → (${o.x.toFixed(0)}, ${o.y.toFixed(0)}) in ${o.zone}`), `You: (${s.player.x}, ${s.player.y}) HP ${s.player.hp}/${s.player.maxHp}, flask ${s.player.flask}, Salt ${s.player.level}, ${s.player.brass} brass, ${s.player.state}${s.player.prompt ? `, prompt "${s.player.prompt}"` : ''}${s.player.knackOffer ? `, KNACK OFFER: ${s.player.knackOffer.join(' / ')}` : ''}.`];
    for (const n of s.nearby) lines.push(n.type === 'enemy' ? `- ${n.name} ${n.dist}u away at (${n.x}, ${n.y}), ${n.hp}/${n.maxHp} hp, ${n.state}` : n.type === 'person' ? `- ${n.name} (${n.id}) at (${n.x}, ${n.y})` : n.type === 'object' ? `- "${n.action}" at (${n.x}, ${n.y})` : `- loot (${n.what}) at (${n.x}, ${n.y})`);
    return lines.join('\n');
  }
}
