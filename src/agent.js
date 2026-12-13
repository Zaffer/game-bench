// window.WB — a text/JSON interface so AI agents (and automated playtests) can play without pixel-perfect timing.
// It offers observation (state), high-level actions (act), optional combat assist, and a full autopilot (bot).
import { G } from './state.js';
import { dist, clamp, angDiff, rand } from './util.js';
import { Input } from './input.js';
import { foesOf, inZone } from './combat.js';
import { SKILLS, PASSIVES, WEAPONS, ORIGINS, ITEMS } from './data.js';
import { skillRank, skillCost } from './skills.js';
import { itemScore, itemTitle } from './items.js';
import { QUESTS, isActive, isDone, trackTarget, questProgressText, startQuest } from './quests.js';
import { compassWord, uiOpen, closeTop, closeAll } from './ui.js';
import { DUNGEONS } from './content.js';
import { isNight } from './render.js';

const HELP = `WICKBOUND agent interface (window.WB)
  WB.state()            -> JSON snapshot: player, quest (with target coords), enemies, threats, interactables, ui
  WB.act(cmd)           -> perform a high-level action. cmd is an object:
      {move:[x,y]}          walk to world tile (pathfinding)        {stop:true}
      {attack:'nearest'|id} attack-move a monster                    {skill:1..4}
      {dodge:[dx,dy]|'away'} dodge-roll                              {flask:true}
      {interact:'nearest'|id} walk to & use an interactable / NPC   {ui:n|'label'} press the n-th listed UI button
      {menu:'inv'|'skills'|'map'|'quests'|'pets'|'system'}           {close:true}
      {equipBest:true}  {spend:true} (auto-spend skill/attribute points)  {rest:true} (at a waystone in reach)
      {track:'questId'}  {travel:'campId'}
  WB.step(seconds)      -> with ?agent=1 in the URL the game only advances when you call this (returns state). Without it: a Promise.
  WB.assist(true)       -> combat assist: auto-target, dodge red zones, use skills & flask. You steer; it fights.
  WB.bot(true)          -> full autopilot that follows the tracked quest (uses assist). WB.bot(false) to stop.
  WB.log()              -> recent game messages
  WB.room('code')       -> join a multiplayer room (no argument = the public duelling hall); WB.room(false) leaves
  WB.duel.state()       -> room peers, your duel rating, any incoming challenge, and the running duel (phase, round, score, opponent)
  WB.coop.join('ember') -> add a second hero on the same screen (computer-played unless you pass a device: 'kb' or a gamepad index);
                           WB.coop.input({move:[sx,sy], attack:true, dodge:true, skill:1, flask:true}) drives them; WB.coop.state(); WB.coop.leave()
  WB.duel.challenge(id) / .accept() / .decline() / .rematch() / .leave()   -> player-versus-player duels; fight with the normal actions or WB.assist(true)
  WB.stead.state()      -> your Hearthstead: its tiles (from..to), pieces you can build and their cost, what is placed, every plot and crop
  WB.stead.build(id,x,y) / .plant(crop,x,y) / .remove(x,y)   -> place a piece, plant a seed (tills the tile for you), take something up.
                           Work while standing on the steading; each returns true, or the reason it failed. .tend() harvests and waters.
  WB.stead.gather('wood'|'stone') -> walk to the nearest tree or rock and strike it for building material
  WB.stead.siege(tier)  -> dare the Gloam at your hearth: waves of monsters, rewards when the last one falls
Coordinates are world tiles. Screen north is (-x,-y). state().quest.target tells you where to go next.
Normal DOM also works: every menu button is a real <button>; keyboard: WASD, J attack, Space dodge, 1-4, Q, E.`;

