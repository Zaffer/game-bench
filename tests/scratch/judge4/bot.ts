import { openGame } from '../../harness';
export const DIR = '/tmp/claude-1000/s/884287991987/scratchpad/frozen4';
export const OUT = '/home/james/CODE/game-bench-f52-v07/tests/scratch/judge4/';
const VEC: any = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0], NE: [.7, -.7], NW: [-.7, -.7], SE: [.7, .7], SW: [-.7, .7] };
const RING = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export async function mk(opts: any) {
  const s = await openGame({ dir: DIR, ...opts });
  const g = (code: string) => s.eval(`(async()=>{const g=window.gloamwick; return ${code}})()`) as Promise<any>;
  const shot = (n: string) => s.page.screenshot({ path: OUT + n + '.png' });
  const seen = new Set<string>(); const picked = new Set<string>();
  const st = { deaths: 0, kills: 0, lastLog: 0, detour: '', detourN: 0, hist: [] as number[], talked: new Set<string>(), shots: {} as any, kindled: 0 };
  const say = (k: string, v: string) => { const key = k + v; if (seen.has(key)) return; seen.add(key); console.log(k, v.slice(0, 330)); };
  async function ui() { return g('g.ui.state()'); }
  async function nonplay(o: any) {
    if (o.phase === 'dialog' && o.dialog) {
      const d = o.dialog;
      if (d.typing) { await g(`g.ui.actions(['confirm'])`); return; }
      say('  DLG', `${d.speaker}: ${d.text}`);
      if (!st.shots.dlg) { st.shots.dlg = 1; await shot('b_dialog'); }
      if (d.choices?.length) {
        const ch = d.choices.map((c: any) => typeof c === 'string' ? c : (c.text ?? c.label ?? JSON.stringify(c)));
        say('  CHOICES', ch.join(' | '));
        let idx = ch.findIndex((c: string, i: number) => i < ch.length - 1 && !picked.has(d.speaker + c));
        if (idx < 0) idx = ch.length - 1;
        picked.add(d.speaker + ch[idx]);
        const f = d.focus ?? 0; const moves: string[] = [];
        for (let i = f; i < idx; i++) moves.push('down'); for (let i = f; i > idx; i--) moves.push('up');
        moves.push('confirm');
        await g(`g.ui.actions(${JSON.stringify(moves)})`);
      } else await g(`g.ui.actions(['confirm'])`);
      return;
    }
    if (o.phase === 'downed') { st.deaths++; console.log('  DOWNED'); if (!st.shots.down) { st.shots.down = 1; await shot('b_downed'); } await g(`g.act({hold:['Interact']},3000)`); await g(`g.advance(3000)`); return; }
    const u = await ui(); const id = o.screen?.id ?? u.screen;
    say('  SCREEN', `${id} :: ${u.text}`);
    if (id === 'waylamp' && st.kindled < 3 && !st.shots['wl' + st.kindled]) {
      st.shots['wl' + st.kindled] = 1;
      await g(`g.ui.actions(['down','confirm'])`); const u2 = await ui(); say('  KINDLE?', `${u2.screen} :: ${u2.text}`);
      if (u2.screen === 'kindle') { if (!st.shots.kindle) { st.shots.kindle = 1; await shot('b_kindle'); } await g(`g.ui.actions(['down','confirm'])`); await g(`g.ui.actions(['confirm'])`); const u3 = await ui(); say('  KINDLE>', u3.text); st.kindled++; await g(`g.ui.actions(['cancel'])`); }
      await g(`g.ui.actions(['cancel'])`); return;
    }
    if (id === 'kindle') { if (!st.shots.kindle) { st.shots.kindle = 1; await shot('b_kindle'); } await g(`g.ui.actions(['down','down','confirm'])`); await g(`g.ui.actions(['confirm'])`); await g(`g.ui.actions(['cancel'])`); return; }
    if (id === 'cards') { if (!st.shots.cards) { st.shots.cards = 1; await shot('b_cards'); } (st as any).cardN = ((st as any).cardN || 0) + 1; if (/LEAVE/.test(u.text) && /takes the table|table is yours|level/i.test(u.text)) { await g(`g.ui.actions(['right','right','confirm'])`); await g(`g.ui.actions(['cancel'])`); return; } await g(`g.ui.actions(${(st as any).cardN % 3 === 0 ? "['right','confirm']" : "['confirm']"})`); if ((st as any).cardN > 60) await g(`g.ui.actions(['cancel','cancel'])`); return; }
    if (id === 'title') { await g(`g.ui.actions(['confirm'])`); return; }
    await g(`g.ui.actions(['cancel'])`);
    const o2 = await g('g.observe()'); if (o2.phase === 'menu' && (o2.screen?.id ?? '') === id) await g(`g.ui.actions(['confirm'])`);
  }
  async function fight(o: any, h: any) {
    const p = o.players[0];
    const hpMax = p.hpMax ?? p.maxHp ?? 110;
    if (p.hp < hpMax * 0.4 && (p.flasks ?? 0) > 0) { await g(`g.press('Flask',500)`); return; }
    const danger = o.entities.find((e: any) => e.hostile && e.anim === 'windup' && e.dist < 3.2);
    if (danger && p.stamina > 20) { await g(`g.act({move:[${-danger.dy},${danger.dx}].map(v=>v/Math.max(0.1,Math.hypot(${danger.dx},${danger.dy}))),press:['Dodge'],noInterrupt:true},320)`); return; }
    if (h.dist > 1.5) { await g(`g.act({toward:{dx:${h.dx},dy:${h.dy}},aimAt:{dx:${h.dx},dy:${h.dy}}},220)`); return; }
    const flame = p.flame ?? 0; const r = Math.random();
    const btn = flame >= 30 && r < 0.25 ? 'Art1' : r < 0.2 ? 'Heavy' : 'Attack';
    await g(`g.act({aimAt:{dx:${h.dx},dy:${h.dy}},press:['${btn}'],noInterrupt:true},230)`);
  }
  async function nav(o: any, target?: { dx: number, dy: number, dir: string, dist: number }) {
    const m = target ?? o.objectiveMarker; if (!m) { await g(`g.act({move:[-1,0]},400)`); return; }
    st.hist.push(m.dist); if (st.hist.length > 14) st.hist.shift();
    let d = m.dir;
    const P = o.players[0]; (st as any).pos = (st as any).pos || []; (st as any).pos.push([P.x, P.y]); if ((st as any).pos.length > 7) (st as any).pos.shift();
    const pp = (st as any).pos; if (pp.length >= 7 && Math.hypot(pp[6][0] - pp[0][0], pp[6][1] - pp[0][1]) < 0.5) { const free = RING.filter(x => !o.blocked[x]); st.detour = free[Math.floor(Math.random() * free.length)] || 'S'; st.detourN = 4; (st as any).pos = []; }
    if (st.detourN > 0 && !o.blocked[st.detour]) { st.detourN--; d = st.detour; }
    else if (o.blocked[d]) {
      const i = RING.indexOf(d); const order = [1, -1, 2, -2, 3, -3];
      const alt = order.map(k => RING[(i + k + 8) % 8]).find(x => !o.blocked[x]);
      if (alt) { d = alt; st.detour = alt; st.detourN = 5; }
    } else if (st.hist.length >= 14 && st.hist[0] - m.dist < 0.6) {
      const i = RING.indexOf(d); const alt = [2, -2, 3, -3, 4].map(k => RING[(i + k * (Math.random() < .5 ? 1 : -1) + 8) % 8]).find(x => !o.blocked[x]) || d;
      st.detour = alt; st.detourN = 8; st.hist = []; d = alt;
    }
    if (!o.blocked[m.dir] && st.detourN <= 0 && m.dist < 6) await g(`g.act({toward:{dx:${m.dx},dy:${m.dy}}},300)`);
    else await g(`g.act({move:${JSON.stringify(VEC[d])}},450)`);
  }
  /** main loop: run until cond(o) true or wall budget exhausted */
  async function run(label: string, wallMs: number, cond: (o: any) => boolean | Promise<boolean>, opts: any = {}) {
    const t0 = Date.now(); let n = 0; let o: any;
    while (Date.now() - t0 < wallMs) {
      o = await g('g.observe()'); n++;
      for (const l of (o.log || [])) say('  LOG', `[${l.kind}] ${l.text}`);
      if (o.objective) say('OBJ', o.objective);
      if (await cond(o)) break;
      if (o.phase !== 'playing') { await nonplay(o); continue; }
      const hs = (o.entities || []).filter((e: any) => e.hostile && e.los !== false && e.dist < (opts.aggro ?? 6)).sort((a: any, b: any) => a.dist - b.dist);
      if (hs.length && opts.pacifist?.()) { await g(`g.act({toward:{dx:${hs[0]?.dx},dy:${hs[0]?.dy}}},400)`); continue; }
      if (hs.length) { say('  MOB', hs[0].def); if (!st.shots['f' + hs[0].def] && hs[0].dist < 3) { st.shots['f' + hs[0].def] = 1; await shot('b_fight_' + hs[0].def); } await fight(o, hs[0]); continue; }
      const pr = (o.interact || [])[0];
      if (pr && /kindle|open|pick|take|search|loot|gather/i.test(pr.text) && !seen.has('int' + pr.text + Math.round(o.players[0].x / 3) + '_' + Math.round(o.players[0].y / 3))) {
        seen.add('int' + pr.text + Math.round(o.players[0].x / 3) + '_' + Math.round(o.players[0].y / 3));
        console.log('  INTERACT', pr.text); await g(`g.act({hold:['Interact'],noInterrupt:true},1600)`);
        if (/kindle/i.test(pr.text)) { const o2 = await g('g.observe()'); const p2 = (o2.interact || [])[0]; if (p2 && /rest/i.test(p2.text) && o2.phase === 'playing') await g(`g.press('Interact',300)`); }
        continue;
      }
      if (opts.custom && await opts.custom(o)) continue;
      await nav(o);
      if (n % 60 === 0) { const p = o.players[0]; console.log(`  .. ${label} ${o.time?.clock} ${o.time?.phase} hp${Math.round(p.hp)} wax${p.wax} mk=${o.objectiveMarker?.name}:${o.objectiveMarker?.dist?.toFixed(0)} pos=${p.x.toFixed(0)},${p.y.toFixed(0)}`); }
    }
    const p = o?.players?.[0]; console.log(`== ${label} done in ${((Date.now() - t0) / 1000).toFixed(0)}s wall: ${o?.time?.clock} ${o?.time?.phase} hp${p && Math.round(p.hp)} wax${p?.wax} obj="${o?.objective}" story=${JSON.stringify(o?.story)} deaths=${st.deaths}`);
    return o;
  }
  /** walk to an entity and talk */
  async function talkTo(def: string, wallMs = 25000) {
    const t0 = Date.now(); let started = false;
    while (Date.now() - t0 < wallMs) {
      const o = await g('g.observe()');
      if (o.phase !== 'playing') { started = true; await nonplay(o); continue; }
      if (started) return true;
      const e = (o.entities || []).find((x: any) => x.def === def); if (!e) return false;
      const pr = (o.interact || []).find((x: any) => Math.hypot(x.dx - e.dx, x.dy - e.dy) < 0.8);
      if (pr) { await g(`g.press('Interact',300)`); continue; }
      await nav(o, e);
    }
    return started;
  }
  return { s, g, shot, run, talkTo, ui, st, nonplay, nav, say };
}
