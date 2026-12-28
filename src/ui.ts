import { MISSIONS, WEAPONS, type WeaponId } from "./data";
import type { Game } from "./game";
import { loadProgress, loadSettings, saveProgress, saveSettings, type Settings } from "./save";

type Screen =
  | "boot" | "title" | "main" | "campaign" | "brief" | "loadout" | "survival"
  | "howto" | "settings" | "scores" | "credits" | "pause" | "upgrade" | "result" | "complete";

export class UI {
  screen: Screen = "boot";
  fromPause = false;
  briefId = 1;
  focus = 0;
  lastNav = 0;
  padConfirmWas = false;
  padBackWas = false;
  resultVictory = false;

  constructor(private game: Game) {
    this.bind();
    this.refreshSettingsForm();
  }

  bind() {
    document.querySelectorAll<HTMLElement>("[data-go]").forEach((el) => {
      el.addEventListener("click", () => {
        const go = el.dataset.go as Screen | "settings-pause";
        this.game.audio.play("ui", 0.5);
        if (go === "settings-pause") {
          this.fromPause = true;
          this.show("settings");
        } else this.show(go);
      });
    });
    document.getElementById("btn-fullscreen")!.onclick = () => this.toggleFs();
    document.getElementById("btn-fullscreen-pause")!.onclick = () => this.toggleFs();
    document.getElementById("btn-exit")!.onclick = () => this.exitSite();
    document.getElementById("btn-exit-pause")!.onclick = () => this.exitSite();
    document.getElementById("btn-resume")!.onclick = () => this.resume();
    document.getElementById("btn-restart")!.onclick = () => this.restart();
    document.getElementById("btn-abort")!.onclick = () => this.abort();
    document.getElementById("btn-deploy")!.onclick = () => this.deploy();
    document.getElementById("btn-surv-start")!.onclick = () => this.startSurvival();
    document.getElementById("btn-result-next")!.onclick = () => this.resultNext();
    document.getElementById("screen-title")!.addEventListener("click", () => this.startFromTitle());

    const apply = () => this.readSettings();
    ["set-diff", "set-gfx", "set-vol", "set-music", "set-assist", "set-shake", "set-invy", "set-tv", "set-reduce"].forEach((id) => {
      document.getElementById(id)!.addEventListener("change", apply);
      document.getElementById(id)!.addEventListener("input", apply);
    });
  }

