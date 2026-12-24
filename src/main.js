// BAD PENNY — boot + scene state machine + main loop.
import { gfx } from './gfx/renderer.js';
import { bg } from './gfx/background.js';
import { fx } from './gfx/fx.js';
import { buildModel } from './gfx/models.js';
import { S, load, save, addScrap, advanceStage } from './core/save.js';
import { input } from './core/input.js';
import { audio } from './core/audio.js';
import { ui } from './ui/ui.js';
import { hud } from './ui/hud.js';
import { W } from './game/world.js';
import { Mission, MISSIONS, ensureP2 } from './game/missions.js';
import { STORY_REWARD } from './game/data.js';
import { openHub } from './ui/hub.js';
import { playDialogue, showCredits } from './ui/dialogue.js';
import { showTitle, showPause, showDebrief, showFail, showIntro, showSettings } from './ui/menus.js';
import { COMMS, CREDITS, MISSION_BRIEFS } from './story/script.js';
import { installAgent, agentCtl } from './agent.js';
import { net } from './net/net.js'; // [net]

export const G = { state: 'boot', paused: false, acc: 0, hub: null, missionId: null, missionOpts: null, t: 0, parked: null };
const bootMsg = (t, p) => { const m = document.getElementById('boot-msg'), b = document.getElementById('boot-bar'); if (m) m.textContent = t; if (b) b.style.width = p + '%'; };
const fade = (on) => new Promise((r) => { document.getElementById('fade').classList.toggle('on', on); setTimeout(r, on ? 460 : 60); });

async function boot() {
  load();
  ui.init();
  input.init(document.getElementById('c'));
  document.documentElement.dataset.device = input.lastDevice;
  input.onAnyInput = () => { audio.init(); };
  audio.setVolumes({ master: S.settings.master, sfx: S.settings.sfx, music: S.settings.music });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.suspend(); if (G.state === 'play' && !G.paused && !agentCtl.enabled) pause(); } else audio.resume(); });
  bootMsg('lighting the reactor…', 25);
  await gfx.init(document.getElementById('c'));
  fx.scale = gfx.q.particles;
  bg.init(gfx.scene); fx.init(gfx.scene);
  bootMsg('feeding the cat…', 55);
  W.dt = 1 / gfx.q.simHz;
  await W.initOnce();
  hud.init(); hud.show(false);
  installAgent(G, { startMission, toTitle });
  net.bind({ G, startMission, toHub, netEnter }); // [net]
  if (/[?&]probe=1/.test(location.search)) window.__bpProbe = () => gfx.probe();
  bootMsg('counting the wrecks…', 80);
  hubScene();
  // warm the pipeline: draw one frame with representative content so first combat doesn't hitch
  try { const tmp = ['mite', 'bailiff', 'runt'].map((k) => { const m = buildModel(k); m.position.set(0, 0, -5); gfx.scene.add(m); return m; }); frame(performance.now()); for (const m of tmp) gfx.scene.remove(m); } catch (e) { console.warn(e); }
  gfx.renderer.setAnimationLoop(frame);
  bootMsg('ready', 100);
  document.getElementById('boot').classList.add('gone');
  setTimeout(() => document.getElementById('boot').remove(), 800);
  if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker && navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  toTitle(true);
}

// ── scenes ───────────────────────────────────────────────────────────────────
function hubScene() {
  W.reset({ mode: 'hub', theme: S.stage >= 5 ? 'lantern' : S.stage >= 3 ? 'boneyard' : 'hollow', seed: 2 + S.stage, bound: 200 });
  const penny = W.spawnProp('penny', 0, 0, { rot: 0.3 });
  W.rockField(46, 120, { avoid: [{ x: 0, y: 0, r: 30 }], max: 4 });
  // your ship, parked off the hangar mouth
  const m = buildModel(S.frame); const hg = penny.mesh.userData.hangar; const c = Math.cos(0.3), s = Math.sin(0.3);
  const hx = hg ? hg.x * c - hg.y * s : 8, hy = hg ? hg.x * s + hg.y * c : 14;
  m.position.set(hx * 1.25, hy * 1.25, 1); m.rotation.z = 0.3 + Math.PI / 2; W.root.add(m); G.parked = m;
  gfx.cam.x = 4; gfx.cam.y = 2; gfx.cam.h = gfx.cam.th = 60;
  hud.show(false);
}

async function toTitle(first) {
  if (!first) { await fade(true); closeHub(); hubScene(); await fade(false); }
  G.state = 'title'; input.setMode('ui');
  showTitle({
    continue: () => toHub(),
    newGame: async () => {
      const keep = S.settings; localStorage.removeItem('bad-penny:save'); load(); S.settings = keep; S.flags.started = true; save();
      await fade(true); G.state = 'intro'; fade(false);
      await showIntro(['The Hollow. A moon someone broke.', 'The salvage carrier BAD PENNY is three payments behind.', 'You are the new pilot. It is your first day.']);
      startMission('m1');
    },
  });
}
function closeHub() { if (G.hub) { G.hub.close(); G.hub = null; } }

