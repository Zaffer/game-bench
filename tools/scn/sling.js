// Hand-played sling test through the agent API: tether a rock, swing it, release when it flies toward an enemy.
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('click', 'BRIDGE'); await sleep(600); await bp('click', 'LAUNCH'); await sleep(3000);
  let o = await bp('state'), throws = 0, shots = 0;
  for (let i = 0; i < 900 && throws < 8; i++) {
    if (o.scene !== 'play') break;
    if (o.mission.cutscene) { o = await bp('act', { ms: 800 }); continue; }
    const p = o.player, en = (o.enemies || []).filter((e) => e.dist < 45);
    if (!en.length) { o = await bp('act', { moveTo: o.objectiveTarget ? o.objectiveTarget.id : null, stopAt: 20, tether: false, fire: false, ms: 200 }); continue; }
    const tg = en[0];
    if (!p.tether) { const r = (o.rocks || []).filter((r) => r.r >= 1 && r.r < 3.2 && r.dist < 14)[0]; if (!r) { const far = (o.rocks || []).filter((r) => r.r >= 1 && r.r < 3.2)[0]; o = await bp('act', { moveTo: far ? far.id : tg.id, stopAt: 8, tether: false, fire: true, aimAt: tg.id, ms: 150 }); continue; } o = await bp('act', { aimAt: r.id, moveTo: r.id, stopAt: 7, tether: true, fire: false, ms: 150 }); continue; }
    if (p.tether.kind !== 'rock') { o = await bp('act', { tether: false, ms: 60 }); continue; }
    const rock = (o.rocks || []).find((r) => r.id === p.tether.id);
    // swing: fly a circle around the enemy-ward tangent
    const a = Math.atan2(tg.y - p.y, tg.x - p.x) + 1.2; 
    let rel = false; if (rock) { const sp = Math.hypot(rock.vx, rock.vy); const ang = Math.atan2(rock.vy, rock.vx), to = Math.atan2(tg.y - rock.y, tg.x - rock.x); let d = Math.abs(((ang - to + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (sp > 10 && d < 0.3) rel = true; }
    if (rel) { const k0 = o.mission.timesDowned; o = await bp('act', { tether: false, ms: 50 }); throws++; if (shots < 3) { await sleep(120); await shot('sling_' + shots++); } for (let k = 0; k < 6; k++) o = await bp('act', { move: [0, 0], ms: 150 }); log(`throw ${throws}: enemies ${o.enemyCount}, comms ${JSON.stringify((o.comms || []).slice(-1))}`); continue; }
    o = await bp('act', { move: [Math.cos(a), Math.sin(a)], aimAt: tg.id, tether: true, fire: false, ms: 90 });
  }
  log('done', o.scene, JSON.stringify(o.mission && { t: o.mission.time, obj: o.mission.objective }), 'enemies', o.enemyCount);
};
