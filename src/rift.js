// Rifts: roguelike room-by-room dungeon runs with boons. Story rifts + endless Deep Rifts.
import { G } from './state.js';
import { Level } from './level.js';
import { T } from './terrain.js';
import { Mob, AFFIXES } from './mobs.js';
import { addEntity } from './entity.js';
import { addObj, dropPickup, drawPortal } from './objects.js';
import { camera, ellipse, rect, poly, shade } from './gfx.js';
import { burst, ring, flashCircle, wordText, particle, embers, telegraph } from './fx.js';
import { sfx, playMusic } from './audio.js';
import { ui, $, el } from './ui.js';
import { game, xpToNext } from './game.js';
import { story } from './story.js';
import { farm } from './farm.js';
import { siege } from './siege.js';
import { makeItem, RARITY } from './items.js';
import { prebake } from './render.js';
import { spawnBoss } from './bosses.js';
import { R, rng, TAU, dist, clamp, esc } from './util.js';
import { setTimeoutG } from './skills.js';

const THEMES = {
  forest: { name: 'Thornheart Hollow', floor: T.MOSS, alt: T.FOREST, wall: 1, hazard: T.SHALLOW, tint: '#0c1a14', dark: 0.36, col: '#7aaa52', props: ['shroom', 'stump', 'bush', 'pillar'], mobs: ['thornling', 'thornling', 'wolf', 'puffer', 'brute'], boss: 'thornmother', lvl: 3, music: 'rift', light: '#9ad84a' },
  fen: { name: 'The Drowned Sanctum', floor: T.STONE, alt: T.MUD, wall: 3, hazard: T.SHALLOW, tint: '#0a1622', dark: 0.42, col: '#4ab0d0', props: ['reeds', 'deadtree', 'pillar', 'bones'], mobs: ['slime', 'drowned', 'wisp', 'lurker', 'slime'], boss: 'bogking', lvl: 6, music: 'rift', light: '#7af0ff' },
  peaks: { name: 'Cinder Maw', floor: T.BASALT, alt: T.ASH, wall: 9, hazard: T.LAVA, tint: '#1a0a08', dark: 0.34, col: '#ff6a2a', props: ['stalag', 'charred', 'crystal', 'bones'], mobs: ['imp', 'golem', 'harpy', 'cultist', 'imp'], boss: 'ashwing', lvl: 9, music: 'rift', light: '#ff8a3a' },
  final: { name: 'The Hollow Spire', floor: T.RUNE, alt: T.GLOAM, wall: 7, hazard: T.VOID, tint: '#0e0818', dark: 0.5, col: '#9b7bd0', props: ['gloamspire', 'crystal', 'pillar', 'deadtree'], mobs: ['shade', 'sentinel', 'shade', 'bandit'], boss: 'sera', lvl: 13, music: 'gloam', light: '#c8a0ff' },
};
export const BOONS = [
  { id: 'dmg', n: 'Ember Edge', d: (v) => `+${Math.round(v * 100)}% damage`, v: [0.12, 0.18, 0.25], col: '#ffb03a' },
  { id: 'aspd', n: 'Quickening', d: (v) => `+${Math.round(v * 100)}% attack speed`, v: [0.12, 0.18, 0.25], col: '#ffe08a' },
  { id: 'speed', n: 'Fleetstep', d: (v) => `+${Math.round(v * 100)}% movement speed`, v: [0.1, 0.15, 0.2], col: '#9ad84a' },
  { id: 'cost', n: 'Clear Mind', d: (v) => `Skills cost ${Math.round(v * 100)}% less focus`, v: [0.2, 0.3, 0.4], col: '#6aa8ff', cap: 0.6 },
  { id: 'cdr', n: 'Hourglass', d: (v) => `Skill cooldowns -${Math.round(v * 100)}%`, v: [0.12, 0.18, 0.25], col: '#c8a0ff', cap: 0.5 },
  { id: 'elite', n: 'Giant Slayer', d: (v) => `+${Math.round(v * 100)}% damage to elites and bosses`, v: [0.2, 0.3, 0.45], col: '#ff8a2a' },
  { id: 'dodgeFrost', n: 'Frostwake', d: () => 'Your dodge leaves a patch of chilling frost', v: [1, 1, 1], col: '#8ad8ff', once: 1 },
  { id: 'secondWind', n: 'Second Wind', d: () => 'Once this run, survive a killing blow at 50% life', v: [1, 1, 1], col: '#fff2a0', once: 1 },
  { id: 'reactHeal', n: 'Reactive Mending', d: () => 'Elemental reactions you trigger heal you for 3%', v: [1, 1, 1], col: '#e04060', once: 1 },
  { id: 'kindle', n: 'Kindling', d: (v) => `Slain enemies explode for ${Math.round(v * 100)}% weapon fire damage`, v: [0.6, 0.9, 1.3], col: '#ff6a2a' },
  { id: 'static', n: 'Static Field', d: (v) => `Every 2s, shock and damage a nearby foe for ${Math.round(v * 100)}%`, v: [0.5, 0.8, 1.1], col: '#c8a0ff' },
  { id: 'vital', n: 'Vital Spark', d: (v) => `Heal ${Math.round(v * 100)}% of life after each cleared room`, v: [0.15, 0.25, 0.35], col: '#6ad06a' },
  { id: 'greed', n: 'Gilded Path', d: (v) => `+${Math.round(v * 100)}% gold and item drops in this rift`, v: [0.3, 0.5, 0.8], col: '#ffd84a' },
];
const BOON = Object.fromEntries(BOONS.map((b) => [b.id, b]));
const REWARD_INFO = {
  boon: { n: 'Boon', c: '#ffb03a', icon: '✦' }, gold: { n: 'Gold', c: '#ffd84a', icon: '$' }, gear: { n: 'Gear', c: '#6aa8ff', icon: '▲' }, heal: { n: 'Mending', c: '#e04060', icon: '♥' },
  elite: { n: 'Elite (Boon+Gear)', c: '#ff5a3a', icon: '!' }, shards: { n: 'Shards', c: '#b58ae0', icon: '◆' }, boss: { n: 'Guardian', c: '#ff3a2a', icon: '☠' }, rest: { n: 'Sanctuary', c: '#9ad84a', icon: '⌂' },
};