async function toHub(opts = {}) {
  await fade(true);
  closeHub(); ui.clearScopes(); hubScene();
  net.onHub(); // [net]
  G.state = 'hub'; input.setMode('ui'); audio.music('base');
  G.hub = openHub({
    launchMission: (id) => { closeHub(); startMission(id); },
    launchContract: ({ threat }) => { closeHub(); startMission('contract', { threat: threat || 1 }); },
    launchDuel: (o) => { if (o.mode !== 'local') { net.launch(o); return; } /* [net] */ closeHub(); startMission('duel', { pvp: input.players[1].active }); },
    openSettings: (cb) => showSettings(cb),
    exitToTitle: () => { closeHub(); toTitle(); },
  });
  await fade(false);
  if (opts.after) opts.after();
}

// [net] guest: enter the replica state (host's mission, rendered from snapshots)
async function netEnter(setup) {
  await fade(true);
  closeHub(); ui.clearScopes(); G.parked = null; hud.show(true); hud.reset();
  if (setup() === false) { if (!net.isGuest) toHub(); return; }
  G.state = 'net'; G.paused = false; G.acc = 0; input.setMode('game'); document.body.classList.add('playing');
  await fade(false);
}

async function startMission(id, opts = {}) {
  await fade(true);
  closeHub(); ui.clearScopes();
  if (G.parked) { G.parked = null; }
  G.missionId = id; G.missionOpts = opts;
  hud.show(true);
  Mission.onEnd = (r) => endMission(r);
  Mission.onFail = (reason) => { net.onMissionFail(reason); /* [net] */ G.state = 'fail'; input.setMode('ui'); audio.music('none'); setTimeout(() => showFail(reason, { restart: () => startMission(id, opts), abandon: () => toHub() }), 1600); };
  Mission.start(id, opts);
  net.onMissionStart(id, opts); // [net] pull linked guests in
  G.state = 'play'; G.paused = false; G.acc = 0; input.setMode('game');
  document.body.classList.add('playing');
  await fade(false);
}

async function endMission(r) {
  net.onMissionEnd(r); // [net]
  G.state = 'debrief'; input.setMode('ui'); document.body.classList.remove('playing');
  const id = r.id; let pay = 0, payLabel = '', unlocks = [], title = '', note = '', kind = 'story';
  const story = /^m\d$/.test(id), n = story ? +id[1] : 0;
  let scrap = r.scrap;
  if (story) {
    title = MISSION_BRIEFS[id].title;
    if (n > S.stage) { pay = STORY_REWARD[n] || 0; payLabel = 'Captain\'s cut'; unlocks = advanceStage(n); }
    else { scrap = Math.round(scrap * 0.6); note = 'Replay: salvage only.'; }
  } else if (id === 'contract') {
    kind = 'contract'; const T = G.missionOpts.threat || 1; title = 'Paid in full'; pay = 120 + 90 * T; r.threat = T;
    S.contracts.done++; if (T > S.contracts.bestThreat) { S.contracts.bestThreat = T; note = `New best threat cleared: ${T}. Threat ${T + 1} unlocked.`; }
  } else if (id === 'duel') {
    kind = 'duel'; title = Mission.duelWon ? 'Victory' : 'Defeat'; r.rating = null;
    if (MISSIONS.duel.vsAI) { if (Mission.duelWon) { S.duel.wins++; pay = 60; payLabel = 'Laz\'s side bet'; } else S.duel.losses++; }
    scrap = 0;
  }
  const bonusScrap = Math.round(scrap * (r.bonus || 0));
  const total = scrap + pay + bonusScrap;
  addScrap(total); S.stats.missions++; S.stats.deaths += r.deaths; save();
  if (story && n === 6) { document.documentElement.dataset.storyComplete = 'true'; console.log('[BAD PENNY] MAIN STORY COMPLETE'); }
  await new Promise((res) => setTimeout(res, 500));
  await showDebrief({ ...r, kind, title, scrap, pay, payLabel, bonusScrap, total, unlocks, note });
  if (story && n === 6 && unlocks.length) {
    await fade(true); hud.show(false); await fade(false);
    audio.music('victory'); await showCredits(CREDITS);
    ui.toast('MAIN STORY COMPLETE — the Hollow is open. Endgame unlocked.', 'rare');
    toHub({ after: () => playDialogue(COMMS.endgame_intro, {}) });
  } else toHub();
}

