// Plays the game through the same control struct a human fills in. Injected into the page by the test tools.
export function installBot(opts = {}) {
  const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
  const G = () => window.__app.game;
  window.__bot = { t: 0, log: [], stuck: 0, lx: 0, lz: 0 };
  const bot = (p, c, dt) => {
    const g = G(), S = window.__bot; S.t += dt; c.aim = 'stick'; c.mx = c.my = 0; c.fire = false; c.pause = false; if (p.dead) return; const w = g.world;
    let t = null, bd = 1e9; for (const e of g.enemies) { if (!e.alive || e.noTarget || e.proof) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d > 24 || !g.onScreen(e.x, e.z, -0.5) || !w.los(p.x, p.z, e.x, e.z)) continue; const s = d + (e.R?.shield ? 6 : 0); if (s < bd) { bd = s; t = e; } }
    const m = g.runner.marker(); const o = g.runner.obj; let obT = null; if (o?.kind === 'destroy' && !o.marker && m && Math.hypot(m.x - p.x, m.z - p.z) < 14) obT = m;
    const tg = t ?? obT; if (tg) { const lead = t ? Math.min(0.5, bd / 80) : 0, a = Math.atan2(tg.x + (tg.vx ?? 0) * lead - p.x, tg.z + (tg.vz ?? 0) * lead - p.z) + Math.sin(S.t * 3) * 0.02; c.ax = Math.sin(a); c.ay = Math.cos(a); c.fire = Math.abs(wrap(a - p.aim)) < 0.2; } else if (m) { const a = Math.atan2(m.x - p.x, m.z - p.z); c.ax = Math.sin(a) * 0.5; c.ay = Math.cos(a) * 0.5; }
    if (p.gun.mag === 0 && p.reloadT < 0) c.reload = true; if (p.reloadT >= 0 && !p.gun.w.shells) { const [a, b] = p.window(); if (p.reloadT > a + 0.02 && p.reloadT < b && !S.pr) { c.reload = true; S.pr = 1; } } else S.pr = 0;
    // movement: path to the objective, sidestep in contact, roll out of telegraphs
    let danger = null; for (const s of g.support.shells) if (s.team === 1 && Math.hypot(s.x - p.x, s.z - p.z) < s.r + 0.8) danger = s; for (const n of g.combat.nades) if (n.team === 1 && Math.hypot((n.tx ?? n.x) - p.x, (n.tz ?? n.z) - p.z) < n.r + 0.8) danger = { x: n.tx ?? n.x, z: n.tz ?? n.z };
    if (danger) { const a = Math.atan2(p.x - danger.x, p.z - danger.z) + 0.3; c.mx = Math.sin(a); c.my = Math.cos(a); c.roll = p.rollCd <= 0; return; }
    for (const b of g.combat.bullets) if (b.team === 1 && p.rollCd <= 0) { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < 3 && Math.random() < 0.08) { c.roll = true; } }
    const inHold = o?.kind === 'hold' && Math.hypot(o.at[0] - p.x, o.at[1] - p.z) < o.r * 0.7; const near = m ? Math.hypot(m.x - p.x, m.z - p.z) : 0;
    if (t && bd < 13 && !opts.rush) { const a = Math.atan2(p.x - t.x, p.z - t.z) + 1.3 * Math.sign(Math.sin(S.t * 0.8)); const k = bd < 6 ? -0.6 : 0; c.mx = Math.sin(a + k); c.my = Math.cos(a + k); } else if (m && !inHold && !(o?.kind === 'destroy' && obT && near < 8)) { S.pt = (S.pt ?? 0) - dt; if (S.pt < 0 || !S.path?.length) { S.pt = 1; S.path = w.path(p.x, p.z, m.x, m.z, 30000) ?? []; } const q = S.path[0]; if (q) { const d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d < 1.1) S.path.shift(); c.mx = (q[0] - p.x) / (d || 1); c.my = (q[1] - p.z) / (d || 1); S.wt = (S.wt ?? 0) + dt; if (S.wt > 1) { S.jam = Math.hypot(p.x - (S.wx ?? 1e9), p.z - (S.wz ?? 1e9)) < 0.6 ? 0.7 : 0; S.wx = p.x; S.wz = p.z; S.wt = 0; } if (S.jam > 0) { S.jam -= dt; [c.mx, c.my] = [c.my, -c.mx]; } } }
    if ((o?.kind === 'use' || (o?.kind === 'destroy' && o.marker && m)) && near < 2) { c.use = true; c.mx = c.my = 0; } for (const it of g.drops.items) if (it.type === 'gun' && !p.vehicle && !p.guns[1] && Math.hypot(it.x - p.x, it.z - p.z) < 1.6) c.usePress = true; for (const v of g.vehicles) if (!v.driver && Math.hypot(v.x - p.x, v.z - p.z) < 3.4) c.usePress = true;
    // step off a live line, and wait at the edge of it
    for (const tr of [g.trains, g.enemies.find((e) => e.role === 'mare')]) { const q = tr?.c; if (!q || (q.speed < 1 && !(tr.warn > 0))) continue; const dz = p.z - q.z; if (Math.abs(dz) < 3.2) { c.my = dz >= 0 ? 1 : -1; c.mx = 0; if (Math.abs(dz) < 2 && p.rollCd <= 0) c.roll = true; } else if (Math.abs(dz) < 4.6 && Math.sign(c.my) === -Math.sign(dz)) c.my = 0; }
    // frags and support on clusters
    if (t && !t.air) { let n = 0; for (const e of g.enemies) if (e.alive && Math.hypot(e.x - t.x, e.z - t.z) < 5) n += e.isVehicle ? 3 : 1; S.fr = (S.fr ?? 0) - dt; if (n >= 3 && bd < 14 && p.frags > 0 && S.fr < 0) { S.fr = 5; S.hold = 0.3; } S.sp = (S.sp ?? 0) - dt; if (n >= 3 && p.charge > 56 && S.sp < 0) { S.sp = 9; S.sh = 0.35; p.sup = p.hp < 40 ? 3 : (S.k = ((S.k ?? 0) + 1) % 3); } }
    if (S.hold > 0) { S.hold -= dt; c.grenade = S.hold > 0; c.fire = false; c.ax *= Math.min(1, (bd - 3) / 11); c.ay *= Math.min(1, (bd - 3) / 11); } if (S.sh > 0) { S.sh -= dt; c.support = S.sh > 0; }
    if (p.guns[1] && p.guns[1].mag > 0 && p.cur === 0 && t && (t.isVehicle || bd < 12) && Math.random() < 0.01) c.swap = true;
    if (p.vehicle && t) { c.grenade = !t.isVehicle; }
  };
  const hook = () => { const g = G(); if (g && g.players?.length && g.bot !== bot) g.bot = bot; requestAnimationFrame(hook); }; hook();
}
