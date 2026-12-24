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
import { COMMS, CREDITS, MISSION_BRIEFS, CAST } from './story/script.js';
import { portrait } from './ui/portraits.js';
import { DICE_DEFS } from './ui/dice.js';
import { installAgent, agentCtl } from './agent.js';
import { net } from './net/net.js'; // [net]

export const G = { _selfN: 0, _selfBlack: 0, state: 'boot', paused: false, acc: 0, hub: null, missionId: null, missionOpts: null, t: 0, parked: null };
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
  if (/[?&]probe=1/.test(location.search)) { window.__bpProbe = () => gfx.probe(); G._probe = true; }
  bootMsg('counting the wrecks…', 80);
  hubScene();
  // warm the pipeline: draw one frame with representative content so first combat doesn't hitch
  try { const tmp = ['mite', 'bailiff', 'runt'].map((k) => { const m = buildModel(k); m.position.set(0, 0, -5); gfx.scene.add(m); return m; }); frame(performance.now()); for (const m of tmp) gfx.scene.remove(m); } catch (e) { console.warn(e); }
  gfx.renderer.setAnimationLoop((t) => { try { frame(t); G._errs = 0; } catch (e) { G._errs = (G._errs || 0) + 1; if (G._errs < 4) console.error(e); if (G._errs === 30 && gfx.backend === 'WebGPU') fallbackToWebGL('render loop failing: ' + e.message); } });
  addEventListener('pagehide', () => { G.leaving = true; });
  gfx.renderer.onDeviceLost = (info) => { console.warn('device lost', info && info.message); // 'destroyed' is what a normal tab close looks like: never downgrade on that
    if (gfx.backend === 'WebGPU' && !G.leaving && !(info && info.reason === 'destroyed')) fallbackToWebGL('graphics device lost'); };
  // WebGPU validation errors mean something is silently not drawing: a few of them and we take the verified WebGL2 path instead
  try { const dev = gfx.backend === 'WebGPU' && gfx.renderer.backend && gfx.renderer.backend.device; if (dev && dev.addEventListener) dev.addEventListener('uncapturederror', (ev) => { const er = ev && ev.error; if (!er || (typeof GPUValidationError !== 'undefined' && !(er instanceof GPUValidationError))) return; G._gpuErrs = (G._gpuErrs || 0) + 1; if (G._gpuErrs <= 3) console.warn('WebGPU validation: ' + er.message); if (G._gpuErrs === 3 && !G.leaving) fallbackToWebGL('WebGPU validation errors'); }); } catch (e) { /* no device handle: nothing to watch */ }
  bootMsg('ready', 100);
  document.getElementById('boot').classList.add('gone');
  setTimeout(() => document.getElementById('boot').remove(), 800);
  if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker && navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  toTitle(true);
  if (S.flags.glFallback) { S.flags.glFallback = false; save(); ui.toast('This device\'s WebGPU output check failed — running on the WebGL2 backend (Settings → Renderer).'); }
}

// ── scenes ───────────────────────────────────────────────────────────────────
function hubScene() {
  W.reset({ mode: 'hub', theme: S.stage >= 5 ? 'lantern' : S.stage >= 3 ? 'boneyard' : 'hollow', seed: 2 + S.stage, bound: 200 });
  const penny = W.spawnProp('penny', 0, 0, { rot: 0.3 });
  W.rockField(46, 120, { avoid: [{ x: 0, y: 0, r: 30 }], max: 4 });
  // your ship, parked off the hangar mouth
  const m = buildModel(S.frame); const hg = penny.mesh.userData.hangar; const c = Math.cos(0.3), s = Math.sin(0.3);
  const hx = hg ? hg.x * c - hg.y * s : 8, hy = hg ? hg.x * s + hg.y * c : 14;
  m.position.set(hx * 1.25, hy * 1.25, 1); m.rotation.z = 0.3 + Math.PI / 2; m.scale.setScalar(1.3); W.root.add(m); G.parked = m; G.parkedFrame = S.frame;
  gfx.cam.x = 4; gfx.cam.y = 2; gfx.cam.h = gfx.cam.th = 60;
  hud.show(false);
}

