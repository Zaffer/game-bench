// Bosses: boss_choirmaster, boss_glimmerhart, boss_brannoch, boss_hollow_maw, boss_maren, boss_undertow.
// Framework in core.ts, the fights in kits.ts. API on G.bosses; events bossStart / bossPhase / bossDead.
import { G } from '../core/game';
import { SIM_DT, type Entity } from '../core/types';
import { bossTick, startBoss, spawnBoss, findBoss, activeBoss, resetBosses, setDormant, makeWarden, visibleHazards, type BossesApi } from './core';
import { hartCalm } from './kits';

export { startBoss, spawnBoss, resetBosses, setDormant, makeWarden, hartCalm };
export type { BossesApi, BossState } from './core';

let inited = false;
export function initBosses(): void {
  if (inited) return; inited = true;
  const api: BossesApi = {
    spawn: spawnBoss, start: startBoss, entity: findBoss, active: activeBoss,
    isDead: (id: string) => !!G.flags['boss:' + id.replace(/^boss[_:]/, '')],
    hartCalm: (e?: Entity) => hartCalm(e), setDormant, makeWarden, reset: resetBosses, hazards: visibleHazards,
  };
  G.bosses = api;
  // run after every fixed step (hazards, specials, phases, bar)
  const sim = G.sim, step = sim.step.bind(sim);
  sim.step = () => { step(); if (sim.started && !G.time.paused) bossTick(SIM_DT); };
  // a 'bossStart' for a boss that is not fighting yet is a wake request (story / world runtime)
  G.events.on('bossStart', ({ bossId }) => { startBoss(bossId); });
  G.events.on('partyWipe', () => resetBosses());
  G.events.on('respawn', () => resetBosses());
  G.events.on('areaChange', () => resetBosses());
  G.events.on('newGame', () => resetBosses());
}
