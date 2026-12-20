// Initialises every gameplay module on top of the engine services. Integrator-owned.
// Order matters: data/registries first, then world, then story, then UI screens.
import { G } from '../core/game';
import { initProgress } from '../progress/index';
import { initAI } from '../ai/index';
import { initBosses } from '../bosses/index';
import { initWorld } from '../world/runtime';
import { initStoryRuntime } from '../story/runtime/index';
import { initHome } from '../home/index';
import { initJournal } from '../ui/journal/index';
import { initCards } from '../cards/index';
import { initNet } from '../net/index';
import { initPets } from '../pets/index';
import { initPit } from '../pit/index';
import { initEndgame } from '../endgame/index';
import { initCalm } from '../calm/index';

const STEPS: [string, () => void][] = [
  ['progress', initProgress], ['ai', initAI], ['bosses', initBosses], ['world', initWorld], ['story', initStoryRuntime],
  ['home', initHome], ['pets', initPets], ['pit', initPit], ['endgame', initEndgame], ['calm', initCalm], ['journal', initJournal], ['cards', initCards], ['net', initNet],
];
export function initGameSystems(): void {
  for (const [name, fn] of STEPS) {
    try { fn(); } catch (e) { console.error('[gloamwick] init failed: ' + name, e); }
  }
  if (G.dev) console.log('[gloamwick] systems ready');
}