function btnLabel(b) { return (b.getAttribute('aria-label') || b.textContent || b.title || '').replace(/\s+/g, ' ').trim().slice(0, 70); }
function uiButtons() {
  const roots = [document.getElementById('screen-root'), document.getElementById('overlay-root'), document.getElementById('dialog')];
  let root = null;
  if (G.screen && roots[0].children.length) root = roots[0];
  else if (roots[1].children.length) root = roots[1].lastElementChild;
  else if (!roots[2].classList.contains('hidden')) root = roots[2];
  if (!root) return [];
  return [...root.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent !== null && b.getAttribute('aria-disabled') !== 'true');
}
function uiState() {
  const d = document.getElementById('dialog');
  const out = { screen: G.screen || null, open: uiOpen() };
  if (!d.classList.contains('hidden')) out.dialog = { who: document.getElementById('dlg-who').textContent, text: document.getElementById('dlg-text').textContent };
  const ov = document.getElementById('overlay-root').lastElementChild;
  if (ov) { const t = ov.querySelector('.win-title, .tab.on'); out.window = t ? t.textContent.trim() : 'overlay'; }
  const b = uiButtons();
  if (b.length) out.buttons = b.slice(0, 40).map(btnLabel);
  if (G.kindle && G.kindle.CardAgent && G.kindle.CardAgent.active()) out.kindle = 'active — use WB.kindle.state()/actions()/act(i)';
  return out;
}
const r1 = (v) => Math.round(v * 10) / 10;

function state() {
  const p = G.player;
  const ui = uiState();
  if (!p) return { mode: G.mode, ui };
  const m = G.map;
  const foes = G.ents.filter((e) => (e.isMon || e.puppet) && !e.dead).map((e) => ({ e, d: dist(p.x, p.y, e.x, e.y) })).filter((o) => o.d < 16).sort((a, b) => a.d - b.d).slice(0, 12);
  const threats = [];
  for (const z of G.zones) if (z.team === 1 && (z.t > 0 || z.dur > 0)) { const inside = inZone(z, p); if (inside || dist(p.x, p.y, z.x, z.y) < 6) threats.push({ shape: z.shape, x: r1(z.x), y: r1(z.y), r: z.r || z.len, in: r1(Math.max(0, z.t)), inside }); }
  const inter = m.inter.filter((i) => i.use && !i.hidden).map((i) => ({ i, d: dist(p.x, p.y, i.x, i.y) })).filter((o) => o.d < 14).sort((a, b) => a.d - b.d).slice(0, 10)
    .map(({ i, d }) => ({ id: i.id, kind: i.kind, name: i.name || (typeof i.prompt === 'function' ? i.prompt() : i.prompt) || i.kind, x: r1(i.x), y: r1(i.y), dist: r1(d), lit: i.lit, opened: i.opened }));
  const tg = trackTarget();
  const qid = G.tracked;
  const w = p.eq.weapon;
  return {
    mode: G.mode, time: Math.round(G.time), clock: r1(G.dayTime * 24), night: isNight(), map: { id: m.id, name: m.name, zone: G.zoneName || m.name, outdoor: m.outdoor },
    player: { x: r1(p.x), y: r1(p.y), hp: Math.ceil(p.hp), maxHp: p.maxHp, mp: Math.floor(p.mp), maxMp: p.maxMp, stamina: Math.floor(p.sta), level: p.level, xp: p.xp, xpNext: G.xpToNext(p.level), gold: p.gold, flask: p.flask, dead: p.dead,
      weapon: w ? itemTitle(w) : 'fists', skills: p.bar.map((id, i) => (id ? { slot: i + 1, id, ready: !(p.cds[id] > 0) && p.mp >= skillCost(p, id) } : null)), skillPts: p.skillPts, attrPts: p.attrPts,
      buffs: p.buffs.map((b) => b.name), status: Object.keys(p.st), bag: p.inv.length + '/' + p.bagSize, pet: G.pet ? { name: G.pet.name, hp: Math.ceil(G.pet.hp), down: !!G.pet.dead } : null },
    quest: qid && isActive(qid) ? { id: qid, name: QUESTS[qid].name, objective: questProgressText(qid), target: tg ? (tg.map === m.id ? { x: r1(tg.x), y: r1(tg.y), dist: r1(dist(p.x, p.y, tg.x, tg.y)), dir: compassWord(tg.x - p.x, tg.y - p.y) } : { elsewhere: tg.label || tg.map }) : null } : null,
    quests: Object.keys(G.quests).filter(isActive),
    enemies: foes.map(({ e, d }) => ({ id: e.id, name: e.name, lvl: e.level, hp: Math.round((e.hp / e.maxHp) * 100), x: r1(e.x), y: r1(e.y), dist: r1(d), aggro: e.aggro, elite: !!e.elite, boss: !!e.boss, winding: e.state === 'wind' || e.state === 'fuse', weak: e.weak, tameable: !!(e.def.tame && !e.elite) })),
    threats, interactables: inter, focus: G.focus ? (G.focus.id || G.focus.kind) : null, drops: G.drops.length,
    rift: G.rift ? { tier: G.rift.tier, floor: G.rift.floor, progress: r1(G.rift.progress), exitOpen: G.rift.exitOpen } : null,
    duel: G.duel && G.duelApi ? G.duelApi.state() : null,
    coop: G.coop && G.coop.p2 && G.coopApi ? G.coopApi.state() : null,
    stead: G.steadApi ? G.steadApi.brief() : null,
    ui,
  };
}