export const rifts = {
  enterStory(k) {
    const w = G.save.world;
    if (G.netGuest) { ui.toast('You are in a friend\u2019s world \u2014 follow your host into rifts.'); return; }
    if (k === 'final' && !w.flags.veilOpen) { ui.toast('The Veil blocks the way.'); return; }
    if (w.bosses[k] && k !== 'final') {
      ui.confirm(`You have already reclaimed this Heart. Delve ${THEMES[k].name} again for loot? (The guardian returns, stronger.)`, () => this.start(k, { replay: true }));
      return;
    }
    if (k === 'final' && w.ending) { ui.confirm('Re-enter the Hollow Spire and face the echo of the Hollow Warden?', () => this.start(k, { replay: true })); return; }
    const lv = G.players[0].hero.level, rec = THEMES[k].lvl;
    const warn = lv < rec - 1 ? `\n\nRecommended level ${rec}. You are level ${lv} — this will be dangerous.` : '';
    ui.confirm(`Enter ${THEMES[k].name}?${warn}\n\nRifts are a series of rooms. After each room, choose your path and its reward. Boons last until you leave.`, () => this.start(k, {}));
  },
  openDeepMenu() {
    const w = G.save.world, E = G.save.endgame;
    if (!w.flags.endgame) { ui.dialog([{ who: 'The Deep Rift', text: 'A sealed obelisk hums beneath the village. Something deep below is stirring... but it is not yet time.\n\n(Unlocks after Chapter One.)' }]); return; }
    const max = Math.max(1, E.best + 1);
    const tiers = [];
    for (let t = Math.max(1, max - 5); t <= max; t++) tiers.push(t);
    const L = ui.panel(`<div class="hdr">The Deep Rifts</div><div class="dim">Endless, ever-shifting rifts. Each tier is harder and richer. Clear a tier to unlock the next.<br>Best cleared: <span class="gold">Tier ${E.best}</span></div>
      <div class="row wrap" style="margin:6px 0">${tiers.map((t) => `<button class="btn ${t === max ? 'primary' : ''}" data-nav data-t="${t}" ${t === max ? 'data-default="1"' : ''}>Tier ${t}</button>`).join('')}</div>
      <div class="dim">Monster level and rewards scale with tier • Legendary drops increase with tier • Random modifiers from tier 3</div><button class="btn" data-nav data-close>Leave</button>`, { narrow: true });
    L.root.onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { L.close(); this.start('deep', { tier: +b.dataset.t }); } };
  },
  start(k, o) {
    const deep = k === 'deep';
    const tier = o.tier || 0;
    const plv = Math.max(...G.players.filter((p) => p.local).map((p) => p.hero.level));
    const theme = deep ? null : THEMES[k];
    const rooms = deep ? 6 : k === 'final' ? 4 : 5;
    const mods = deep ? pickMods(tier) : [];
    const run = G.rift = {
      key: k, deep, tier, name: deep ? `Deep Rift — Tier ${tier}` : theme.name, room: 0, rooms, boons: {}, boonList: [], replay: !!o.replay,
      lvl: deep ? plv + Math.floor(tier / 2) : Math.max(theme.lvl, Math.min(plv, theme.lvl + 4)) + (o.replay ? 2 : 0) + (G.save.endgame.ng || 0) * 10,
      mods, alive: [], state: 'enter', seed: (Math.random() * 1e9) | 0, returnPos: [G.players[0].x, G.players[0].y], gold: 0, kills: 0, startT: G.time,
      themeKey: k,
    };
    if (deep) { G.diffHp *= 1 + tier * 0.18; G.diffDmg *= 1 + tier * 0.1; }
    G.save.world.pos = run.returnPos;
    game.save();
    sfx('portal');
    this.enterRoom('combat');
    ui.areaBanner(run.name, deep ? mods.map((m) => m.n).join(' • ') || 'No modifiers' : 'Choose your path wisely');
    if (!G.save.world.flags.riftTip) { G.save.world.flags.riftTip = 1; setTimeout(() => ui.hint('Clear each room. Then step through a door — the symbol shows its reward. <b>Boons</b> empower you until the rift ends.', 8000), 2500); }
  },
  themeFor(run) {
    if (!run.deep) return THEMES[run.key];
    const keys = ['forest', 'fen', 'peaks', 'final'];
    return THEMES[keys[(run.seed + run.room) % 4]];
  },
  enterRoom(type) {
    const run = G.rift;
    run.room++;
    run.type = type;
    run.wave = 0; run.cleared = false; run.alive = [];
    const theme = this.themeFor(run);
    run.theme = theme;
    const isBoss = type === 'boss';
    const thKey = Object.keys(THEMES).find((k) => THEMES[k] === theme);
    const L = genRoom(theme, run.seed + run.room * 101, isBoss ? 'boss' : type === 'rest' ? 'rest' : 'combat', run.room);
    L.netGen = { th: thKey, seed: run.seed + run.room * 101, kind: isBoss ? 'boss' : type === 'rest' ? 'rest' : 'combat', room: run.room };
    L.netKey = 'rift' + run.room;
    // carry players
    const keep = G.entities.filter((e) => e.isPlayer || e.isPet);
    G.entities = []; G.groundFx = []; G.airFx = []; G.textFx = [];
    G.level = L;
    for (const e of keep) { G.entities.push(e); e.x = L.entry[0] + (e.isPet ? 0.8 : e.slot * 0.6); e.y = L.entry[1] + (e.isPet ? 0.8 : 0); e.kbx = e.kby = 0; }
    camera.x = L.entry[0]; camera.y = L.entry[1];
    prebake(L, L.entry[0], L.entry[1], 2);
    run.state = 'fight';
    if (isBoss) {
      playMusic('boss');
      const bk = run.deep ? ['thornmother', 'bogking', 'ashwing'][run.seed % 3] : theme.boss;
      setTimeoutG(1.2, () => { const b = spawnBoss(bk, L.center[0], L.center[1] - 2, run.lvl + 1, run); run.alive.push(b); });
    } else if (type === 'rest') {
      run.cleared = true; run.state = 'clear';
      addObj('restshrine', L.center[0], L.center[1], { label: 'Rest at the Sanctuary', light: 60, lightCol: '#9ad84a', range: 2, draw: drawShrine, onUse: (p, o) => { if (o.used) return; o.used = true; for (const q of G.players) { q.hp = q.maxHp; q.hero.flask.charges = q.hero.flask.max; } sfx('flask'); ring(o.x, o.y, 3, '#9ad84a', 0.6); ui.toast('Fully restored.'); } });
      this.openDoors(L);
      playMusic('rift');
    } else {
      playMusic(theme === THEMES.final ? 'gloam' : 'rift');
      run.waves = type === 'elite' ? 2 : 2 + (run.room > 2 ? 1 : 0);
      run.pendingSpawns = 1; run.waveLock = G.time + 2;
      setTimeoutG(0.8, () => { run.pendingSpawns = 0; this.spawnWave(); });
    }
    game.lastBiome = -1;
    if (G.net && G.net.host && G.net.mode === 'coop') setTimeout(() => G.net.sendLevel(), 50);
  },
  spawnWave() {
    const run = G.rift, L = G.level, theme = run.theme;
    if (!run || run.type === 'boss' || run.type === 'rest') return;
    const roomNo = run.room;
    run.wave++;
    const elite = run.type === 'elite' && run.wave === run.waves;
    const n = 3 + Math.floor(run.room * 0.6) + (run.deep ? 1 + Math.floor(run.tier / 3) : 0) + (G.players.length > 1 ? 2 : 0);
    const spots = L.spawns.slice().sort(() => R() - 0.5);
    const p = G.players[0];
    let made = 0;
    for (let i = 0; i < n; i++) {
      let s = spots[i % spots.length];
      if (dist(s[0], s[1], p.x, p.y) < 4) s = spots[(i + 3) % spots.length];
      const id = theme.mobs[Math.floor(R() * theme.mobs.length)];
      const rank = elite && i === 0 ? 2 : R() < 0.08 + run.tier * 0.01 ? 1 : 0;
      const aff = rank ? pickAffixes(rank, run) : [];
      if (run.mods.some((m) => m.id === 'shroud')) aff.push('gloam');
      if (run.mods.some((m) => m.id === 'molten') && R() < 0.3) aff.push('molten');
      let [x, y] = L.findFree(s[0] + (R() - 0.5) * 1.5, s[1] + (R() - 0.5) * 1.5, 3);
      if (L.reach && !L.reach[Math.floor(y) * L.w + Math.floor(x)]) [x, y] = s;
      telegraph({ type: 'circle', x, y, r: 0.6 }, 0.9, theme.col);
      run.pendingSpawns = (run.pendingSpawns || 0) + 1;
      setTimeoutG(0.9, () => {
        run.pendingSpawns--;
        if (G.rift !== run || run.room !== roomNo || G.level !== L) return;
        const m = addEntity(new Mob(id, x, y, run.lvl, { rank, affixes: aff, hostile: true, fadeIn: true, leashR: 99, aggroR: 99 }));
        if (run.mods.some((mo) => mo.id === 'haste')) m.speed *= 1.25;
        burst(x, y, 6, 10, [theme.col, '#ffffff'], 3, 0.5);
        run.alive.push(m);
        m.aggro(G.players[Math.floor(R() * G.players.length)]);
      });
      made++;
    }
    if (run.wave === 1 && run.room === 1 && !run.deep) {}
  },
  onKill(t) {
    const run = G.rift;
    if (!run) return;
    run.kills++;
    if (run.boons.kindle) {
      const p = G.players[0];
      import('./combat.js').then((c) => { c.areaHit(t.x, t.y, 1.8, p, p.hit(run.boons.kindle, 'fire', { tag: 'boon', noReact: true })); flashCircle(t.x, t.y, 1.8, '#ff8a3a', 0.2); });
    }
    if (t.boss) { this.bossDown(t); }
  },
  update(dt) {
    const run = G.rift;
    if (!run || run.state === 'done') return;
    // boons with ticking effects
    if (run.boons.static) {
      run.staticT = (run.staticT || 0) - dt;
      if (run.staticT <= 0) {
        run.staticT = 2;
        for (const p of G.players) {
          if (p.dead || !p.local) continue;
          const foe = G.entities.find((e) => e.type === 'mob' && !e.dead && e.team === 1 && Math.hypot(e.x - p.x, e.y - p.y) < 5);
          if (foe) import('./combat.js').then((c) => { c.hit(foe, p.hit(run.boons.static, 'storm', { tag: 'boon' })); import('./fx.js').then((f) => f.beam(p.x, p.y, foe.x, foe.y, '#c8a0ff', 0.2, 10, 6)); });
        }
      }
    }
    if (run.state === 'fight' && run.type !== 'boss') {
      run.alive = run.alive.filter((m) => !m.dead && !m.remove);
      // safeguard against monsters wedged out of reach
      const p0 = G.players.find((p) => !p.dead);
      if (p0) for (const m of run.alive) {
        if (!m.lastPos || Math.hypot(m.x - m.lastPos[0], m.y - m.lastPos[1]) > 0.6 || G.level.los(m.x, m.y, p0.x, p0.y)) { m.lastPos = [m.x, m.y]; m.lastMoveT = G.time; continue; }
        if (G.time - m.lastMoveT > 12) {
          const a = Math.random() * TAU; let [nx, ny] = G.level.findFree(p0.x + Math.cos(a) * 3.5, p0.y + Math.sin(a) * 3.5, 4);
          if (G.level.reach && !G.level.reach[Math.floor(ny) * G.level.w + Math.floor(nx)]) [nx, ny] = [p0.x + 0.5, p0.y + 0.5];
          burst(m.x, m.y, 8, 8, [run.theme.col], 3, 0.4); m.x = nx; m.y = ny; m.lastPos = [nx, ny]; m.lastMoveT = G.time; burst(nx, ny, 8, 8, [run.theme.col], 3, 0.4);
        }
      }
      const pending = G.entities.some((e) => e.type === 'mob' && !e.dead && e.team === 1);
      if (!run.alive.length && !pending && !run.pendingSpawns && G.time > (run.waveLock || 0)) {
        if (run.wave < run.waves) { run.waveLock = G.time + 1.5; run.pendingSpawns = 1; setTimeoutG(0.6, () => { run.pendingSpawns = 0; this.spawnWave(); }); }
        else this.roomCleared();
      }
    }
  },
  roomCleared() {
    const run = G.rift, L = G.level;
    run.state = 'clear'; run.cleared = true;
    sfx('quest');
    wordText(G.players[0].x, G.players[0].y, 'ROOM CLEARED', '#ffe08a', true, 1.5);
    for (const p of G.players) { if (p.dead) continue; p.heal(p.maxHp * (0.1 + (run.boons.vital || 0))); const f = p.hero.flask; f.charges = Math.min(f.max, f.charges + 1); }
    const [cx, cy] = L.center;
    const greed = 1 + (run.boons.greed || 0);
    const t = run.type;
    if (t === 'boon' || t === 'elite') this.spawnBoonOrb(cx, cy);
    if (t === 'gold') for (let i = 0; i < 10; i++) dropPickup(cx, cy, { gold: Math.round((8 + run.lvl * 3) * greed) });
    if (t === 'gear' || t === 'elite') dropPickup(cx, cy, { item: makeItem(run.lvl + 1, game.lootCalling(), { rarity: R() < 0.12 * greed + run.tier * 0.02 ? 3 : 2 }) });
    if (t === 'heal') { for (const p of G.players) { p.heal(p.maxHp * 0.5); p.hero.flask.charges = p.hero.flask.max; } ring(cx, cy, 3, '#e04060', 0.6); ui.toast('Mended: life and flasks restored'); }
    if (t === 'shards') { G.save.shards += Math.round((10 + run.lvl * 2) * greed); ui.toast(`+${Math.round((10 + run.lvl * 2) * greed)} shards`); }
    if (t === 'combat') for (let i = 0; i < 3; i++) dropPickup(cx, cy, { gold: Math.round((3 + run.lvl) * greed) });
    this.openDoors(L);
  },
  openDoors(L) {
    const run = G.rift;
    const next = run.room + 1;
    let choices;
    if (next > run.rooms) choices = ['boss'];
    else if (next === run.rooms) choices = ['rest'];
    else {
      const pool = ['boon', 'boon', 'gold', 'gear', 'heal', 'elite', 'shards', 'boon'];
      const a = pool[Math.floor(R() * pool.length)];
      let b = pool[Math.floor(R() * pool.length)]; let guard = 0;
      while (b === a && guard++ < 10) b = pool[Math.floor(R() * pool.length)];
      choices = [a, b];
    }
    L.doors.slice(0, choices.length).forEach((d, i) => {
      const kind = choices[i];
      const info = REWARD_INFO[kind];
      addObj('door', d[0], d[1], { label: `Go: ${info.n}`, light: 50, lightCol: info.c, range: 2.4, kind2: kind, draw: drawDoor, info, depthBias: 0.1,
        onUse: (p, o) => {
          if (o.used) return; o.used = true;
          sfx('portal');
          ui.fade(() => this.enterRoom(kind === 'boss' ? 'boss' : kind));
        } });
    });
  },
  spawnBoonOrb(x, y) {
    const run = G.rift;
    addObj('boon', x, y, { label: 'Claim a Boon', light: 60, lightCol: '#ffb03a', range: 1.8, draw: drawBoonOrb,
      onUse: (p, o) => { if (o.used) return; o.used = true; o.remove = true; this.chooseBoon(); } });
  },
  chooseBoon() {
    const run = G.rift;
    const pool = BOONS.filter((b) => !(b.once && run.boons[b.id]) && !(b.cap && (run.boons[b.id] || 0) >= b.cap));
    const picks = [];
    while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(R() * pool.length), 1)[0]);
    const rar = () => { const r = R(); return r < 0.08 + run.tier * 0.01 ? 2 : r < 0.32 ? 1 : 0; };
    const opts = picks.map((b) => ({ b, r: rar() }));
    const RN = ['Common', 'Rare', 'Epic'], RC = ['#d8d0c0', '#6aa8ff', '#ff8a2a'];
    const L = ui.panel(`<div class="hdr" style="text-align:center">Choose a Boon</div><div class="row wrap" style="justify-content:center;gap:8px">${opts.map((o, i) => `<button class="box btn" data-nav data-i="${i}" ${i === 0 ? 'data-default="1"' : ''} style="width:calc(var(--u)*110);white-space:normal;text-align:center"><div style="color:${o.b.col}" class="big">${o.b.n}</div><div style="color:${RC[o.r]}">${RN[o.r]}</div><div style="margin-top:4px">${o.b.d(o.b.v[o.r])}</div>${run.boons[o.b.id] && !o.b.once ? '<div class="dim">(stacks)</div>' : ''}</button>`).join('')}</div>
      <div class="dim" style="text-align:center;margin-top:6px">Current: ${run.boonList.map((b) => esc(b)).join(', ') || 'none'}</div>`, { narrow: false, onBack: () => {} });
    L.root.style.height = 'auto';
    L.root.onclick = (e) => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      const o = opts[+b.dataset.i];
      run.boons[o.b.id] = Math.min(o.b.cap || 9, (run.boons[o.b.id] || 0) + o.b.v[o.r]);
      run.boonList.push(o.b.n);
      for (const p of G.players) p.computeStats();
      sfx('legendary'); ui.toast(`Boon: <span style="color:${o.b.col}">${o.b.n}</span>`);
      L.close();
    };
  },
  bossDown(b) {
    const run = G.rift;
    run.state = 'done';
    G.bossFight = null; G.bossCam = null;
    const L = G.level;
    const [cx, cy] = [b.x, b.y];
    const greed = 1 + (run.boons.greed || 0);
    setTimeoutG(1.2, () => {
      for (let i = 0; i < 14; i++) dropPickup(cx, cy, { gold: Math.round((10 + run.lvl * 4) * greed) });
      const first = !run.deep && !G.save.world.bosses[run.key];
      const nItems = 3 + (run.deep ? Math.floor(run.tier / 3) : 0);
      for (let i = 0; i < nItems; i++) dropPickup(cx, cy, { item: makeItem(run.lvl + 2, game.lootCalling(), { rarity: i === 0 && (first || R() < 0.25 + run.tier * 0.03) ? 3 : R() < 0.5 ? 2 : 1, legendary: first ? BOSS_LEG[run.key] : undefined }) });
      for (let i = 0; i < 2; i++) dropPickup(cx, cy, { card: bossCard(run) });
      if (!run.deep && run.key !== 'final' && !G.save.world.hearts.includes(run.key) && G.save.world.carrying !== run.key) dropPickup(cx, cy, { heart: run.key });
      if (!run.deep) G.save.world.bosses[run.key] = 1;
      if (run.deep) { G.save.endgame.best = Math.max(G.save.endgame.best, run.tier); for (const p of G.players) p.hero.glory = (p.hero.glory || 0) + 1; ui.toast(`Tier ${run.tier} cleared! +1 Glory`); }
      G.save.shards += 20 * greed;
      // exit portal
      addObj('exit', L.center[0], L.center[1] + 3, { label: 'Leave the Rift', col: run.theme.col, draw: drawPortal, light: 60, lightCol: run.theme.col, range: 1.8, onUse: () => this.exit(true) });
      if (run.key === 'final' && !run.replay) { import('./ending.js').then((m) => m.playEnding()); }
    });
  },
  exit(won) {
    const run = G.rift;
    if (G.debug) console.log('LOG rift exit ' + won + ' ' + new Error().stack.replace(/\n/g, ' | ').slice(0, 600));
    if (!run) return;
    const heart = G.entities.find((e) => e.type === 'pickup' && e.what.heart && !e.remove);
    if (heart) { heart.remove = true; story.gotHeart(heart.what.heart); }
    ui.fade(() => {
      G.rift = null; G.bossFight = null; G.bossCam = null;
      game.applyDifficulty();
      const keep = G.entities.filter((e) => e.isPlayer || e.isPet);
      G.entities = []; G.groundFx = []; G.airFx = []; G.textFx = [];
      G.level = G.overworld;
      game.populateOverworld(); farm.init(); siege.init(); story.init();
      const [x, y] = run.returnPos;
      for (const e of keep) { G.entities.push(e); e.x = x + (e.isPet ? 0.7 : e.slot * 0.6); e.y = y + 1.5; e.computeStats && e.computeStats(); }
      camera.x = x; camera.y = y;
      prebake(G.level, x, y, 2);
      game.lastBiome = -1;
      if (G.net && G.net.host && G.net.mode === 'coop') setTimeout(() => G.net.sendLevel(), 50);
      if (won && run.key !== 'final' && !run.deep) ui.hint('Return the Ember Heart to the <b>Great Lantern</b> in Hearthmere. A waystone can take you there.', 7000);
      story.refreshMarkers();
      game.save();
    });
  },
  fail() {
    const run = G.rift;
    for (const p of G.players) { p.dead = false; p.hp = p.maxHp; p.st = {}; p.toFree && p.toFree(); p.pose = 'idle'; p.hero.flask.charges = p.hero.flask.max; }
    if (run && run.deep) ui.toast(`Rift collapsed at room ${run.room}.`);
    this.exit(false);
  },
};

