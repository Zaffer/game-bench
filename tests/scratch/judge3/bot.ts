// A player-style bot over window.gloamwick (observe/act/ui only). Logs everything it reads.
import { type J, brief } from './lib';

export class Bot {
  seenLog = new Set<string>(); seenDefs = new Set<string>(); seenDialog = new Set<string>();
  shots = 0; deaths = 0; lastHp = -1; dmgTaken = 0; kills = 0; fightShots = 0;
  chooser: (d: any) => number | null = () => null;      // return index of choice to take, or null = first
  constructor(public j: J, public tag: string) {}
  log(...a: any[]) { console.log(...a); }
  async obs() { return this.note(await this.j.obs()); }
  async act(input: any, ms: number) { return this.note(await this.j.page.evaluate(([i, m]) => (window as any).gloamwick.act(i, m), [input, ms] as any)); }
  async adv(ms: number) { return this.note(await this.j.page.evaluate((m) => (window as any).gloamwick.advance(m), ms)); }
  async ui(actions: string[]) { await this.j.page.evaluate((a) => (window as any).gloamwick.ui.actions(a), actions); return this.j.ui(); }
  async shot(name: string) { await this.j.shot(`${this.tag}_${name}`); }
  note(o: any) {
    if (!o) return o;
    for (const l of o.log ?? []) { const k = l.kind + l.text; if (!this.seenLog.has(k)) { this.seenLog.add(k); this.log(`  LOG[${l.kind}] ${l.text}`); } }
    for (const e of o.entities ?? []) { if (String(e.def).startsWith('boss_')) { const k = e.id; if (this.bossAnim.get(k) !== e.anim) { this.bossAnim.set(k, e.anim); this.bossTrace.push(`${(o.t ?? 0).toFixed(2)}:${e.anim}@${e.dist}${e.hp != null ? ' hp' + e.hp : ''}`); } } if (e.kind === 'mob' && e.anim) { const a = this.anims.get(e.def) ?? new Set<string>(); a.add(e.anim); this.anims.set(e.def, a); } const k = e.kind + ':' + e.def; if (!this.seenDefs.has(k)) { this.seenDefs.add(k); this.log('  SEEN', JSON.stringify(e)); } }
    const p = o.players?.[0];
    if (p) { if (this.lastHp >= 0 && p.hp < this.lastHp) { this.dmgTaken += this.lastHp - p.hp; } this.lastHp = p.hp; }
    return o;
  }
  /** read through a dialogue, logging each line once; picks choices with chooser */
  async talk(max = 60): Promise<any> {
    let o = await this.obs();
    for (let i = 0; i < max; i++) {
      const u = await this.j.ui();
      if (u.screen && u.screen !== 'overlay' && !String(u.screen).startsWith('dialog')) { return o; }
      if (o.phase === 'menu' && o.screen?.id === 'overlay' && !o.dialog) {
        const t = u.text; if (!this.seenDialog.has(t)) { this.seenDialog.add(t); this.log('  OVERLAY: ' + t.slice(0, 400)); }
        await this.ui(['confirm']); o = await this.obs(); continue;
      }
      if (o.phase !== 'dialog' && !(o.phase === 'menu' && o.dialog)) return o;
      const d = o.dialog ?? {};
      const key = (d.speaker ?? '') + '|' + d.text;
      if (!this.seenDialog.has(key) && d.text) { this.seenDialog.add(key); this.log(`  SAY ${d.speaker ?? '-'}: ${d.text}`); }
      if (d.typing) { await this.ui(['confirm']); o = await this.obs(); continue; }
      if (d.choices?.length) {
        const labels = d.choices.map((c: any) => typeof c === 'string' ? c : (c.text ?? c.label));
        let want = this.chooser(d); if (want == null || want < 0) want = labels.length - 1;
        this.log(`  CHOICES ${JSON.stringify(labels)} focus=${d.focus} -> ${want} (${labels[want]})`);
        const cur = d.focus ?? 0; const acts: string[] = [];
        for (let k = cur; k < want; k++) acts.push('down'); for (let k = cur; k > want; k--) acts.push('up');
        acts.push('confirm'); await this.ui(acts);
      } else await this.ui(['confirm']);
      o = await this.obs();
    }
    return o;
  }
  /** choose the dialogue option matching re (else the last = leave) */
  pick(...res: RegExp[]) { const used = new Set<string>(); this.chooser = (d: any) => { const labels = d.choices.map((c: any) => typeof c === 'string' ? c : (c.text ?? c.label)); for (const re of res) { if (used.has(re.source)) continue; const i = labels.findIndex((l: string) => re.test(l)); if (i >= 0) { used.add(re.source); return i; } } return labels.length - 1; }; }
  async dump(label: string, n = 1500) { const u = await this.j.ui(); this.log(`[${label}] screen=${u.screen} focused=${JSON.stringify(u.focused)}\n    ${String(u.text).slice(0, n)}`); await this.shot(label); return u; }
  async closeMenus() { for (let i = 0; i < 6; i++) { const o = await this.obs(); if (o.phase === 'playing') return o; await this.ui(['cancel']); await this.adv(250); } return this.obs(); }
  /** wander waypoints until an entity with this def is in view */
  async seek(def: string, wps: [number, number][] = [[141, 135], [137, 131], [133, 136], [138, 141], [146, 141], [146, 130]]): Promise<any> {
    let e = await this.findNpc(def); if (e) return e;
    for (const [x, y] of wps) { await this.goTo(x, y, { tol: 2, maxSteps: 150 }); e = await this.findNpc(def); if (e) return e; }
    this.log('  seek: could not find', def); return null;
  }
  async findNpc(def: string) { const o = await this.obs(); return (o.entities ?? []).find((e: any) => e.def === def); }
  foes(o: any) { return (o.entities ?? []).filter((e: any) => e.hostile).sort((a: any, b: any) => a.dist - b.dist); }
  /** fight until nothing hostile within `range` (or budget of steps) */
  async fight(range = 9, budget = 400, style: 'dodge' | 'parry' = this.style): Promise<any> {
    let o = await this.obs(); let n = 0; let started = false;
    while (n++ < budget) {
      if (o.phase === 'dialog') { o = await this.talk(); continue; }
      if (o.phase === 'downed') { o = await this.downed(); continue; }
      if (o.phase !== 'playing') return o;
      const fs = this.foes(o).filter((e: any) => e.dist < range);
      if (!fs.length) { if (started) this.log(`  fight over: hp=${o.players[0].hp} flask=${o.players[0].flask} wax=${o.players[0].wax}`); return o; }
      const f = fs[0], p = o.players[0];
      if (!started) { started = true; this.log(`  FIGHT ${fs.map((e: any) => e.def + '@' + e.dist.toFixed(1)).join(',')} hp=${p.hp}`); if (this.fightShots < 40) { this.fightShots++; await this.shot('fight' + this.fightShots); } }
      if (String(f.def).startsWith('boss_') && n % 20 === 0 && this.fightShots < 60) { this.fightShots++; await this.shot('boss' + this.fightShots); this.log(`   boss step ${n}: me hp=${p.hp} fl=${p.flask} flame=${p.flame} | ${f.def} ${f.anim} dist=${f.dist} hp=${f.hp}`); }
      const threat = fs.find((e: any) => (e.anim === 'windup' || e.anim === 'charge') && e.dist < (e.anim === 'charge' ? 6 : 3.2));
      if (p.hp < p.maxHp * 0.4 && p.flask > 0 && !threat) { o = await this.act({ toward: { dx: -f.dx, dy: -f.dy }, press: ['Flask'], noInterrupt: true }, 500); continue; }
      if (threat) {
        if (style === 'parry') o = await this.act({ aimAt: { dx: threat.dx, dy: threat.dy }, press: ['Block'], noInterrupt: true }, 220);
        else o = await this.act({ toward: { dx: -threat.dy - threat.dx * 0.5, dy: threat.dx - threat.dy * 0.5 }, press: ['Dodge'], noInterrupt: true }, 300);
        if (n % 7 === 0 && this.fightShots < 40) { this.fightShots++; await this.shot('fight' + this.fightShots); }
        continue;
      }
      if (f.dist > 5 && p.flame >= 1 && p.arts?.[1]?.ready) { o = await this.act({ aimAt: { dx: f.dx, dy: f.dy }, press: ['Art2'], noInterrupt: true }, 300); continue; }
      if (f.dist > 1.7) { o = await this.act({ toward: { dx: f.dx, dy: f.dy }, noInterrupt: true }, Math.min(400, 60 + (f.dist - 1.5) * 120)); continue; }
      if (p.stamina < 15) { o = await this.act({ toward: { dx: -f.dx, dy: -f.dy }, noInterrupt: true }, 350); continue; }
      o = await this.act({ aimAt: { dx: f.dx, dy: f.dy }, press: [n % 9 === 8 ? 'Heavy' : 'Attack'], noInterrupt: true }, 200);
    }
    return o;
  }
  async downed(): Promise<any> {
    this.deaths++; this.log('  *** DOWNED ***'); await this.shot('downed' + this.deaths);
    let o = await this.act({ hold: ['Interact'], noInterrupt: true }, 2500);
    for (let i = 0; i < 12 && o.phase === 'downed'; i++) { o = await this.adv(1000); }
    this.log('  after down:', brief(o).slice(0, 300)); await this.shot('afterdown' + this.deaths);
    return o;
  }
  bossAnim = new Map<number, string>(); bossTrace: string[] = [];
  anims = new Map<string, Set<string>>(); used = new Set<number>(); style: 'dodge' | 'parry' = 'dodge';
  /** head in a world direction, leg by leg; kindle lamps, open chests, talk, fight. */
  async explore(hx: number, hy: number, legs: number, opts: { talk?: boolean; legLen?: number; stopAt?: (o: any) => boolean } = {}): Promise<any> {
    const L = opts.legLen ?? 7; const m = Math.hypot(hx, hy); hx /= m; hy /= m; let o = await this.obs(); let fails = 0;
    for (let leg = 0; leg < legs; leg++) {
      this.blocked.clear(); o = await this.obs(); if (o.phase === 'downed') { o = await this.downed(); return o; }
      if (o.phase !== 'playing') { o = await this.talk(); o = await this.closeMenus(); }
      if (opts.stopAt?.(o)) return o;
      // things worth touching
      for (const e of (o.entities ?? [])) {
        if (this.used.has(e.id) || e.dist > 11) continue;
        const want = ['waylamp', 'chest', 'chest_rare', 'cache', 'lore', 'sign', 'brazier', 'shrine_moth', 'door'].includes(e.def) || (e.kind === 'npc' && opts.talk !== false) || e.kind === 'pickup';
        if (!want) continue; this.used.add(e.id);
        if (e.kind === 'pickup') { const p = o.players[0]; await this.goTo(p.x + e.dx, p.y + e.dy, { tol: 0.6, maxSteps: 40 }); o = await this.obs(); continue; }
        this.log(`  -> ${e.kind}:${e.def} at dist ${e.dist}`);
        o = await this.use(e.id, e.def, ['waylamp', 'brazier', 'chest', 'chest_rare', 'cache'].includes(e.def) ? 2600 : 0);
        await this.adv(400); o = await this.talk(100); o = await this.closeMenus(); o = await this.obs();
        if (o.phase !== 'playing') break;
      }
      if (o.phase !== 'playing') continue;
      const p = o.players[0]; this.log(`LEG ${leg} @${p.x.toFixed(0)},${p.y.toFixed(0)} ${o.time?.phase} ${o.time?.clock} hp=${p.hp} fl=${p.flask} wax=${p.wax} | ${o.objective}`);
      let r = await this.goTo(p.x + hx * L, p.y + hy * L, { tol: 1.5, maxSteps: 90 });
      if (!r.reached) { fails++; const s = fails % 2 ? 1 : -1; const q = (await this.obs()).players?.[0] ?? p; r = await this.goTo(q.x + (hx * 0.3 - hy * s) * L, q.y + (hy * 0.3 + hx * s) * L, { tol: 1.5, maxSteps: 90 }); if (!r.reached) { const q2 = (await this.obs()).players?.[0] ?? p; await this.goTo(q2.x + (hx * 0.3 + hy * s) * L * 1.5, q2.y + (hy * 0.3 - hx * s) * L * 1.5, { tol: 1.5, maxSteps: 90 }); } }
    }
    return this.obs();
  }
  report() { this.log('ANIMS', JSON.stringify([...this.anims].map(([k, v]) => [k, [...v]]))); this.log(`dmgTaken=${this.dmgTaken} deaths=${this.deaths}`); }
  blocked = new Set<string>();
  plan(sx: number, sy: number, tx: number, ty: number): [number, number][] | null {
    const S = [Math.floor(sx), Math.floor(sy)], T = [Math.floor(tx), Math.floor(ty)];
    const key = (x: number, y: number) => x + ',' + y; const B = this.blocked;
    const open: [number, number, number, number][] = [[0, 0, S[0], S[1]]]; // f,g,x,y
    const g = new Map<string, number>([[key(S[0], S[1]), 0]]); const from = new Map<string, string>();
    let it = 0;
    while (open.length && it++ < 30000) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
      const [, cg, x, y] = open.splice(bi, 1)[0];
      if (Math.abs(x - T[0]) <= 0 && Math.abs(y - T[1]) <= 0) {
        const path: [number, number][] = []; let k = key(x, y);
        while (k) { const [a, c] = k.split(',').map(Number); path.unshift([a + 0.5, c + 0.5]); k = from.get(k)!; }
        return path;
      }
      if (cg > (g.get(key(x, y)) ?? 1e9)) continue;
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + ax, ny = y + ay; const nk = key(nx, ny);
        if (B.has(nk) && !(nx === T[0] && ny === T[1])) continue;
        if (ax && ay && (B.has(key(x + ax, y)) || B.has(key(x, y + ay)))) continue;
        const ng = cg + (ax && ay ? 1.414 : 1);
        if (ng < (g.get(nk) ?? 1e9)) { g.set(nk, ng); from.set(nk, key(x, y)); open.push([ng + Math.hypot(nx - T[0], ny - T[1]) * 1.2, ng, nx, ny]); }
      }
    }
    return null;
  }
  /** walk to a world coordinate with bump-mapping + A*; fights and reads along the way. */
  async goTo(tx: number, ty: number, opts: { tol?: number; maxSteps?: number; fight?: boolean; stopOnPrompt?: RegExp; flee?: boolean; stopWhen?: (o: any) => boolean } = {}): Promise<{ o: any; reached: boolean }> {
    const tol = opts.tol ?? 1.2; let o = await this.obs(); let fails = 0;
    for (let n = 0; n < (opts.maxSteps ?? 600); n++) {
      if (o.phase === 'dialog') { o = await this.talk(); continue; }
      if (o.phase === 'downed') { o = await this.downed(); return { o, reached: false }; }
      if (o.phase !== 'playing') { this.log('  goTo: phase', o.phase, JSON.stringify(o.screen ?? '').slice(0, 200)); return { o, reached: false }; }
      const p = o.players[0]; const d = Math.hypot(tx - p.x, ty - p.y);
      if (d < tol) return { o, reached: true };
      if (opts.stopWhen?.(o)) return { o, reached: true };
      if (opts.stopOnPrompt && (o.interact ?? []).some((x: any) => opts.stopOnPrompt!.test(x.text))) return { o, reached: true };
      if (opts.fight !== false && this.foes(o).some((e: any) => e.dist < 6.5)) { o = await this.fight(8); continue; }
      let path = this.plan(p.x, p.y, tx, ty);
      if (!path) { if (fails++ > 1) { this.log(`  goTo NO PATH from ${p.x.toFixed(1)},${p.y.toFixed(1)} to ${tx},${ty}`); return { o, reached: false }; } this.blocked.clear(); continue; }
      let wp = path[Math.min(1, path.length - 1)]; if (path.length > 2 && Math.hypot(wp[0] - p.x, wp[1] - p.y) < 0.45) wp = path[2];
      if (path.length <= 2) wp = [tx, ty];
      const wd = Math.hypot(wp[0] - p.x, wp[1] - p.y);
      const ms = Math.max(50, Math.min(260, wd / 6 * 1000));
      o = await this.act({ toward: { dx: wp[0] - p.x, dy: wp[1] - p.y }, noInterrupt: !!opts.flee }, ms);
      if (o.phase !== 'playing' || !o.players) continue;
      const q = o.players[0]; const prog = wd - Math.hypot(wp[0] - q.x, wp[1] - q.y); const got = (o.acted?.ms ?? ms);
      if (!o.acted?.interrupted && prog < 0.3 * (got / 1000 * 6) && wd > 0.3) this.blocked.add(Math.floor(wp[0]) + ',' + Math.floor(wp[1]));
    }
    this.log(`  goTo out of steps heading ${tx},${ty}`);
    return { o, reached: false };
  }
  /** walk next to an entity (by id) and interact when its prompt shows */
  async use(id: number, label: string, hold = 0, promptRe: RegExp = /./): Promise<any> {
    let o = await this.obs();
    for (let n = 0; n < 12; n++) {
      if (o.phase !== 'playing') return o;
      const e = (o.entities ?? []).find((x: any) => x.id === id); if (!e) { this.log('  lost sight of', label); return o; }
      const pr = (o.interact ?? []).find((x: any) => Math.hypot((x.dx ?? 0) - e.dx, (x.dy ?? 0) - e.dy) < 0.9 && promptRe.test(x.text));
      if (pr) { this.log(`  PROMPT at ${label}: "${pr.text}"`); return hold ? this.interact(hold) : this.interact(); }
      const p = o.players[0]; const ex = p.x + e.dx, ey = p.y + e.dy;
      const ang = n * 1.3; const r = n === 0 ? 0 : 1.1;
      const res = await this.goTo(ex + Math.cos(ang) * r, ey + Math.sin(ang) * r, { tol: n === 0 ? 1.25 : 0.5, maxSteps: 120, stopOnPrompt: promptRe.source === '.' ? undefined : promptRe });
      o = res.o;
      if (o.phase !== 'playing') return o;
      const e2 = (o.entities ?? []).find((x: any) => x.id === id);
      const pr2 = e2 && (o.interact ?? []).find((x: any) => Math.hypot((x.dx ?? 0) - e2.dx, (x.dy ?? 0) - e2.dy) < 0.9 && promptRe.test(x.text));
      if (pr2) { this.log(`  PROMPT at ${label}: "${pr2.text}"`); return hold ? this.interact(hold) : this.interact(); }
      if (e2 && e2.dist < 2.2) { o = await this.act({ toward: { dx: e2.dx, dy: e2.dy } }, 120); }
    }
    this.log('  could not get a prompt at', label);
    return o;
  }
  /** walk to the nearest entity matching, stop when a prompt appears */
  async approach(match: (e: any) => boolean, promptRe: RegExp, maxSteps = 60): Promise<any> {
    let o = await this.obs();
    for (let n = 0; n < maxSteps; n++) {
      if (o.phase === 'dialog') { o = await this.talk(); continue; }
      if (o.phase !== 'playing') return o;
      if ((o.interact ?? []).some((x: any) => promptRe.test(x.text))) return o;
      const e = (o.entities ?? []).filter(match).sort((a: any, b: any) => a.dist - b.dist)[0];
      if (!e) return o;
      const jitter = n > 8 ? { dx: (n % 4 < 2 ? 1 : -1) * e.dy * 0.6, dy: (n % 4 < 2 ? -1 : 1) * e.dx * 0.6 } : { dx: 0, dy: 0 };
      o = await this.act({ toward: { dx: e.dx + jitter.dx, dy: e.dy + jitter.dy } }, Math.min(400, 60 + e.dist * 120));
    }
    return o;
  }
  async interact(holdMs = 0): Promise<any> {
    if (holdMs) return this.act({ hold: ['Interact'], noInterrupt: true }, holdMs);
    return this.act({ press: ['Interact'] }, 250);
  }
  async screenText(): Promise<string> { return (await this.j.ui()).text; }
}