function equipBest() {
  const p = G.player; let n = 0;
  for (const it of p.inv.slice()) { const cur = p.eq[it.slot]; if (it.slot === 'weapon' && cur && G.botKeepStyle && WEAPONS[it.base].style !== WEAPONS[cur.base].style) continue; if (!cur || itemScore(it) > itemScore(cur) * 1.04) { p.equip(it); n++; } }
  return n;
}
const BUILDS = {
  blade: { skills: ['whirl', 'lunge', 'warcry', 'earthsplit'], passives: ['heavyhands', 'ironskin', 'bloodlust'], attr: ['might', 'vigor', 'might'] },
  ember: { skills: ['firebolt', 'frostnova', 'chainspark', 'meteor'], passives: ['elementalist', 'kindled', 'ironskin'], attr: ['wit', 'vigor', 'wit'] },
  hunt: { skills: ['volley', 'snare', 'bond', 'shadowstep'], passives: ['keeneye', 'fleet', 'ironskin'], attr: ['might', 'grace', 'vigor'] },
};
function spend() {
  const p = G.player, B = BUILDS[p.origin] || BUILDS.blade;
  let guard = 0;
  while (p.skillPts > 0 && guard++ < 50) {
    let pick = B.skills.find((s) => !p.skills[s]);
    if (!pick || (Object.keys(p.skills).length >= 2 && B.passives.some((x) => (p.passives[x] || 0) < 1) && p.level % 2 === 0)) { const ps = B.passives.find((x) => (p.passives[x] || 0) < Math.min(3, 1 + Math.floor(p.level / 6))); if (ps) { p.passives[ps] = (p.passives[ps] || 0) + 1; p.skillPts--; continue; } }
    if (!pick) { pick = B.skills.slice().sort((a, b) => p.skills[a] - p.skills[b]).find((s) => p.skills[s] < 5); }
    if (!pick) { const ps = Object.keys(PASSIVES).find((x) => (p.passives[x] || 0) < 3); if (!ps) break; p.passives[ps] = (p.passives[ps] || 0) + 1; p.skillPts--; continue; }
    p.skills[pick] = (p.skills[pick] || 0) + 1; p.skillPts--;
    if (!p.bar.includes(pick)) { const i = p.bar.indexOf(null); if (i >= 0) p.bar[i] = pick; }
  }
  let i = 0;
  while (p.attrPts > 0) { p.attr[B.attr[i++ % B.attr.length]]++; p.attrPts--; }
  p.recalc();
}