async function toTitle(first) {
  for (const l of ['engine', 'tether', 'beam', 'charge', 'alarm']) audio.loop(l, false);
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
  for (const l of ['engine', 'tether', 'beam', 'charge', 'alarm']) audio.loop(l, false);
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
  Mission.onFail = (reason) => { net.onMissionFail(reason); /* [net] */ G.state = 'fail'; input.setMode('ui'); audio.music('none'); setTimeout(() => showFail(reason, { checkpoint: Mission.cp > 0, canEase: S.settings.difficulty !== 'story' && (Mission.retries >= 1 || /^m[56]$/.test(id)), restart: () => startMission(id, { ...opts, cp: Mission.cp, bank: Mission.bank, retries: Mission.retries + 1 }), abandon: () => (S.stage >= 1 ? toHub() : toTitle()) }), 1600); };
  for (const l of ['engine', 'tether', 'beam', 'charge', 'alarm']) audio.loop(l, false);
  Mission.start(id, opts);
  gfx.cam.h = 11; gfx.cam.slowT = 2.2; audio.sfx(opts.cp ? 'warp' : 'launch', { vol: 0.7 }); // hero shot: start tight on the ship, ease back to fighting distance
  net.onMissionStart(id, opts); // [net] pull linked guests in
  G.state = 'play'; G.paused = false; G.acc = 0; input.setMode('game');
  document.body.classList.add('playing');
  await fade(false);
}

async function endMission(r) {
  net.onMissionEnd(r); // [net]
  G.state = 'debrief'; input.setMode('ui'); document.body.classList.remove('playing'); hud.clearBanner();
  for (const l of ['engine', 'tether', 'beam', 'charge', 'alarm']) audio.loop(l, false);
  const id = r.id; let pay = 0, payLabel = '', unlocks = [], title = '', note = '', kind = 'story';
  const story = /^m\d$/.test(id), n = story ? +id[1] : 0;
  let scrap = r.scrap;
  if (story) {
    title = MISSION_BRIEFS[id].title;
    const first = n > S.stage;
    if (first) { pay = STORY_REWARD[n] || 0; payLabel = 'Crew share'; unlocks = advanceStage(n); }
    else { scrap = Math.round(scrap * 0.6); note = 'Replay: salvage only.'; }
    if (n === 5 && S.flags.signed && S.flags.refusal === 'm5_accept') note = 'You reached for the pen. Tam\'s cut-out caught you. The crew will remember — and they kept you anyway.';
  } else if (id === 'contract') {
    kind = 'contract'; const T = G.missionOpts.threat || 1; title = 'Paid in full'; pay = 120 + 90 * T; r.threat = T;
    S.contracts.done++; if (T > S.contracts.bestThreat) { S.contracts.bestThreat = T; note = `New best threat cleared: ${T}. Threat ${T + 1} unlocked.`; }
    // high-threat contracts can turn up a rare reactor rod for the Scram table
    if (T >= 3 && Math.random() < 0.2 + 0.05 * T) { const pool = Object.keys(DICE_DEFS).filter((id) => id !== 'd_std' && !S.dice.owned.includes(id) && !['d_hot', 'd_twin', 'd_kettle', 'd_ace', 'd_lien'].includes(id)); if (pool.length) { const id = pool[(Math.random() * pool.length) | 0]; S.dice.owned.push(id); note += ` Pip found a reactor rod in the wreckage: ${DICE_DEFS[id].name}.`; } }
  } else if (id === 'duel') {
    kind = 'duel'; title = Mission.duelWon ? 'Victory' : 'Defeat'; r.rating = null;
    if (MISSIONS.duel.vsAI) { if (Mission.duelWon) { S.duel.wins++; pay = 60; payLabel = 'Laz\'s side bet'; } else S.duel.losses++; }
    scrap = 0;
  }
  const bonusScrap = Math.round(scrap * (r.bonus || 0));
  const total = scrap + pay + bonusScrap;
  addScrap(total); S.stats.missions++; S.stats.deaths += r.deaths; save();
  if (story && n === 6) { S.contracts.bestThreat = Math.max(S.contracts.bestThreat, 3); save(); document.documentElement.dataset.storyComplete = 'true'; console.log('[BAD PENNY] MAIN STORY COMPLETE'); }
  await new Promise((res) => setTimeout(res, 500));
  await showDebrief({ ...r, kind, title, scrap, pay, payLabel, bonusScrap, total, unlocks, note });
  if (story && n === 6 && unlocks.length) {
    await fade(true); hud.show(false); await fade(false);
    audio.music('victory'); await showCredits(CREDITS);
    ui.toast('MAIN STORY COMPLETE — the Hollow is open. Endgame unlocked.', 'rare');
    toHub({ after: () => playDialogue(COMMS.endgame_intro, {}) });
  } else toHub({ after: () => {
    // first time home: the crew shows you round in four lines
    if (S.stage >= 1 && !S.flags.hubIntro) { S.flags.hubIntro = true; save(); playDialogue([
      { who: 'oda', text: "Welcome aboard the Bad Penny, Rook. Five decks. Four of them work." },
      { who: 'kettle', text: "Your black box is in the ARCHIVE. Decrypting takes a minute: I have one processor, and it is also a kettle." },
      { who: 'tam', text: "While it cooks, come find me in the HANGAR. You earned scrap. I turn scrap into not dying." },
      { who: 'laz', mood: 'happy', text: "And when you're bored, gorgeous — the MESS. Dice, drinks, and a cat who outranks you." },
    ], {}).then(() => crewReact(r)); } else setTimeout(() => crewReact(r), 900);
  } });
}

