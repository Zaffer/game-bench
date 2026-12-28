import type { Game } from "./game";
import type { UI } from "./ui";

export interface AgentAction {
  moveX?: number;
  moveZ?: number;
  aimX?: number;
  aimZ?: number;
  fire?: boolean;
  dash?: boolean;
  grenade?: boolean;
  reload?: boolean;
  swap?: boolean;
}

export function installAgent(game: Game, ui: UI) {
  const listeners: Array<(r: unknown) => void> = [];
  const api = {
    id: "ironhail",
    ready: true,
    complete: game.progress.campaignComplete,
    getObservation: () => game.observation(),
    setAction: (a: AgentAction) => {
      game.input.agent = { ...a, aimActive: true };
    },
    clearAction: () => {
      game.input.agent = null;
    },
    isComplete: () => api.complete,
    getResult: () => ({
      complete: api.complete,
      victory: game.progress.campaignComplete,
      score: game.score,
      mission: game.missionId,
      wave: game.wave,
    }),
    onComplete: (fn: (r: unknown) => void) => {
      listeners.push(fn);
    },
    startCampaign: () => {
      ui.briefId = Math.min(game.progress.unlockedMission, 5);
      ui.deploy();
    },
    startSurvival: () => ui.startSurvival(),
  };

  const finish = () => {
    if (api.complete) return;
    api.complete = true;
    const result = api.getResult();
    window.dispatchEvent(new CustomEvent("ironhail:complete", { detail: result }));
    for (const fn of listeners) fn(result);
  };

  const prev = game.onCampaignComplete;
  game.onCampaignComplete = () => {
    prev?.();
    finish();
  };

  (window as unknown as { ironhail: typeof api }).ironhail = api;
}