// ---- combat assist ----------------------------------------------------------------------------
const A = { on: false, botOn: false, t: 0, stuckT: 0, lx: 0, ly: 0, wait: 0, lastUi: 0, opts: {} };
function nearFoes(r) { const p = G.player; return foesOf(0).filter((e) => dist(p.x, p.y, e.x, e.y) < r); }
function assistTick(dt) {
  const p = G.player;
  if (!A.on || !p || p.dead || G.cutscene) return false;
  // 1. get out of telegraphed danger: walk out of slow telegraphs, roll out of fast ones
  if (!p.roll) {
    for (const z of G.zones) {
      if (z.team !== 1) continue;
      const hurts = z.dmg || z.tickDmg;
      const warn = z.t > 0 && hurts, linger = z.t <= 0 && z.dur > 0 && z.tickDmg;
      if (!(warn || linger) || !inZone(z, p)) continue;
      // find the nearest safe spot by sampling directions
      let best = null, bd = 1e9;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        for (const r of [1.2, 2.2, 3.2, 4.4, 6]) {
          const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
          if (!G.map.free(x, y, 0.3) || !G.map.walkLine(p.x, p.y, x, y)) break;
          if (inZone(z, { x, y, r: p.r + 0.35 })) continue;
          let bad = false; for (const z2 of G.zones) if (z2 !== z && z2.team === 1 && (z2.dmg || z2.tickDmg) && z2.t < 0.8 && inZone(z2, { x, y, r: p.r })) { bad = true; break; }
          if (bad) continue;
          const cost = r + (z.spin ? Math.abs(angDiff(a, z.ang + Math.sign(z.spin) * 2)) : 0);
          if (cost < bd) { bd = cost; best = [x, y, r, a]; }
          break;
        }
      }
      if (!best) continue;
      const need = best[2] / (p.stats.moveSpd * 0.9);
      if (warn && z.t > need + 0.25 && z.t > 0.45) continue; // plenty of time; keep fighting
      const dx = Math.cos(best[3]), dy = Math.sin(best[3]);
      if ((warn && z.t < Math.max(0.4, need)) || (linger && z.spin)) { p.dodgeDir = [dx, dy]; if (p.startDodge()) return true; p.dodgeDir = null; }
      p.auto = { type: 'move', tx: best[0], ty: best[1], path: [[best[0], best[1]]], i: 0, sticky: true }; A.flee = Math.min(0.6, need + 0.1);
      return true;
    }
  }
  if (A.flee > 0) { A.flee -= dt; return true; }
  // 2. flask
  if (p.hp < p.maxHp * 0.42 && p.flask > 0 && p.flaskT <= 0) p.useFlask();
  // 3. target
  const foes = nearFoes(A.opts.range || 9).filter((e) => e.aggro || dist(p.x, p.y, e.x, e.y) < 6.5);
  if (!foes.length) return false;
  let t = p.auto && p.auto.type === 'attack' && p.auto.target && !p.auto.target.dead ? p.auto.target : null;
  const score = (e) => dist(p.x, p.y, e.x, e.y) + (e.def.ai === 'shaman' ? -3 : 0) + (e.def.obj ? -2 : 0) + (e.boss && !e.def.mini ? 2 : 0) + (e.immune ? 6 : 0) - (1 - e.hp / e.maxHp) * 1.5;
  const best = foes.slice().sort((a, b) => score(a) - score(b))[0];
  if (!t || t.immune || (score(best) < score(t) - 2.5)) t = best;
  if (t.shield) { // the Lantern King's gloam shield: relight braziers instead of flailing
    const b = G.map.inter.filter((i) => i.king && !i.lit).sort((x, y) => dist(p.x, p.y, x.x, x.y) - dist(p.x, p.y, y.x, y.y))[0];
    if (b) { if (dist(p.x, p.y, b.x, b.y) < 1.7) G.interactWith(b); else if (!p.auto || p.auto.target !== b) p.auto = { type: 'interact', target: b, repath: 0, sticky: true }; return true; }
  }
  if (!p.auto || p.auto.target !== t) p.auto = { type: 'attack', target: t, repath: 0 };
  p.target = t;
  // 4. skills
  const d = dist(p.x, p.y, t.x, t.y);
  const close = nearFoes(3).length, big = t.elite || t.boss;
  const ranged = ['shoot', 'cast'].includes(p.weaponDef().style);
  for (let i = 0; i < 4; i++) {
    const id = p.bar[i]; if (!id || p.cds[id] > 0 || p.mp < skillCost(p, id)) continue;
    let use = false;
    switch (id) {
      case 'whirl': use = close >= 2 || (close >= 1 && big) || (close >= 1 && p.mp > p.maxMp * 0.7); break;
      case 'lunge': use = d > 2.2 && d < 5.5 && !ranged; break;
      case 'warcry': use = close >= 3 || (big && d < 4); break;
      case 'earthsplit': use = d < 6.5; break;
      case 'firebolt': case 'chainspark': case 'volley': use = d < 8.5 && G.map.los(p.x, p.y, t.x, t.y); break;
      case 'frostnova': use = close >= 2 || (big && d < 3); break;
      case 'meteor': use = d < 9 && (big || nearFoes(9).length >= 3); break;
      case 'shadowstep': use = d > 3 && d < 8 && !ranged; break;
      case 'snare': use = d < 3.5; break;
      case 'bond': use = big || nearFoes(8).length >= 3; break;
    }
    if (use) { G.agentAim = true; p.cast(i); G.agentAim = false; break; }
  }
  return true;
}

