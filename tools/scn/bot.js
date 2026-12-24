// Heuristic bot that plays through the agent API exactly as an external agent would (runs inside the page for speed).
export async function runBot(page, { maxSim = 600, tag = '' } = {}) {
  return page.evaluate(async ({ maxSim }) => {
    const bp = window.badPenny; let o = bp.state(); let sim = 0, strafe = 1, strafeT = 0, lastObj = '', log = [], stuckT = 0, lastHull = 0, kickCd = 0;
    const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const t0 = performance.now();
    while (sim < maxSim && performance.now() - t0 < 280000) {
      if (o.scene !== 'play') break;
      const p = o.player, m = o.mission; if (!p) break;
      if (m.objective !== lastObj) { lastObj = m.objective; log.push(`[${Math.round(m.time)}s] OBJ: ${m.objective} | hull ${p.hull}/${p.hullMax}`); }
      if (m.choiceOpen) { bp.click(0); o = await bp.act({ ms: 100 }); continue; }
      const cmd = { ms: 120, fire: false, tether: !!p.tether, alt: false };
      const en = o.enemies || [];
      const prio = (e) => (e.kind === 'shieldgen' ? -60 : e.kind === 'notary' ? -25 : e.kind === 'lien' ? -12 : e.kind === 'welder' ? -8 : e.kind === 'frigate' && e.immune ? 80 : e.kind === 'turret' ? -3 : 0) + e.dist;
      const tgt = en.slice().sort((a, b) => prio(a) - prio(b))[0];
      const towKinds = ['blackbox', 'cell', 'cargo'];
      const ot = o.objectiveTarget;
      const carrying = p.tether && towKinds.includes(p.tether.kind);
      let dest = null, stopAt = 2;
      // where do towed things go?
      if (carrying) {
        if (p.tether.kind === 'cell') { const py = (o.props || []).filter((q) => q.kind === 'pylon' && q.active === false).sort((a, b) => a.dist - b.dist)[0]; if (py) { dest = py; stopAt = 1; } }
        else if (p.tether.kind === 'cargo') { dest = { x: -60, y: 0 }; stopAt = 1; }
        else if (ot && ot.kind === 'penny') { dest = ot; stopAt = 19; }
      }
      if (!carrying && !dest) { const loose = (o.props || []).filter((q) => towKinds.includes(q.kind) && !q.tethered).sort((a, b) => a.dist - b.dist)[0]; if (loose && /tow|tether|cell|crate|fragment|black box|grab|pod|rip/i.test(m.objective) && (!(tgt && tgt.dist < 20) || /pod|rip/i.test(m.objective))) { dest = loose; stopAt = 6; cmd.aimAt = loose.id; if (loose.dist < 11) cmd.tether = true; } }
      if (!dest && ot) {
        if (towKinds.includes(ot.kind) && !p.tether) { dest = ot; stopAt = 6; cmd.aimAt = ot.id; if (ot.dist < 11) cmd.tether = true; }
        else if (!towKinds.includes(ot.kind)) { dest = ot; stopAt = ot.kind === 'penny' ? 19 : ot.kind === 'wreck' ? 14 : 6; }
      }
      if (tgt && tgt.dist < 60 && !(carrying && tgt.dist > 26)) {
        // lead the shot
        const bs = 62, tt = tgt.dist / bs; cmd.aimAt = { x: tgt.x + tgt.vx * tt, y: tgt.y + tgt.vy * tt };
        cmd.fire = tgt.dist < 34 && !p.overheated && p.heat < p.heatCap - 12;
        if (p.secondary) cmd.alt = tgt.dist < 30 && p.heat < p.heatCap * 0.6;
        if ((p.heat > p.heatCap * 0.72 && en.some((e) => e.dist < 9)) || p.heat > p.heatCap * 0.9) cmd.vent = true;
        if (!carrying) {
          strafeT -= 0.12; if (strafeT <= 0) { strafeT = 1.5 + Math.random() * 2; strafe = Math.random() < 0.5 ? 1 : -1; }
          let want = tgt.kind === 'auditor' ? 9 : tgt.kind === 'matriarch' ? 13 : tgt.kind === 'frigate' || tgt.kind === 'turret' || tgt.kind === 'shieldgen' ? 15 : tgt.kind === 'echo' ? 15 : 12;
          const dx = tgt.x - p.x, dy = tgt.y - p.y, d = tgt.dist || 1; let mx = 0, my = 0;
          if (tgt.kind === 'matriarch') { // get behind her
            const f = (tgt.facingDeg * Math.PI) / 180; const bx = tgt.x - Math.cos(f) * 12, by = tgt.y - Math.sin(f) * 12; const ex = bx - p.x, ey = by - p.y, el = Math.hypot(ex, ey) || 1;
            // circle around rather than through
            const tang = strafe; mx = ex / el + (-dy / d) * tang * 0.9; my = ey / el + (dx / d) * tang * 0.9; if (d < 9) { mx -= dx / d * 2; my -= dy / d * 2; }
          } else {
            const radial = d > want + 3 ? 1 : d < want - 3 ? -1 : 0;
            mx = (dx / d) * radial + (-dy / d) * strafe * 0.85; my = (dy / d) * radial + (dx / d) * strafe * 0.85;
          }
          // stay in bounds
          const bd = Math.hypot(p.x, p.y); if (bd > m.bound - 14) { mx -= (p.x / bd) * 2; my -= (p.y / bd) * 2; }
          // nudge away from rocks
          for (const r of o.rocks || []) if (r.dist < r.r + 3.5) { mx -= ((r.x - p.x) / r.dist) * 1.2; my -= ((r.y - p.y) / r.dist) * 1.2; }
          cmd.move = [mx, my]; cmd.moveTo = null;
        }
      } else if (!cmd.aimAt && dest) cmd.aimAt = { x: dest.x, y: dest.y };
      if (!cmd.move) {
        if (dest) { cmd.moveTo = { x: dest.x, y: dest.y }; cmd.stopAt = stopAt; }
        else if (!tgt) { cmd.move = [0, 0]; cmd.moveTo = null; if (/fire/i.test(m.hint)) cmd.fire = true; if (/fly/i.test(m.hint)) cmd.move = [1, 0.2]; }
      }
      // dodge: a bullet about to hit, or a hint asking for a kick
      kickCd -= 0.12;
      const hot = (o.bullets || []).find((b) => { if (b.dist > 7) return false; const rx = p.x - b.x, ry = p.y - b.y, sp = Math.hypot(b.vx, b.vy) || 1; const pr = (rx * b.vx + ry * b.vy) / sp; return pr > 0 && Math.abs(rx * b.vy - ry * b.vx) / sp < 1.6; });
      if ((hot || /KICK|shake it off|break free/i.test(m.hint) || en.some((e) => e.kind === 'lien' && e.dist < 5) || (o.rocks || []).some((r) => r.incoming && r.dist < 12)) && p.kicks > 0 && kickCd <= 0 && !p.tether) { cmd.kick = true; kickCd = 0.5; }
      if (/YANK/.test(m.hint) && p.tether && p.kicks >= 0 && Math.random() < 0.1) cmd.kick = true;
      if (/SLING/.test(m.hint) && !p.tether && Math.random() < 0.05) { const r = (o.rocks || []).find((r) => r.dist < 13 && r.r < 3); if (r) { cmd.aimAt = r.id; cmd.tether = true; } }
      else if (/SLING/.test(m.hint) && p.tether && p.tether.kind === 'rock' && Math.random() < 0.08) cmd.tether = false;
      if (p.tether && !towKinds.includes(p.tether.kind) && !/SLING|YANK/.test(m.hint)) cmd.tether = false;
      o = await bp.act(cmd); sim += 0.12;
    }
    return { scene: o.scene, sim: Math.round(sim), real: Math.round((performance.now() - t0) / 1000), log, last: { mission: o.mission, player: o.player, enemies: (o.enemies || []).slice(0, 5), comms: o.comms, ui: o.ui } };
  }, { maxSim });
}