const BOSS_LEG = { forest: 'bramblecrown', fen: 'grulmoghide', peaks: 'ashscale', final: 'aegisdawn' };
function bossCard(run) { return { forest: 'thornmother', fen: 'bogking', peaks: 'ashwing', final: 'sera' }[run.key] || ['thornmother', 'bogking', 'ashwing'][run.seed % 3]; }

function pickAffixes(rank, run) {
  const ks = Object.keys(AFFIXES).filter((k) => k !== 'gloam');
  const a = [ks[Math.floor(R() * ks.length)]];
  if (rank === 2) { const b = ks[Math.floor(R() * ks.length)]; if (b !== a[0]) a.push(b); }
  return a;
}
const MODS = [
  { id: 'haste', n: 'Hasted foes' }, { id: 'shroud', n: 'Gloam-shrouded' }, { id: 'molten', n: 'Molten ground' }, { id: 'dark', n: 'Lightless' }, { id: 'elites', n: 'Champion packs' },
];
function pickMods(tier) {
  const n = tier < 3 ? 0 : tier < 6 ? 1 : 2;
  const pool = MODS.slice(), out = [];
  for (let i = 0; i < n; i++) out.push(pool.splice(Math.floor(R() * pool.length), 1)[0]);
  return out;
}

export function genRoomNet(d) { const L = genRoom(THEMES[d.th], d.seed, d.kind, d.room); L.netGen = d; return L; }
// ---------- room generation ----------
function genRoom(theme, seed, kind, roomNo) {
  const r = rng(seed);
  const W = kind === 'boss' ? 30 : 26, H = W;
  const L = new Level('rift', W, H, seed);
  L.dark = theme.dark + (G.rift && G.rift.mods.some((m) => m.id === 'dark') ? 0.2 : 0);
  L.tint = theme.tint;
  const cx = W / 2, cy = H / 2;
  const rad = kind === 'boss' ? 11 : 8 + r() * 2;
  // floor blob with noise
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = Math.atan2(y - cy, x - cx);
    const wob = kind === 'boss' ? 0 : Math.sin(a * 3 + r() * 0.2 + seed) * 1.6 + Math.sin(a * 5 + seed * 0.3) * 0.8;
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    const inside = d < rad + wob;
    L.ground[y * W + x] = inside ? (r() < 0.18 ? theme.alt : theme.floor) : T.VOID;
    if (!inside && d < rad + wob + 1.6) L.setBlock(x, y, theme.wall, (x * 3 + y) % 5);
  }
  // corridor stubs for entry (bottom) and exits (top)
  L.entry = [cx + 0.5, cy + rad - 1.5];
  L.center = [cx, cy];
  if (kind !== 'boss') {
    // hazards and cover
    const nh = 2 + Math.floor(r() * 3);
    for (let i = 0; i < nh; i++) {
      const a = r() * TAU, d = 2.5 + r() * (rad - 5);
      const hx = Math.floor(cx + Math.cos(a) * d), hy = Math.floor(cy + Math.sin(a) * d);
      const hr = 1 + r() * 1.2;
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= hr * hr + 0.5 && L.g(hx + x, hy + y) !== T.VOID) L.setG(hx + x, hy + y, r() < 0.5 && theme.hazard !== T.LAVA && theme.hazard !== T.VOID ? theme.hazard : theme.hazard === T.SHALLOW ? T.SHALLOW : theme.hazard);
    }
    const np = 4 + Math.floor(r() * 5);
    for (let i = 0; i < np; i++) {
      const a = r() * TAU, d = 2 + r() * (rad - 3.5);
      const px = Math.floor(cx + Math.cos(a) * d), py = Math.floor(cy + Math.sin(a) * d);
      if (L.g(px, py) === T.VOID || Math.hypot(px - L.entry[0], py - L.entry[1]) < 3) continue;
      if (r() < 0.35) L.setBlock(px, py, theme.wall, 2);
      else L.addProp(px, py, theme.props[Math.floor(r() * theme.props.length)], Math.floor(r() * 8), 'round');
    }
  } else {
    // boss arena: ring of pillars
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + 0.39;
      const px = Math.floor(cx + Math.cos(a) * (rad - 2.5)), py = Math.floor(cy + Math.sin(a) * (rad - 2.5));
      L.addProp(px, py, 'pillar', i, 'round');
    }
    for (let i = 0; i < 40; i++) { const a = r() * TAU, d = r() * (rad - 1); L.decal[Math.floor(cy + Math.sin(a) * d) * W + Math.floor(cx + Math.cos(a) * d)] = theme === THEMES.peaks ? 5 : theme === THEMES.final ? 4 : 2; }
  }
  // doors (2) at the top arc, entry clear
  const doorA = [[cx - 4.5, cy - rad + 1.8], [cx + 4.5, cy - rad + 1.8]];
  L.doors = doorA.map(([x, y]) => L.findFree(x, y, 3)).map(([x, y]) => [x, y]);
  if (kind === 'rest' || kind === 'boss') L.doors = [L.findFree(cx, cy - rad + 1.8, 3)];
  for (const [x, y] of [...L.doors, L.entry]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const tx = Math.floor(x) + dx, ty = Math.floor(y) + dy; L.removeProp(tx, ty); if (L.block[ty * W + tx] && Math.hypot(dx, dy) < 1.2) L.setBlock(tx, ty, 0); if (L.g(tx, ty) === T.VOID || L.g(tx, ty) === T.LAVA) L.setG(tx, ty, theme.floor); }
  // connectivity: only use tiles reachable from the entrance for doors and spawns
  L.recomputeAll();
  const reach = new Uint8Array(W * H);
  { const q = [Math.floor(L.entry[1]) * W + Math.floor(L.entry[0])]; reach[q[0]] = 1;
    for (let qi = 0; qi < q.length; qi++) { const i = q[qi], x = i % W, y = (i / W) | 0;
      for (const j of [i - 1, i + 1, i - W, i + W]) { const jx = j % W, jy = (j / W) | 0; if (j < 0 || j >= W * H || Math.abs(jx - x) + Math.abs(jy - y) !== 1) continue; if (!reach[j] && !L.solid[j]) { reach[j] = 1; q.push(j); } } } }
  const nearestReach = (x, y) => { let best = null, bd = 1e9; for (let i = 0; i < W * H; i++) if (reach[i]) { const tx = i % W + 0.5, ty = ((i / W) | 0) + 0.5, d = (tx - x) ** 2 + (ty - y) ** 2; if (d < bd) { bd = d; best = [tx, ty]; } } return best || [x, y]; };
  L.doors = L.doors.map(([x, y]) => nearestReach(x, y));
  if (L.doors.length === 2 && Math.hypot(L.doors[0][0] - L.doors[1][0], L.doors[0][1] - L.doors[1][1]) < 2) L.doors[1] = nearestReach(cx + 4.5, cy - 2);
  L.center = nearestReach(cx, cy);
  L.reach = reach;
  // spawn points
  L.spawns = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU + r() * 0.3, d = rad * (0.45 + r() * 0.35);
    const [sx, sy] = nearestReach(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
    if (Math.hypot(sx - L.entry[0], sy - L.entry[1]) > 5) L.spawns.push([sx, sy]);
  }
  // lights: braziers around
  const nl = kind === 'boss' ? 8 : 5;
  for (let i = 0; i < nl; i++) {
    const a = i / nl * TAU + 0.2;
    const [lx, ly] = L.findFree(cx + Math.cos(a) * (rad - 1.5), cy + Math.sin(a) * (rad - 1.5), 2);
    if ([L.entry, ...L.doors].some(([ex, ey]) => Math.hypot(ex - lx, ey - ly) < 2.2)) continue;
    if (L.addProp(Math.floor(lx), Math.floor(ly), 'brazier', 0, 'round')) L.lights.push({ x: Math.floor(lx) + 0.5, y: Math.floor(ly) + 0.5, r: 76, col: theme.light, flicker: 0.6, z: 12 });
  }
  L.recomputeAll();
  return L;
}

