// Dev build: an honest boss bot. No god mode, plausible kindlings, reads only what is on screen (positions, wind-up poses,
// ground telegraphs, the "Shrouded" bar text, brazier flames) and answers by walking out, dodging late, punishing recoveries.
// usage: bun tests/play/bossbot.ts [boss,boss..|all] [runs=2] [nododge]      env BOT_DIR=.cache/dev-encounter
import { openGame } from '../harness';
const DIR = process.env.BOT_DIR || '.cache/dev-encounter';
const arg = process.argv[2] || 'all', RUNS = +(process.argv[3] || 2), NODODGE = process.argv.includes('nododge');
// kindlings a player would plausibly hold when they reach each fight (free lamp kindlings + what the road's wax buys)
const PLAN: Record<string, { area: string; lvl: number }> = {
  choirmaster: { area: 'chapel', lvl: 3 }, glimmerhart: { area: 'vale', lvl: 5 }, brannoch: { area: 'vale', lvl: 5 },
  hollow_maw: { area: 'vale', lvl: 7 }, maren: { area: 'beacon', lvl: 10 }, undertow: { area: 'beacon', lvl: 11 },
};
const ALLIES = (process.env.BOT_ALLIES || '').split(',').filter(Boolean);     // e.g. BOT_ALLIES=ally_odile,ally_marta,ally_hart
const ids = arg === 'all' ? Object.keys(PLAN) : arg.split(',');