function pause() {
  if (G.state === 'net') { net.guestMenu(); return; } // [net]
  if (G.state !== 'play' || G.paused) return;
  G.paused = true; input.setMode('ui'); audio.sfx('ui_back'); for (const l of ['engine', 'tether', 'beam', 'charge']) audio.loop(l, false); for (const q of W.players) if (q) q._beamOn = null;
  showPause({
    canAbandon: S.stage >= 1,
    resume: () => { G.paused = false; input.setMode(hud.choiceOpen ? 'ui' : 'game'); },
    log: hud.log,
    restart: () => { const o = { ...G.missionOpts }; delete o.cp; delete o.bank; startMission(G.missionId, o); },
    abandon: () => { G.state = 'leaving'; G.paused = false; document.body.classList.remove('playing'); if (S.stage >= 1) toHub(); else toTitle(); },
  });
}

// ── the crew noticed how that went ────────────────────────────────────────────
function crewReact(r) {
  if (!r || r.id === 'duel') return;
  const n = (k) => String(r[k] || 0);
  const by = { mite: ['tam', "Hurt most by Mites. Mites, Rook. I've scraped tougher things off the intake filter."], gunfire: ['oda', "You fly like the bullets owe you money. Strafe, pilot. It's free."], welder: ['tam', "Welder scoring all over my hull. Kick them off before they start a conversation."], 'thrown rock': ['laz', "Hit by a rock. In space. Darling, the odds I'd have given you on that…"], lien: ['kettle', "Lien drones explode. I mention it because the hull telemetry suggests nobody told you."], auditor: ['kettle', "Auditors only need a straight line. Rocks are free, Rook. Put one in the way."], collision: ['tam', "Collision damage. You hit a ROCK. It wasn't even moving."], 'lantern pulse': ['kettle', "The pulse can't touch a ship mid-kick. I checked. Four times."], hauler: ['tam', "Haulers telegraph the throw. Glowing rock means MOVE."], bailiff: ['oda', "Bailiffs rush you the moment you overheat. Vent early and they hesitate."] };
  let who, text;
  if (r.rating === 'S') [who, text] = ['laz', "S-rank flying. I had money on you. I always have money on you."];
  else if (r.slingKills >= 3) [who, text] = ['tam', `${n('slingKills')} kills with a rock on a string. That's MY cable doing that. You're welcome.`];
  else if (r.deaths >= 2) [who, text] = ['kettle', `Pip dragged you clear ${n('deaths')} times. Pip would like a raise. Pip would like any pay at all.`];
  else if (r.ventKills >= 5) [who, text] = ['oda', `${n('ventKills')} cooked with your own exhaust. That's not flying, that's arson. Keep doing it.`];
  else if (r.worst && /MATRIARCH|FINE PRINT|ECHO/.test(r.worst)) [who, text] = ['oda', "You went nose to nose with that and flew home. First round's on Laz."];
  else if (by[r.worst]) [who, text] = by[r.worst];
  else return;
  const c = CAST[who] || { name: who, color: '#fff' };
  const host = document.getElementById('toasts'); if (!host) return;
  const t = document.createElement('div'); t.className = 'toast crew'; t.style.borderLeftColor = c.color;
  t.innerHTML = `<span class="crew-p">${portrait(who, r.rating === 'S' ? 'happy' : 'neutral')}</span><span><b style="color:${c.color}">${c.name}</b><br>${text}</span>`;
  host.append(t); audio.sfx('comms_open', { vol: 0.4 });
  setTimeout(() => t.classList.add('out'), 8000); setTimeout(() => t.remove(), 8600);
}