function pause() {
  if (G.state === 'net') { net.guestMenu(); return; } // [net]
  if (G.state !== 'play' || G.paused) return;
  G.paused = true; input.setMode('ui'); audio.sfx('ui_back');
  showPause({
    canAbandon: S.stage >= 1,
    resume: () => { G.paused = false; input.setMode('game'); },
    restart: () => startMission(G.missionId, G.missionOpts),
    abandon: () => { G.paused = false; document.body.classList.remove('playing'); if (S.stage >= 1) toHub(); else toTitle(); },
  });
}

// ── main loop ────────────────────────────────────────────────────────────────
let last = performance.now();
function frame(now) {
  const rdt = Math.min(0.1, Math.max(0.001, (now - last) / 1000)); last = now; G.t += rdt;
  input.poll(now);
  let simDt = 0;
  if (G.state === 'play') {
    // HUD-level buttons
    const p0 = input.players[0];
    if (p0.interactQ) { p0.interactQ = false; hud.skip(); }
    if (p0.zoomStep) { p0.zoomStep = 0; const z = S.settings.zoom; S.settings.zoom = z < 0.8 ? 1 : z < 1.3 ? 1.6 : 0.6; }
    if (p0.zoom) { S.settings.zoom = Math.max(0.45, Math.min(2.4, S.settings.zoom * (1 + Math.max(-3, Math.min(3, p0.zoom)) * 0.11))); p0.zoom = 0; }
    if (!G.paused) {
      ensureP2(input.players[1].active);
      W.preFrame();
      if (agentCtl.enabled) {
        let n = 0; const _t = performance.now(); while (agentCtl.budget > 0 && n++ < 20) { agentCtl.tick(); Mission.update(W.dt); W.step(W.dt); agentCtl.budget -= W.dt; simDt += W.dt; if (G.state !== 'play') break; }
        if (n > 1) agentCtl.stepMs = agentCtl.stepMs * 0.9 + ((performance.now() - _t) / (n - 1)) * 0.1;
        if (agentCtl.budget <= 0) agentCtl.done();
        G.acc = 0;
      } else if (fx.hitstop > 0) fx.hitstop -= rdt;
      else {
        let ts = 1; if (W.slowT > 0) { W.slowT -= rdt; ts = 0.3; }
        G.acc += rdt * ts; let n = 0;
        while (G.acc >= W.dt && n++ < 8) { Mission.update(W.dt); W.step(W.dt); G.acc -= W.dt; simDt += W.dt; if (G.state !== 'play') break; }
        if (n >= 8) G.acc = 0;
      }
      audio.intensity(Math.min(1, W.enemies.length / 14));
    }
    if (net.isHost) net.hostTick(rdt); // [net] snapshots → guests
  } else if (G.state === 'net') { net.guestFrame(rdt); // [net] guest replica: no sim stepping
  } else if (G.state !== 'boot') {
    // ambient scene behind menus
    if (W.mode === 'hub') { W.camLock = { x: 4 + Math.sin(G.t * 0.05) * 7, y: 2 + Math.cos(G.t * 0.04) * 5, h: 58 + Math.sin(G.t * 0.07) * 6 }; W.step(W.dt); simDt = rdt; if (G.parked) G.parked.position.z = 1 + Math.sin(G.t * 0.8) * 0.25; }
    else if (G.state === 'debrief' || G.state === 'fail') { W.step(W.dt); simDt = W.dt; }
  }
  if (agentCtl.enabled && agentCtl.resolve && (G.state !== 'play' || G.paused)) agentCtl.done();
  fx.update(agentCtl.enabled && G.state === 'play' ? simDt : G.paused ? 0 : Math.min(rdt, 0.05) * (W.slowT > 0 ? 0.3 : 1));
  hud.update(agentCtl.enabled && G.state === 'play' ? simDt : G.paused ? 0 : rdt);
  W.camera(rdt);
  gfx.updateCamera(rdt);
  bg.update(gfx.cam.x, gfx.cam.y);
  const aimCur = G.state === 'play' && !G.paused && input.lastDevice === 'kbm' && ui.scopeDepth === 0; if (aimCur !== G._cur) { G._cur = aimCur; document.body.classList.toggle('aiming', aimCur); }
  fx.add.begin(); fx.alpha.begin();
  fx.draw();
  W.draw(G.state === 'net' || G.state === 'netdebrief' ? net.alpha /* [net] */ : agentCtl.enabled ? 1 : Math.min(1, G.acc / W.dt), G.paused ? 0 : rdt);
  fx.add.end(); fx.alpha.end();
  gfx.render(rdt);
  gfx.perf(rdt * 1000, now);
}
input.uiStart = () => pause();
const _h = ui.handle.bind(ui);
ui.handle = (ev, pi, arg) => { if (ev === 'start' && (G.state === 'play' || G.state === 'net' /* [net] */) && !G.paused && ui.scopeDepth === 0) { pause(); return; } _h(ev, pi, arg); };

boot().catch((e) => { console.error(e); bootMsg('Boot failed: ' + e.message, 100); });