  async toggleFs() {
    this.game.audio.play("click", 0.4);
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      /* browser blocked fullscreen */
    }
  }

  exitSite() {
    window.location.href = "/";
  }

  show(name: Screen) {
    this.screen = name;
    document.querySelectorAll(".screen").forEach((s) => s.classList.add("hidden"));
    document.getElementById(`screen-${name}`)?.classList.remove("hidden");
    if (name === "campaign") this.fillCampaign();
    if (name === "loadout") this.fillLoadout();
    if (name === "scores") this.fillScores();
    if (name === "survival") {
      document.getElementById("surv-best")!.textContent = `Best wave: ${this.game.progress.bestSurvival}`;
    }
    if (name === "settings") {
      this.refreshSettingsForm();
      const back = document.getElementById("btn-settings-back")!;
      back.dataset.go = this.fromPause ? "pause" : "main";
    }
    if (name !== "settings" && name !== "pause") this.fromPause = false;
    this.focus = 0;
    this.highlight();
    if (name === "pause") this.game.showHud(true);
    else this.game.showHud(false);
  }

  hideAll() {
    document.querySelectorAll(".screen").forEach((s) => s.classList.add("hidden"));
    this.screen = "boot";
  }

  startFromTitle() {
    if (this.screen !== "title") return;
    this.game.audio.unlock().then(() => this.game.audio.playMusic("menu"));
    this.game.audio.play("ui", 0.6);
    this.show("main");
  }

  fillCampaign() {
    const list = document.getElementById("mission-list")!;
    list.innerHTML = "";
    const p = this.game.progress;
    for (const m of MISSIONS) {
      const b = document.createElement("button");
      b.className = "mission";
      const locked = m.id > p.unlockedMission;
      const cleared = p.missionsCleared.includes(m.id);
      b.disabled = locked;
      b.innerHTML = `<b>${m.kicker}  ${m.name}</b><br>${locked ? "LOCKED" : cleared ? "CLEARED" : "READY"}`;
      b.onclick = () => {
        if (locked) return;
        this.briefId = m.id;
        document.getElementById("brief-kicker")!.textContent = m.kicker;
        document.getElementById("brief-title")!.textContent = m.name;
        document.getElementById("brief-body")!.textContent = m.brief;
        this.show("brief");
      };
      list.appendChild(b);
    }
  }

  fillLoadout() {
    const list = document.getElementById("loadout-list")!;
    list.innerHTML = "";
    const p = this.game.progress;
    (Object.keys(WEAPONS) as WeaponId[]).forEach((id) => {
      const w = WEAPONS[id];
      const unlocked = p.unlockedWeapons.includes(id);
      const b = document.createElement("button");
      b.className = "mission";
      b.disabled = !unlocked;
      b.innerHTML = `<b>${w.name}</b><br>${unlocked ? (p.loadout === id ? "EQUIPPED" : "AVAILABLE") : "LOCKED"}`;
      b.onclick = () => {
        if (!unlocked) return;
        p.loadout = id;
        saveProgress(p);
        this.game.progress = p;
        this.game.audio.play("ui", 0.5);
        this.fillLoadout();
      };
      list.appendChild(b);
    });
  }

  fillScores() {
    const p = loadProgress();
    document.getElementById("score-body")!.innerHTML = `
      <p>Best score: ${p.bestScore}</p>
      <p>Best survival wave: ${p.bestSurvival}</p>
      <p>Missions cleared: ${p.missionsCleared.length} / 5</p>
      <p>Campaign: ${p.campaignComplete ? "COMPLETE" : "IN PROGRESS"}</p>
    `;
  }

  refreshSettingsForm() {
    const s = this.game.settings;
    (document.getElementById("set-diff") as HTMLSelectElement).value = s.difficulty;
    (document.getElementById("set-gfx") as HTMLSelectElement).value = s.gfx;
    (document.getElementById("set-vol") as HTMLInputElement).value = String(s.volume);
    (document.getElementById("set-music") as HTMLInputElement).value = String(s.music);
    (document.getElementById("set-assist") as HTMLInputElement).checked = s.aimAssist;
    (document.getElementById("set-shake") as HTMLInputElement).checked = s.shake;
    (document.getElementById("set-invy") as HTMLInputElement).checked = s.invertY;
    (document.getElementById("set-tv") as HTMLInputElement).checked = s.tv;
    (document.getElementById("set-reduce") as HTMLInputElement).checked = s.reduceMotion;
  }

  readSettings() {
    const s: Settings = {
      difficulty: (document.getElementById("set-diff") as HTMLSelectElement).value as Settings["difficulty"],
      gfx: (document.getElementById("set-gfx") as HTMLSelectElement).value as Settings["gfx"],
      volume: Number((document.getElementById("set-vol") as HTMLInputElement).value),
      music: Number((document.getElementById("set-music") as HTMLInputElement).value),
      aimAssist: (document.getElementById("set-assist") as HTMLInputElement).checked,
      shake: (document.getElementById("set-shake") as HTMLInputElement).checked,
      invertY: (document.getElementById("set-invy") as HTMLInputElement).checked,
      tv: (document.getElementById("set-tv") as HTMLInputElement).checked,
      reduceMotion: (document.getElementById("set-reduce") as HTMLInputElement).checked,
    };
    saveSettings(s);
    this.game.applySettings(s);
  }

  deploy() {
    this.game.audio.unlock();
    this.hideAll();
    this.game.startCampaign(this.briefId);
  }

  startSurvival() {
    this.game.audio.unlock();
    this.hideAll();
    this.game.startSurvival();
  }

  resume() {
    this.game.paused = false;
    this.hideAll();
    this.game.showHud(true);
    this.game.audio.play("ui", 0.5);
  }

  restart() {
    this.hideAll();
    if (this.game.mode === "survival") this.game.startSurvival();
    else this.game.startCampaign(this.game.missionId);
  }

  abort() {
    if (this.game.mode === "survival" && this.game.wave > 0) {
      this.game.progress.bestSurvival = Math.max(this.game.progress.bestSurvival, this.game.wave);
      this.game.progress.bestScore = Math.max(this.game.progress.bestScore, this.game.score);
      saveProgress(this.game.progress);
    }
    this.game.inMission = false;
    this.game.paused = false;
    this.game.showHud(false);
    this.game.buildAttract();
    this.game.audio.playMusic("menu");
    this.show("main");
  }

  onPauseChanged(paused: boolean) {
    if (paused && this.game.inMission) this.show("pause");
    else if (!paused && this.screen === "pause") this.hideAll();
  }

  onMissionEnd(victory: boolean) {
    this.resultVictory = victory;
    if (this.game.mode === "survival" && victory) {
      this.showUpgrades();
      return;
    }
    document.getElementById("result-kicker")!.textContent = victory ? "MISSION COMPLETE" : "KIA";
    document.getElementById("result-title")!.textContent = victory ? "EXTRACTED" : "LINE BROKEN";
    document.getElementById("btn-result-next")!.textContent = victory ? "CONTINUE" : "RETRY";
    document.getElementById("result-body")!.innerHTML = `
      <p>Score ${this.game.score}</p>
      <p>Kills ${this.game.kills}</p>
      <p>Wave ${this.game.wave}</p>
    `;
    this.show("result");
  }

  onCampaignComplete() {
    this.show("complete");
  }

  showUpgrades() {
    const list = document.getElementById("upgrade-list")!;
    list.innerHTML = "";
    for (const u of this.game.pickUpgrades()) {
      const b = document.createElement("button");
      b.className = "mission";
      b.innerHTML = `<b>${u.name}</b><br>${u.desc}`;
      b.onclick = () => {
        this.game.applyUpgrade(u.id);
        this.hideAll();
        this.game.audio.play("ui", 0.5);
      };
      list.appendChild(b);
    }
    this.show("upgrade");
  }

  resultNext() {
    this.game.audio.unlock();
    if (!this.resultVictory) {
      this.hideAll();
      if (this.game.mode === "survival") this.game.startSurvival();
      else this.game.startCampaign(this.game.missionId);
      this.game.audio.play("ui", 0.5);
      return;
    }
    if (this.game.mode === "campaign" && this.game.missionId < 5) {
      this.briefId = this.game.missionId + 1;
      const m = MISSIONS[this.briefId - 1];
      document.getElementById("brief-kicker")!.textContent = m.kicker;
      document.getElementById("brief-title")!.textContent = m.name;
      document.getElementById("brief-body")!.textContent = m.brief;
      this.show("brief");
    } else this.show("main");
    this.game.buildAttract();
  }

  tick(dt: number) {
    const input = this.game.input;
    // Outside a mission the game doesn't sample the input, so the pad is read here for the menus.
    if (!this.game.inMission) input.pollMenu();
    // Each press counts once: a button or a key that is held doesn't press the next screen too.
    const padConfirm = input.menuConfirm && !this.padConfirmWas;
    const padBack = input.menuBack && !this.padBackWas;
    this.padConfirmWas = input.menuConfirm;
    this.padBackWas = input.menuBack;
    const keyConfirm = input.uiKeys.confirm;
    const keyBack = input.uiKeys.back;
    input.uiKeys.confirm = input.uiKeys.back = false;

    if (this.screen === "title" && input.anyStart) {
      this.startFromTitle();
      return;
    }
    if (this.game.paused && this.screen !== "pause" && this.screen !== "settings") this.show("pause");
    if (!this.game.paused && this.screen === "pause") this.hideAll();

    const menuOpen = !["boot"].includes(this.screen) && document.getElementById(`screen-${this.screen}`) && !document.getElementById(`screen-${this.screen}`)!.classList.contains("hidden");
    if (!menuOpen) return;
    this.lastNav -= dt;
    const dir = input.menuDir;
    const active = document.activeElement as HTMLElement | null;
    if (this.lastNav <= 0 && (dir.y || input.keys.has("ArrowDown") || input.keys.has("ArrowUp") || input.keys.has("KeyS") || input.keys.has("KeyW"))) {
      const items = this.focusables();
      if (items.length) {
        const at = active ? items.indexOf(active) : -1;
        if (at >= 0) this.focus = at;
        const down = dir.y > 0 || input.keys.has("ArrowDown") || input.keys.has("KeyS");
        this.focus = (this.focus + (down ? 1 : -1) + items.length) % items.length;
        this.highlight();
        this.lastNav = 0.22;
        this.game.audio.play("click", 0.3);
      }
    } else if (this.lastNav <= 0 && dir.x) {
      // The pad's left and right change a list or a slider, as the arrow keys do by themselves.
      if (active instanceof HTMLSelectElement) {
        const n = Math.max(0, Math.min(active.options.length - 1, active.selectedIndex + dir.x));
        if (n !== active.selectedIndex) {
          active.selectedIndex = n;
          active.dispatchEvent(new Event("change", { bubbles: true }));
        }
        this.lastNav = 0.25;
      } else if (active instanceof HTMLInputElement && active.type === "range") {
        if (dir.x > 0) active.stepUp();
        else active.stepDown();
        active.dispatchEvent(new Event("input", { bubbles: true }));
        this.lastNav = 0.12;
      }
    }
    // Enter on a button in focus is the browser's own click already, so the key presses here only
    // when no button has the focus. The pad's A always presses here.
    const confirm = padConfirm || (keyConfirm && !(active instanceof HTMLButtonElement));
    if (confirm) {
      const items = this.focusables();
      (active && items.includes(active) ? active : items[this.focus])?.click();
      this.lastNav = 0.25;
      return;
    }
    // In a mission Esc is the pause key and the game turns the pause on and off with it. Here it
    // only steps back out of the settings that were opened from the pause menu.
    const escBack = keyBack && (!this.game.inMission || (this.game.paused && this.screen === "settings"));
    if ((padBack || escBack) && this.screen !== "upgrade") {
      if (this.screen === "pause") this.resume();
      else if (this.screen === "settings" && this.fromPause) { this.fromPause = false; this.show("pause"); }
      else if (this.screen === "brief") this.show("campaign");
      else if (this.screen !== "main" && this.screen !== "title") this.show("main");
      this.lastNav = 0.25;
    }
  }

  focusables(): HTMLElement[] {
    const root = document.getElementById(`screen-${this.screen}`);
    if (!root) return [];
    return [...root.querySelectorAll<HTMLElement>("button:not([disabled]), select, input")];
  }

  highlight() {
    this.focusables().forEach((el, i) => {
      if (i === this.focus) el.focus();
    });
  }

  setBoot(t: number, msg: string) {
    (document.getElementById("boot-bar") as HTMLElement).style.width = `${Math.round(t * 100)}%`;
    document.getElementById("boot-status")!.textContent = msg;
  }
}