function drawDoor(ctx, o) {
  const [sx, sy] = camera.toScreen(o.x, o.y);
  const c = o.info.c;
  rect(ctx, sx - 12, sy - 30, 4, 30, '#3a3641'); rect(ctx, sx + 8, sy - 30, 4, 30, '#2e2a34'); rect(ctx, sx - 13, sy - 34, 26, 5, '#4a4652');
  ctx.globalAlpha = o.used ? 0.3 : 0.75 + Math.sin(G.time * 4) * 0.1;
  rect(ctx, sx - 8, sy - 29, 16, 29, shade(c, -0.55)); rect(ctx, sx - 6, sy - 27, 12, 25, shade(c, -0.3));
  ctx.globalAlpha = 1;
  ctx.font = '20px Lantern'; ctx.textAlign = 'center';
  const by = sy - 40 + Math.sin(G.time * 3) * 2;
  ctx.fillStyle = '#140c1c'; ctx.fillText(o.info.icon, sx + 1, by + 1); ctx.fillStyle = c; ctx.fillText(o.info.icon, sx, by);
  if (R() < 0.2) particle(o.x, o.y, 10 + R() * 20, 0, 0, 6, c, 0.6, { float: true });
}
function drawBoonOrb(ctx, o) {
  const [sx, sy] = camera.toScreen(o.x, o.y, 14 + Math.sin(G.time * 3) * 3);
  ellipse(ctx, sx, sy, 7, 7, '#c8402a'); ellipse(ctx, sx, sy, 5, 5, '#ffb03a'); ellipse(ctx, sx - 1, sy - 2, 2, 2, '#fff0a0');
  for (let i = 0; i < 6; i++) { const a = G.time * 2 + i; rect(ctx, sx + Math.cos(a) * 10, sy + Math.sin(a) * 5, 1, 1, '#ffe08a'); }
}
function drawShrine(ctx, o) {
  const [sx, sy] = camera.toScreen(o.x, o.y);
  ellipse(ctx, sx, sy, 14, 7, '#3a5a3a'); ellipse(ctx, sx, sy - 1, 11, 5, o.used ? '#2a3a2a' : '#6ad06a');
  rect(ctx, sx - 2, sy - 22, 4, 20, '#7b7884'); ellipse(ctx, sx, sy - 24, 4, 4, o.used ? '#3a4a3a' : '#9ad84a');
}
