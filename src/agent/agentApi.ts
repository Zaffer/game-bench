import type { DifficultyId } from '../config/constants';
import { OPERATIONS, type OperationId } from '../config/operations';
import type { WeaponId } from '../config/weapons';
import type { AgentInputOverride } from '../engine/input';
import type { CompletionReport, GameEngine, GamePhase } from '../game/gameEngine';

export interface FairAgentApi {
  readonly gameId: string;
  getState: () => ReturnType<GameEngine['getObservableAgentState']>;
  setInput: (input: AgentInputOverride) => void;
  clearInput: () => void;
  startOperation: (opId?: OperationId, difficulty?: DifficultyId) => boolean;
  unlockWeapon: (weaponId: WeaponId) => boolean;
  upgradeWeapon: (weaponId: WeaponId) => boolean;
  equipWeapon: (slot: 0 | 1, weaponId: WeaponId) => boolean;
  setPaused: (paused: boolean) => void;
  returnToMenu: () => void;
  onComplete: (cb: (report: CompletionReport) => void) => () => void;
  getLastCompletionReport: () => CompletionReport | null;
}

declare global {
  interface Window {
    IRON_SPEARHEAD_AGENT?: FairAgentApi;
  }
}

export class AgentBridge {
  private engine: GameEngine;
  private getMenuScreen: () => string | null;
  private completeListeners = new Set<(report: CompletionReport) => void>();
  private statusEl: HTMLElement | null;

  constructor(engine: GameEngine, getMenuScreen: () => string | null) {
    this.engine = engine;
    this.getMenuScreen = getMenuScreen;
    this.statusEl = document.getElementById('agent-game-status');
    this.installGlobalApi();
  }

  private installGlobalApi(): void {
    const api: FairAgentApi = {
      gameId: 'iron-spearhead',
      getState: () => this.engine.getObservableAgentState(this.getMenuScreen()),
      setInput: (input: AgentInputOverride) => {
        if (!input || typeof input !== 'object') return;
        this.engine.setAgentInput(input);
      },
      clearInput: () => {
        this.engine.setAgentInput(null);
      },
      startOperation: (opId: OperationId = 'dustbreak', difficulty?: DifficultyId) => {
        if (!OPERATIONS[opId]) return false;
        this.engine.startOperation(opId, difficulty);
        return true;
      },
      unlockWeapon: (weaponId: WeaponId) => this.engine.unlockWeaponFair(weaponId),
      upgradeWeapon: (weaponId: WeaponId) => this.engine.upgradeWeaponFair(weaponId),
      equipWeapon: (slot: 0 | 1, weaponId: WeaponId) => this.engine.equipWeaponFair(slot, weaponId),
      setPaused: (paused: boolean) => {
        this.engine.togglePause(paused);
      },
      returnToMenu: () => {
        this.engine.returnToMenu();
      },
      onComplete: (cb: (report: CompletionReport) => void) => {
        this.completeListeners.add(cb);
        return () => this.completeListeners.delete(cb);
      },
      getLastCompletionReport: () => this.engine.lastCompletionReport,
    };

    Object.freeze(api);
    window.IRON_SPEARHEAD_AGENT = api;
  }

  public syncPhase(phase: GamePhase): void {
    if (!this.statusEl) return;
    if (phase === 'victory' || phase === 'gameover') {
      this.statusEl.dataset.status = 'complete';
      this.statusEl.dataset.outcome = phase;
    } else {
      this.statusEl.dataset.status = phase;
      this.statusEl.dataset.outcome = 'none';
      this.statusEl.textContent = '';
    }
  }

  public notifyComplete(report: CompletionReport): void {
    if (this.statusEl) {
      this.statusEl.dataset.status = 'complete';
      this.statusEl.dataset.outcome = report.outcome;
      this.statusEl.dataset.score = String(report.score);
      this.statusEl.textContent = JSON.stringify(report);
    }

    for (const cb of this.completeListeners) {
      try {
        cb(report);
      } catch {
        // ignore listener exception
      }
    }

    window.dispatchEvent(
      new CustomEvent<CompletionReport>('iron-spearhead:complete', {
        detail: report,
      })
    );
  }
}
