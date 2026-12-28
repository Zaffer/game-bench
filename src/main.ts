import './ui/styles.css';
import { AgentBridge } from './agent/agentApi';
import { GameEngine } from './game/gameEngine';
import { UiManager } from './ui/uiManager';

async function bootstrap(): Promise<void> {
  const canvasHost = document.getElementById('canvas-host');
  const uiRoot = document.getElementById('ui-root');
  if (!canvasHost || !uiRoot) {
    throw new Error('Missing #canvas-host or #ui-root');
  }

  const engine = new GameEngine(canvasHost);
  const ui = new UiManager(uiRoot, engine);
  const agent = new AgentBridge(engine, () => ui.currentScreen);

  engine.onHudUpdate = (snap) => ui.updateHud(snap);
  engine.onPhaseChange = (phase) => {
    ui.onPhaseChange(phase);
    agent.syncPhase(phase);
  };
  engine.onPauseToggle = () => engine.togglePause();
  engine.onMissionComplete = (report) => agent.notifyComplete(report);
  engine.onMenuNav = (ev) => ui.handleMenuNav(ev);
  engine.input.onFullscreenHotkey = () => ui.toggleFullscreen();

  window.addEventListener('resize', () => engine.handleResize());
  window.addEventListener('orientationchange', () => {
    window.setTimeout(() => engine.handleResize(), 120);
  });

  await engine.boot();
  ui.renderMenu();
}

bootstrap().catch((err) => {
  console.error('[IRON SPEARHEAD] Fatal boot error:', err);
  const uiRoot = document.getElementById('ui-root');
  if (uiRoot) {
    uiRoot.innerHTML = `
      <div class="menu-backdrop ui-interactive">
        <div class="menu-card compact">
          <div class="brand-kicker" style="color:#ff5d52">SYSTEM FAULT</div>
          <h2>ENGINE INITIALIZATION ERROR</h2>
          <p style="color:#b8c8d8;font-size:0.9em;">${String(err)}</p>
          <button class="btn danger" onclick="window.location.href='/'">EXIT TO ROOT "/"</button>
        </div>
      </div>
    `;
  }
});