// ---- runs inside the page: one decision every 100 ms of game time
const BOT = `window.__bot = async function(bossId, maxS, dodge) {
  const A = window.gloamwick, G = window.__dbg.G, p = G.players[0];
  const st = { out: 'timeout', t: 0, dmg: 0, flasks: 0, dodges: 0, swings: 0, phase: 1, shroud: 0, specials: {}, minHp: p.hp, hp0: 0, bossHp: 0, lit: 0 };
  const boss = () => G.area.entities.find(e => e.def === 'boss_' + bossId && !e.remove);
  let b = boss(); if (!b) { st.out = 'no boss'; return st; }
  st.hp0 = b.maxHp; let last = p.hp, t0 = G.time.now, fl0 = p.player.flask, busy = 0;
  const inHaz = (h, x, y, pad) => {
    const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy);
    if (h.shape === 'circle') return d <= h.r + pad;
    if (h.shape === 'ring') return d <= h.r + pad && d >= h.r2 - pad;
    const a = Math.atan2(dy, dx); let da = a - h.angle; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    if (h.shape === 'cone') return d <= h.r + pad && Math.abs(da) <= h.arc / 2 + 0.25;
    const along = d * Math.cos(da), side = Math.abs(d * Math.sin(da));
    return along > -pad && along < h.len + pad && side < h.width / 2 + 0.3 + pad;
  };
  const safe = (x, y, hz) => { for (const h of hz) if (inHaz(h, x, y, 0.35)) return false; return G.sim.los(p.x, p.y, x, y); };
  while (G.time.now - t0 < maxS) {
    const o = A.observe();
    if (o.phase === 'dialog') { await A.ui.actions(['confirm']); continue; }
    if (o.phase === 'menu') { await A.ui.actions(['cancel']); continue; }
    if (o.phase !== 'playing') { st.out = 'player ' + o.phase; break; }
    b = boss();
    if (!b || b.dead || (b.boss && b.boss.done)) { st.out = 'win'; break; }
    if (p.hp < last) st.dmg += last - p.hp; last = p.hp; st.minHp = Math.min(st.minHp, p.hp);
    const bs = b.boss, m = b.mob; st.phase = Math.max(st.phase, bs.phase); st.bossHp = Math.round(b.hp);
    if (bs.sp) st.specials[bs.sp.kind] = 1; if (m.atk) st.specials[m.atk.id] = 1; if (bs.shroud) st.shroud++;
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const hz = G.bosses.hazards();
    const act = (inp, ms) => A.act(Object.assign({ noInterrupt: true }, inp), ms || 100);
    // -- 1. ground telegraphs: walk to the nearest clean spot, dodge only if it is about to land
    let threat = null;
    if (dodge) for (const h of hz) if (inHaz(h, p.x, p.y, 0.3) && (!threat || h.t < threat.t)) threat = h;
    if (threat) {
      let best = null, bd = 1e9;
      for (let r = 1; r <= 5 && !best; r += 1) for (let k = 0; k < 12; k++) {
        const a = k * Math.PI / 6, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
        if (!safe(x, y, hz)) continue;
        const sc = Math.hypot(x - b.x, y - b.y); if (sc < bd) { bd = sc; best = [x - p.x, y - p.y]; }
      }
      const v = best || [-ux, -uy];
      if (threat.t < 0.28 && p.player.stamina > 20) { st.dodges++; await act({ toward: { dx: v[0], dy: v[1] }, press: ['Dodge'] }, 300); }
      else await act({ toward: { dx: v[0], dy: v[1] } }, 100);
      continue;
    }
    // -- 2. anything winding up a swing that can reach: dodge through the last 0.2 s, sideways for charges
    let wind = null, projNear = null;
    for (const e of G.area.entities) {
      if (e.dead || e.remove) continue;
      if (e.proj && e.team !== p.team) { const pd = Math.hypot(e.x - p.x, e.y - p.y); if (pd < 2.6 && (e.vx * (p.x - e.x) + e.vy * (p.y - e.y)) > 0) projNear = e; continue; }
      const mm = e.mob; if (!mm || !mm.atk || mm.phase !== 0 || e.team === p.team || !(mm.atk.damage > 0) || mm.atk.shape === 'shot') continue;
      const ed = Math.hypot(e.x - p.x, e.y - p.y), reach = (mm.atk.range || 1.5) + (mm.atk.lunge || 0) + e.radius + 0.7;
      if (ed > reach) continue;
      const left = mm.atk.telegraph - mm.pt; if (!wind || left < wind.left) wind = { e, left, line: mm.atk.shape === 'line' };
    }
    if (dodge && projNear && p.player.stamina > 20) { st.dodges++; await act({ toward: { dx: -projNear.vy, dy: projNear.vx }, press: ['Dodge'] }, 300); continue; }
    if (dodge && wind) {
      const ex = wind.e.x - p.x, ey = wind.e.y - p.y, el = Math.hypot(ex, ey) || 1;
      if (wind.left < 0.2 && p.player.stamina > 20) { st.dodges++; const v = wind.line ? [-ey / el, ex / el] : [-ex / el, -ey / el]; await act({ toward: { dx: v[0], dy: v[1] }, press: ['Dodge'] }, 300); continue; }
      if (wind.left < 0.55 && !bs.shroud) { await act(wind.line ? { toward: { dx: -ey, dy: ex } } : { toward: { dx: -ex, dy: -ey } }, 100); continue; }
    }
    // -- 3. heal when it is quiet
    if (p.player.flask > 0 && ((p.hp < p.maxHp * 0.5 && !wind && (d > 3.2 || b.stagger > 0 || (m.atk && m.phase === 2))) || (p.hp < p.maxHp * 0.3 && (!wind || wind.left > 0.6)))) { st.flasks = fl0 - p.player.flask + 1; await act({ toward: { dx: -ux, dy: -uy }, press: ['Flask'] }, 750); continue; }
    // -- 4. the bar says "Shrouded": bring it to a flame, or light one
    {
      const brs = G.area.entities.filter(e => e.interact && e.interact.kind === 'brazier' && /^(crypt|beacon)_brazier_/.test(e.tag || '') && Math.hypot(e.x - b.x, e.y - b.y) < 22);
      const nLit = brs.filter(z => z.interact.data.lit).length;
      let tgt = null, td = 1e9; for (const z of brs) { if (z.interact.data.lit) continue; const zd = Math.hypot(z.x - p.x, z.y - p.y); if (zd < td) { td = zd; tgt = z; } }
      // shrouded: run for the nearest unlit brazier. The Undertow snuffs them, so keep a spare burning when one is close by.
      if (tgt && (bs.shroud || (bossId === 'undertow' && nLit < 3 && td < 7 && !m.atk))) {
        const zx = tgt.x - p.x, zy = tgt.y - p.y, zd = td;
        const prompt = (o.interact || o.prompts || []).some(q => /light|kindle/i.test(q.text || ''));
        if (prompt && zd < 2.2) { st.lit++; await act({ aimAt: { dx: zx, dy: zy }, press: ['Interact'] }, 300); continue; }
        await act({ toward: { dx: zx, dy: zy } }, 100); continue;
      }
    }
    // -- 5. small adds in the way die first; otherwise close and swing
    let tx = dx, ty = dy, td2 = d, tr = b.radius;
    for (const e of G.area.entities) if (e.mob && !e.dead && e !== b && e.team !== p.team && !e.hidden) { const ed = Math.hypot(e.x - p.x, e.y - p.y); if (ed < 2.2 && ed < td2) { tx = e.x - p.x; ty = e.y - p.y; td2 = ed; tr = e.radius; } }
    if (b.hidden && td2 === d) { await act({ toward: { dx: -uy, dy: ux } }, 100); continue; }      // burrowed: keep moving
    if (td2 > 1.35 + tr) { await act({ toward: { dx: tx, dy: ty } }, 100); continue; }
    st.swings++; await act({ aimAt: { dx: tx, dy: ty }, press: [b.stagger > 0.6 && td2 === d ? 'Heavy' : 'Attack'] }, 180);
  }
  st.t = +(G.time.now - t0).toFixed(1); st.dmg = Math.round(st.dmg); st.minHp = Math.round(st.minHp); st.flasks = fl0 - p.player.flask; st.specials = Object.keys(st.specials).join(',');
  st.brz = G.area.entities.filter(e => e.interact && e.interact.kind === 'brazier' && /^(crypt|beacon)_brazier_/.test(e.tag || '')).map(e => (e.interact.data.lit ? 'L' : 'u') + Math.round(Math.hypot(e.x - b.x, e.y - b.y))).join(' '); st.maxHp = p.maxHp; st.maxFlask = p.player.maxFlask;
  return st;
}`;

