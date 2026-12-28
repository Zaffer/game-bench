import { AudioBus } from "./audio";
import { Game } from "./game";
import { UI } from "./ui";
import { installAgent } from "./agent";
import { loadSettings } from "./save";

async function boot() {
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  const audio = new AudioBus();
  const settings = loadSettings();
  audio.apply(settings);
  const game = new Game(canvas, audio);
  const ui = new UI(game);
  game.applySettings(settings);

  game.onMissionEnd = (victory) => ui.onMissionEnd(victory);
  game.onCampaignComplete = () => ui.onCampaignComplete();

  const unlock = () => {
    audio.unlock().then(() => {
      if (!game.inMission) audio.playMusic("menu");
    });
  };
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });

  try {
    await game.init((t, msg) => ui.setBoot(t, msg));
  } catch (err) {
    ui.setBoot(1, "FAILED TO INITIALIZE — NEED CHROME WITH WEBGL2/WEBGPU");
    console.error(err);
    return;
  }

  installAgent(game, ui);
  ui.show("title");

  let lastPause = false;
  const loop = () => {
    const dt = Math.min(0.05, game.clock.getDelta());
    game.update(dt);
    ui.tick(dt);
    if (game.paused !== lastPause) {
      ui.onPauseChanged(game.paused);
      lastPause = game.paused;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

boot();