// ---- autopilot ---------------------------------------------------------------------------------
const BEACON_ORDER = [['beacon_forest', 'warren'], ['beacon_marsh', 'chapel'], ['beacon_peaks', 'hollow']];
function botTarget() {
  const p = G.player, w = G.maps.world;
  if (G.rift) {
    const m = G.map;
    const ex = m.inter.find((i) => (i.kind === 'entrance' || (i.kind === 'exit' && G.rift.won)) && i.use);
    if (ex && (G.rift.exitOpen || G.rift.won)) return { x: ex.x, y: ex.y, map: m.id };
    const alive = G.ents.filter((e) => e.isMon && !e.dead);
    if (alive.length) { const e = alive.sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0]; return { x: e.x, y: e.y, map: m.id, hunt: true }; }
    return null;
  }
  // main quest beacons in a sensible order, with level gating
  if (isActive('m_beacons') && G.quests.m_beacons.step === 0) {
    const next = BEACON_ORDER.find(([f]) => !G.flags[f]);
    if (next) {
      const need = DUNGEONS[next[1]].level - 1;
      if (p.level < need && G.map === w) return huntTarget();
      return G.resolveAt(null, { dun: next[1] });
    }
  }
  if (isActive('m_spire') && p.level < 13 && G.map === w) return huntTarget();
  if (G.flags.ending && G.map === w && !isActive('m_after')) {
    const hunts = [['hunt_oldtusk', 'hunt1'], ['hunt_mothersilk', 'hunt2'], ['hunt_palewolf', 'hunt3']].filter(([f]) => !G.flags[f]);
    if (isNight() && hunts.length) { const pt = w.pois[hunts[0][1]]; return { x: pt[0] + 0.5, y: pt[1] + 0.5, map: 'world', hunt: true }; }
    const rs = w.inter.find((i) => i.id === 'riftstone'); return { x: rs.x, y: rs.y, map: 'world' };
  }
  return trackTarget();
}
function huntTarget() {
  const p = G.player, m = G.map;
  let best = null, bs = 1e9;
  for (const s of m.spawns) {
    if (s.boss || (s.deadAt !== undefined && G.time - s.deadAt < 170) || (s.cond && !s.cond())) continue;
    const b = m.biomeAt(s.x, s.y);
    const lv = { meadow: 2, fields: 3, beach: 2, forest: 5, marsh: 8, peaks: 11, ash: 14 }[b] || 1;
    if (lv > p.level + 1 || (b === 'ash' && !G.flags.gateOpen)) continue;
    const d = dist(p.x, p.y, s.x, s.y) + Math.max(0, p.level - lv - 2) * 14;
    if (d < bs) { bs = d; best = s; }
  }
  return best ? { x: best.x, y: best.y, map: m.id, hunt: true } : null;
}
function botUi() {
  if (G.mode === 'dead') { G.respawnNow(); return true; }
  if (G.duelUi && G.duelUi()) return true;
  if (G.kindle && G.kindle.CardAgent && G.kindle.CardAgent.active()) { const CA = G.kindle.CardAgent; const acts = CA.actions(); if (acts.length) { const s = CA.suggest ? CA.suggest() : null; CA.act(s && s.length ? s[0] : acts[acts.length - 1]); } return true; }
  if (G.arenaBattle && document.querySelector('.arena')) { const st = G.arenaBattle.state(); if (!st.over) { G.arenaBattle.move(st.specialReady ? 'special' : 'strike'); return true; } }
  const btns = uiButtons();
  if (!btns.length) { if (uiOpen()) { closeAll(); return true; } return false; }
  const labels = btns.map(btnLabel);
  const find = (re) => btns[labels.findIndex((l) => re.test(l))];
  const b = find(/^Continue|^Wake|^Rekindle|^Leave the arena|^Return to Emberrest|^Continue your journey/) || find(/^Rest a while/) || find(/^Enter the Rift/) || (document.querySelector('.boons') ? btns.find((x) => x.classList.contains('boon')) : null);
  if (b) { b.click(); return true; }
  if (!document.getElementById('dialog').classList.contains('hidden')) { const safe = btns.find((x) => !x.classList.contains('danger')) || btns[0]; safe.click(); return true; }
  closeAll();
  return true;
}
function botTick(dt) {
  const p = G.player; if (!p) return;
  A.t -= dt; if (A.t > 0) return; A.t = 0.2;
  if (G.mode === 'dead' || uiOpen() || G.screen) return;
  if (G.cutscene || p.dead) return;
  if (G.duel) { // fight the other player: close in (melee rolls through their fire), the assist does the rest
    const t = G.duel.puppet;
    if (G.duel.phase !== 'fight' || !t) return;
    if (!(p.auto && p.auto.sticky) && (!p.auto || p.auto.target !== t)) p.auto = { type: 'attack', target: t, repath: 0 };
    const d = dist(p.x, p.y, t.x, t.y), melee = !['shoot', 'cast'].includes(p.weaponDef().style);
    if (melee && d > 3.2 && p.sta > 55 && !p.roll && G.map.walkLine(p.x, p.y, t.x, t.y)) { p.dodgeDir = [(t.x - p.x) / d, (t.y - p.y) / d]; if (!p.startDodge()) p.dodgeDir = null; }
    return;
  }
  if (p.skillPts || p.attrPts) spend();
  if (p.inv.length) equipBest();
  if (p.inv.length > p.bagSize - 4) { const junk = p.inv.filter((it) => it.rarity <= 1); for (const it of junk) { p.inv.splice(p.inv.indexOf(it), 1); p.gold += 5; } }
  // eat when available, heal up between fights
  const fighting = nearFoes(9).some((e) => e.aggro);
  if (fighting) return; // assist is driving
  if (!p.hasBuff('food')) { const f = Object.keys(p.mats).find((k) => p.mats[k] > 0 && ITEMS[k] && ITEMS[k].kind === 'food'); if (f) { p.mats[f]--; p.addBuff(ITEMS[f].buff); } }
  if (p.hp < p.maxHp * 0.6) { if (!(p.auto && p.auto.type === 'attack')) p.auto = null; return; }
  // rest at a waystone when the flask is dry
  const m = G.map;
  if (p.flask === 0) { const c = m.inter.find((i) => i.kind === 'campfire' && i.lit && dist(p.x, p.y, i.x, i.y) < 30); if (c) { if (dist(p.x, p.y, c.x, c.y) < 1.8) { G.interactWith(c); return; } if (!p.auto || p.auto.tag !== c) { p.goTo(c.x + 1, c.y + 1); if (p.auto) p.auto.tag = c; } return; } }
  // grab loot
  const loot = G.drops.find((d) => d.kind !== 'heart' && d.z <= 0 && !(d.botTries > 12) && dist(p.x, p.y, d.x, d.y) < 9 && (d.kind !== 'item' || p.inv.length < p.bagSize));
  if (loot && dist(p.x, p.y, loot.x, loot.y) > 0.5) { if (!p.auto || p.auto.tag !== loot) { loot.botTries = (loot.botTries || 0) + 1; p.goTo(loot.x, loot.y); if (p.auto) p.auto.tag = loot; else loot.botTries = 99; } return; }
  // unlit waystones and chests close to our path are worth a detour
  const side = m.inter.find((i) => ((i.kind === 'campfire' && !i.lit) || (i.kind === 'chest' && !i.opened)) && dist(p.x, p.y, i.x, i.y) < 9 && !i.botSkip);
  if (side) { if (dist(p.x, p.y, side.x, side.y) < 1.7) { G.interactWith(side); return; } if (!p.auto || p.auto.tag !== side) { if (!p.goTo(side.x, side.y)) side.botSkip = true; else p.auto.tag = side; } return; }
  const tg = botTarget();
  if (!tg) return;
  if (tg.map !== m.id) return;
  const d = dist(p.x, p.y, tg.x, tg.y);
  if (d < (tg.hunt ? 3 : 2.0)) {
    if (tg.hunt) { A.wait += 0.2; if (A.wait > 2) { A.wait = 0; const s = m.spawns.find((s2) => dist(s2.x, s2.y, tg.x, tg.y) < 1); if (s && !s.ent) s.deadAt = G.time; } return; }
    const it = m.inter.filter((i) => i.use && !i.hidden && dist(i.x, i.y, tg.x, tg.y) < 2.2 && (typeof i.prompt === 'function' ? i.prompt() : i.prompt)).sort((a, b) => dist(a.x, a.y, tg.x, tg.y) - dist(b.x, b.y, tg.x, tg.y))[0];
    if (it) { if (dist(p.x, p.y, it.x, it.y) < (it.reach || 1.9)) G.interactWith(it); else p.auto = { type: 'interact', target: it, repath: 0 }; }
    return;
  }
  if (!p.auto || p.auto.type !== 'move' || dist(p.auto.tx, p.auto.ty, tg.x, tg.y) > 1.5) { if (!p.goTo(tg.x, tg.y)) { const f = m.nearestFree(tg.x, tg.y, 4); p.goTo(f[0], f[1]); } }
  // stuck?
  A.stuckT += 0.2;
  if (A.stuckT > 3) { if (dist(A.lx, A.ly, p.x, p.y) < 0.5) { p.auto = null; const a = rand(6.28); p.x += 0; Input.virtual.mx = Math.cos(a); Input.virtual.my = Math.sin(a); setTimeout(() => { Input.virtual.mx = Input.virtual.my = 0; }, 300); A.unstick = 0.4; } A.stuckT = 0; A.lx = p.x; A.ly = p.y; }
}
// UI handling must run even while the world is paused behind a window
G.uiTick = (dt) => { if (!A.botOn) return; A.uiT = (A.uiT || 0) - dt; if (A.uiT > 0) return; A.uiT = 0.12; if (G.mode === 'dead' || uiOpen() || G.screen) botUi(); };
G.assistTick = (dt) => {
  if (A.unstick > 0) { A.unstick -= dt; if (A.unstick <= 0) Input.virtual.mx = Input.virtual.my = 0; }
  if (A.userAssist || A.botOn) { A.on = true; assistTick(dt); } else A.on = false;
  if (A.botOn) botTick(dt);
};