const rows: string[] = [];
for (const id of ids) {
  const plan = PLAN[id]; if (!plan) continue;
  for (let run = 0; run < RUNS; run++) {
    const s = await openGame({ dir: DIR, query: 'agent=1', viewport: { width: 1280, height: 720 } });
    const A = <T>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick, D=window.__dbg, G=D.G; ${code} })()`);
    const settle = async (n = 10) => { for (let i = 0; i < n; i++) { const o = await A<any>(`return A.observe()`); if (o.phase === 'dialog') await A(`await A.ui.actions(['confirm'])`); else if (o.phase === 'menu') await A(`await A.ui.actions(['cancel'])`); else await A(`await A.advance(200)`); } };
    try {
      await s.sleep(800); await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(2500)`); await settle(14);
      await s.eval(BOT);
      await A(`G.progress.grantKindling(${plan.lvl}); const S=['vigor','edge','breath','vigor','edge','glow']; for (let i=0;i<${plan.lvl};i++) G.progress.kindle(G.players[0], S[i%S.length]); const p=G.players[0]; p.hp=p.maxHp; p.player.flask=p.player.maxFlask;`);
      if (plan.area !== 'vale') { await A(`await G.world.travel('${plan.area}')`); await A(`await A.advance(600)`); await settle(8); }
      if (id === 'undertow') await A(`const h=G.world.object('beacon_hearth'); D.tp(h.obj.x, h.obj.y+6); await A.advance(600); for (const k of (process_allies)) G.setFlag(k, 1); const e=G.bosses.spawn('undertow', h.obj.x, h.obj.y+2, {force:true}); await A.advance(400); G.bosses.start(e); await A.advance(1500);`.replace('process_allies', JSON.stringify(ALLIES)));
      else if (id === 'choirmaster') await A(`G.setFlag('opening',3); G.setFlag('lead_flame',1); const r=G.world.object('choirmaster_arena'); D.tp(r.obj.x, r.obj.y); await A.advance(2500)`);
      else await A(`let e=G.bosses.entity('${id}'); const p=G.players[0];
        if (!e) { ${id === 'brannoch' ? 'D.tp(186.5,52.5); await A.advance(300);' : ''} e=G.bosses.spawn('${id}', p.x+5, p.y, {force:true}); }
        else { let ok=false; for (const [ox,oy] of [[0,5],[5,0],[-5,0],[0,-5],[4,4],[-4,4]]) if (!ok && G.sim.los(e.x,e.y,e.x+ox,e.y+oy)) { D.tp(e.x+ox,e.y+oy); ok=true; } }
        await A.advance(400); e=G.bosses.entity('${id}'); if (e) { G.bosses.setDormant(e,false); G.bosses.start(e); } await A.advance(1500);`);
      await settle(16);
      await A(`const p=G.players[0]; p.hp=p.maxHp; p.player.flask=p.player.maxFlask;`);
      let r: any = null, total = 0, dmg = 0, minHp = 1e9, flasks = 0, lit = 0, shroud = 0; const saw = new Set<string>();
      for (let k = 0; k < 9; k++) {            // 30 s slices keep each CDP call short
        r = await A<any>(`return await window.__bot('${id}', 30, ${!NODODGE})`); total += r.t; dmg += r.dmg; flasks += r.flasks; lit += r.lit; shroud += r.shroud; for (const k of String(r.specials).split(',')) saw.add(k); minHp = Math.min(minHp, r.minHp);
        if (k === 1) await s.screenshot(`bossbot-${id}`);
        if (r.out !== 'timeout') break;
      }
      const row = `${id} run${run + 1} ${NODODGE ? 'NODODGE ' : ''}lvl${plan.lvl} => ${r.out} | boss ${r.bossHp}/${r.hp0} | ttk ${total.toFixed(0)}s | dmg ${dmg} minHp ${minHp}/${r.maxHp} | flasks ${flasks}/${r.maxFlask} | phase ${r.phase} shroud ${(shroud / 10).toFixed(0)}s lit ${lit} brz[${r.brz}] | saw: ${[...saw].join(',')} | err ${s.errors.length}`;
      console.log(row); rows.push(row);
      if (s.errors.length) console.log('  ERR', s.errors.slice(0, 3).join(' | ').slice(0, 500));
    } catch (err) { console.log(id, 'run', run + 1, 'HARNESS ERROR', String(err).slice(0, 400)); }
    await s.close();
  }
}
console.log('\n=== SUMMARY ===\n' + rows.join('\n'));
process.exit(0);