// ── main loop ────────────────────────────────────────────────────────────────
let last = performance.now();
function frame(now) {
  const _f0 = G._probe ? performance.now() : 0;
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
      // sustained loops: engine hum follows speed, the cable creaks under load
      G._lp = (G._lp || 0) + rdt; if (G._lp > 0.1) { G._lp = 0; const pl = W.players[0]; if (pl) { const sp = Math.hypot(pl.vx, pl.vy) / (pl.st.maxSpeed || 20); audio.loop('engine', !pl.down, { vol: 0.25 + sp * 0.5, pitch: 0.7 + sp * 0.6 + (pl.kicking > 0 ? 0.6 : 0) }); const tt = pl.tether; const on = tt.state === 1 && tt.target && !tt.target.dead; let ten = 0; if (on) ten = Math.max(0, Math.min(1, (Math.hypot(tt.target.x - pl.x, tt.target.y - pl.y) - tt.len * 0.9) / (tt.len * 0.12 + 0.01))); audio.loop('tether', !!on && ten > 0.2, { vol: 0.3 + ten * 0.5, pitch: 0.8 + ten * 0.5 }); } }
    }
    if (net.isHost) net.hostTick(rdt); // [net] snapshots → guests
  } else if (G.state === 'net') { net.guestFrame(rdt); // [net] guest replica: no sim stepping
  } else if (G.state !== 'boot') {
    // ambient scene behind menus
    if (W.mode === 'hub') { W.camLock = { x: (G.state === 'title' || G.state === 'intro' ? -17 : 4) + Math.sin(G.t * 0.05) * 7, y: 2 + Math.cos(G.t * 0.04) * 5, h: 58 + Math.sin(G.t * 0.07) * 6 }; W.step(W.dt); simDt = rdt; if (G.parked) { G.parked.position.z = 1 + Math.sin(G.t * 0.8) * 0.25; if (G.parkedFrame !== S.frame) { const o = G.parked, n = buildModel(S.frame); n.position.copy(o.position); n.rotation.z = o.rotation.z; n.scale.setScalar(1.3); W.root.remove(o); W.root.add(n); G.parked = n; G.parkedFrame = S.frame; } } }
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
  // Self-check: on the WebGPU backend, sample the presented canvas a few times in the first seconds. The hub scene always has
  // stars and nebula in it, so a canvas that reads back pure black means this device's WebGPU path is not drawing — switch to the
  // WebGL2 backend (same renderer, same shaders) and reload once. Also feeds ?probe=1 diagnostics.
  if (G._probe || G._selfN < 4) {
    G._probeN = (G._probeN || 0) + 1;
    if (G._probeN % 30 === 0) {
      let avg = -1, mx = 0;
      try { const k = G._pc || (G._pc = Object.assign(document.createElement('canvas'), { width: 64, height: 36 })); const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(gfx.renderer.domElement, 0, 0, 64, 36); const d = g.getImageData(0, 0, 64, 36).data; let sum = 0; for (let q = 0; q < d.length; q += 4) { const v = d[q] + d[q + 1] + d[q + 2]; sum += v; if (v > mx) mx = v; } avg = sum / (64 * 36 * 3); } catch (e) { avg = -1; }
      window.__bpFrame = { backend: gfx.backend, avg: +avg.toFixed(2), max: Math.round(mx / 3), n: G._probeN };
      if (G._selfN < 4 && !document.hidden) { G._selfN++; if (avg === 0) G._selfBlack++; if (G._selfN === 4 && G._selfBlack === 4 && gfx.backend === 'WebGPU') fallbackToWebGL('WebGPU output check failed'); }
    }
  }
  gfx.perf(rdt * 1000, now);
  if (G._probe) { G._cpu = (G._cpu || 0) * 0.95 + (performance.now() - _f0) * 0.05; if (window.__bpFrame) window.__bpFrame.cpuMs = +G._cpu.toFixed(2); }
}
input.uiStart = () => pause();
const _h = ui.handle.bind(ui);
ui.handle = (ev, pi, arg) => { if (ev === 'start' && (G.state === 'play' || G.state === 'net' /* [net] */) && !G.paused && ui.scopeDepth === 0) { pause(); return; } _h(ev, pi, arg); };

/** WebGPU could not be exercised on real hardware while building this, so every way it can fail lands on the same exit:
 *  switch the renderer to its WebGL2 backend (identical scene graph and node materials) and reload — once. */
const GL_RETRY = 'bad-penny:glretry';
function fallbackToWebGL(why) {
  try {
    if (S.settings.renderer === 'webgl' || /[?&]gl=1/.test(location.search) || localStorage.getItem(GL_RETRY)) return false;
    console.warn('[BAD PENNY] ' + why + ' — reloading on the WebGL2 backend');
    localStorage.setItem(GL_RETRY, '1'); S.settings.renderer = 'webgl'; S.flags.glFallback = true; save(); location.reload(); return true;
  } catch (e) { return false; }
}
boot().then(() => { try { if (gfx.backend !== 'WebGPU') localStorage.removeItem(GL_RETRY); } catch (e) { /* private mode */ } })
  .catch((e) => { console.error(e); if (!fallbackToWebGL('boot failed: ' + e.message)) bootMsg('Boot failed: ' + e.message, 100); });