export function initAgent(api) {
  const WB = {
    help: () => { console.log(HELP); return HELP; },
    state, log: () => (G.log || []).slice(-15),
    act(cmd = {}) {
      const p = G.player;
      if (cmd.ui !== undefined) { const b = uiButtons(); const t = typeof cmd.ui === 'number' ? b[cmd.ui] : b.find((x) => btnLabel(x).toLowerCase().includes(String(cmd.ui).toLowerCase())); if (t) { t.click(); return true; } return false; }
      if (cmd.close) { closeTop(); return true; }
      if (cmd.newGame) { api.newGame(cmd.newGame === true ? 'blade' : cmd.newGame, 'Wickbearer', { quiet: true }); return true; }
      if (!p) return false;
      if (cmd.menu) { G.openMenu(cmd.menu); return true; }
      if (cmd.stop) { p.auto = null; return true; }
      if (cmd.move) return p.goTo(cmd.move[0], cmd.move[1]);
      if (cmd.attack) { const t = cmd.attack === 'nearest' ? foesOf(0).sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0] : G.ents.find((e) => e.id === cmd.attack); if (!t) return false; p.auto = { type: 'attack', target: t, repath: 0 }; p.target = t; return true; }
      if (cmd.skill) { G.agentAim = true; const r = p.cast(cmd.skill - 1); G.agentAim = false; return r; }
      if (cmd.dodge) { if (cmd.dodge === 'away') { const t = foesOf(0).sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0]; if (t) { const l = dist(p.x, p.y, t.x, t.y) || 1; p.dodgeDir = [(p.x - t.x) / l, (p.y - t.y) / l]; } } else { const l = Math.hypot(cmd.dodge[0], cmd.dodge[1]) || 1; p.dodgeDir = [cmd.dodge[0] / l, cmd.dodge[1] / l]; } return p.startDodge(); }
      if (cmd.flask) return p.useFlask();
      if (cmd.interact) { const list = G.map.inter.filter((i) => i.use && !i.hidden); const t = cmd.interact === 'nearest' ? list.sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0] : list.find((i) => i.id === cmd.interact); if (!t) return false; if (dist(p.x, p.y, t.x, t.y) < (t.reach || 1.9)) G.interactWith(t); else p.auto = { type: 'interact', target: t, repath: 0, sticky: true }; return true; }
      if (cmd.equipBest) return equipBest();
      if (cmd.spend) { spend(); return true; }
      if (cmd.track) { if (G.quests[cmd.track]) { G.tracked = cmd.track; return true; } return false; }
      if (cmd.rest) { const c = G.map.inter.find((i) => i.kind === 'campfire' && i.lit && dist(p.x, p.y, i.x, i.y) < 2.2); if (c) { G.interactWith(c); return true; } return false; }
      if (cmd.travel) { const w = G.maps.world, c = w.inter.find((i) => i.kind === 'campfire' && i.lit && i.id === cmd.travel); const here = G.map.inter.find((i) => i.kind === 'campfire' && i.lit && dist(p.x, p.y, i.x, i.y) < 2.5); if (c && here) { G.enterMap(w, c.x + 1.2, c.y + 1.2); return true; } return false; }
      return false;
    },
    step(sec = 0.5) { if (G.agentMode) { api.simulate(clamp(sec, 0.016, 120)); return state(); } return new Promise((res) => setTimeout(() => res(state()), sec * 1000)); },
    assist(on = true, opts = {}) { A.userAssist = !!on; A.opts = opts; return A.userAssist; },
    bot(on = true) { A.botOn = !!on; if (!on && G.player) G.player.auto = null; return A.botOn; },
    get kindle() { return G.kindle ? G.kindle.CardAgent : null; },
    get stead() { return G.steadApi; },
    get fishing() { return G.fishing; }, get arena() { return G.arenaBattle; }, get duel() { return G.duelApi; }, get coop() { return G.coopApi; },
    room: (code) => (code === false ? (G.netLeave(), false) : G.netJoin(String(code || 'duel-hall'))),
    newGame: (origin = 'blade') => api.newGame(origin, 'Wickbearer', { quiet: true }),
    builds: BUILDS, _A: A, G,
  };
  window.WB = WB;
  return WB;
}
export { ORIGINS, SKILLS, skillRank, isDone, startQuest };
