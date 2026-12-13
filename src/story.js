// Story, quests and NPC dialogue for Chapter One: "Lanternfall".
import { G } from './state.js';
import { ui } from './ui.js';
import { POI, VILLAGE_NPCS } from './overworld.js';
import { game, xpToNext } from './game.js';
import { makeItem } from './items.js';
import { sfx, playMusic } from './audio.js';
import { burst, ring, flashCircle, wordText, embers } from './fx.js';
import { camera } from './gfx.js';
import { esc } from './util.js';
import { dropPickup } from './objects.js';

const HEART_NAMES = { forest: 'Heart of the Wood', fen: 'Heart of the Tide', peaks: 'Heart of the Flame' };
const RIFT_LABEL = { forest: 'Thornheart Hollow (Whisperwood)', fen: 'The Drowned Sanctum (Sunken Fen)', peaks: 'Cinder Maw (Cinder Peaks)' };
const REC = { forest: 3, fen: 6, peaks: 9 };

function W() { return G.save.world; }
function S() { return W().side; }
function hero() { return G.players[0].hero; }
function npc(id) { return G.entities.find((e) => e.npcId === id); }
function reward(xpFrac, gold = 0, item = null) {
  const h = hero();
  for (const p of G.players) if (p.local) game.giveXp(p.hero, Math.round(xpToNext(p.hero.level) * xpFrac), p);
  if (gold) G.save.gold += gold;
  if (item) { const p = G.players[0]; dropPickup(p.x, p.y, { item }); }
  sfx('quest');
}

export const story = {
  init() {
    if (W().echo) game.spawnEcho();
    this.refreshMarkers();
    if (W().flags.fresh) {
      delete W().flags.fresh;
      setTimeout(() => {
        ui.areaBanner('Chapter One', 'Lanternfall');
        ui.hint(`Move with <b>WASD</b> / left stick. Talk to <b>Elder Maren</b> by the Great Lantern — follow the <b>◆</b> marker.`, 8000);
      }, 600);
    }
    if (W().ending && !W().flags.seraHome) W().flags.seraHome = 1;
    if (W().flags.seraHome) this.spawnSera();
  },
  spawnSera() {
    if (npc('sera')) return;
    import('./objects.js').then(({ addObj, drawNpc }) => {
      addObj('npc', 101.5, 103, { npcId: 'sera', kind: 'sera_freed', name: 'Sera', draw: drawNpc, label: 'Talk to Sera', range: 1.8, onUse: (p) => this.talk('sera', p) });
    });
  },
  // ---------- tracker + markers ----------
  objective() {
    const w = W(), q = w.quest;
    const n = w.hearts.length;
    switch (q) {
      case 'q_wake': return { t: 'The Guttering Light', o: ['Speak with Elder Maren at the Great Lantern'], at: npcAt('elder') };
      case 'q_trial': return { t: 'Warden’s Trial', o: ['Find Captain Ostrow at the east gate'], at: npcAt('guard') };
      case 'q_trial2': return { t: 'Warden’s Trial', o: [`Clear the Thornlings outside the east gate (${w.qstep || 0}/3)`], at: [115.5, 86.5] };
      case 'q_trial3': return { t: 'Warden’s Trial', o: ['Report back to Captain Ostrow'], at: npcAt('guard') };
      case 'q_hearts': {
        if (w.carrying) return { t: 'The Guttering Light', o: [`Return the ${HEART_NAMES[w.carrying]} to the Great Lantern`], at: [100, 100] };
        if (n >= 2 && !w.flags.siegeDone && w.flags.siegeReady) return { t: 'The Night the Gloam Came', o: [w.flags.siegeTalked ? 'Prepare defenses, then ring the Siege Bell at night' : 'Speak with Hobb the Builder about defenses'], at: w.flags.siegeTalked ? [102.5, 111.5] : npcAt('builder') };
        const left = ['forest', 'fen', 'peaks'].filter((k) => !w.hearts.includes(k));
        const lv = hero().level;
        const next = left.sort((a, b) => REC[a] - REC[b])[0];
        const ob = [`Recover the Ember Hearts (${n}/3)`];
        for (const k of ['forest', 'fen', 'peaks']) ob.push((w.hearts.includes(k) ? '✓ ' : '• ') + RIFT_LABEL[k] + (w.hearts.includes(k) ? '' : ` <span class="dim">Lv ${REC[k]}+</span>`));
        const ws = { forest: 'forest', fen: 'fen', peaks: 'peaks' }[next];
        const at = w.ws[ws] || lv >= REC[next] ? POI.rifts[next] : POI.waystones[ws];
        return { t: 'The Guttering Light', o: ob, at, done: ['forest', 'fen', 'peaks'].map((k) => w.hearts.includes(k)) };
      }
      case 'q_final': return { t: 'Lanternfall', o: [w.flags.veilOpen ? 'Enter the Hollow Spire in the Gloamheart' : 'Pass through the Gloam Veil (north-west)'], at: w.flags.veilOpen ? POI.rifts.final : POI.veil };
      case 'q_done': return { t: 'Epilogue', o: ['The Deep Rifts stir. Enter the obelisk in Hearthmere.', 'Survive a Gloam Night at the Siege Bell', 'Become the Lantern Lanes champion'], at: null };
    }
    return null;
  },
  refreshMarkers() {
    const w = W();
    const marks = {};
    if (w.quest === 'q_wake') marks.elder = '!';
    if (w.quest === 'q_trial' || w.quest === 'q_trial3') marks.guard = w.quest === 'q_trial3' ? '?' : '!';
    if (w.hearts.length >= 1) {
      if (!S().farm) marks.farmer = '!';
      if (!S().cards) marks.tavern = '!';
      if (!S().smith) marks.smith = '!';
    }
    if (w.quest !== 'q_wake' && !S().pets) marks.beast = '!';
    if (S().pets === 1 && G.save.pets.length) marks.beast = '?';
    if (S().caravan === 1 && w.side.caravanDone) marks.merchant = '?';
    if (!S().caravan && w.quest !== 'q_wake') marks.merchant = '!';
    if (w.hearts.length >= 2 && !w.flags.siegeTalked && !w.flags.siegeDone) marks.builder = '!';
    if (w.carrying) marks.elder = '';
    if (S().lore !== 2 && Object.keys(w.lore).length >= 6 && S().lore === 1) marks.elder = '?';
    if (S().cards === 1 && G.save.cards.wins >= 1) marks.tavern = '?';
    for (const n of VILLAGE_NPCS) { const o = npc(n.id); if (o) o.marker = marks[n.id] || ''; }
  },
  update(dt) {
    this._t = (this._t || 0) - dt;
    if (this._t > 0) return;
    this._t = 0.25;
    const ob = this.objective();
    if (ob) {
      G.questMarker = ob.at ? { x: ob.at[0], y: ob.at[1] } : null;
      const side = this.sideTracker();
      G.tracker = `<div class="qt">${ob.t}</div>` + ob.o.map((o) => `<div class="qo">${o}</div>`).join('') + side;
    }
    // area-triggered beats
    const p = G.players[0];
    if (!p || G.level.kind !== 'overworld') return;
    const w = W();
    if (w.hearts.length >= 3 && !w.flags.veilOpen && Math.hypot(p.x - POI.veil[0], p.y - POI.veil[1]) < 6 && w.flags.siegeDone) this.openVeil();
    if (w.hearts.length >= 2 && !w.flags.siegeReady) { w.flags.siegeReady = 1; this.refreshMarkers(); }
  },
  sideTracker() {
    const s = S(), out = [];
    if (s.pets === 1) out.push('Befriend a wild beast');
    if (s.farm === 1) out.push(`Harvest crops (${s.farmN || 0}/3)`);
    if (s.cards === 1) out.push('Win a game of Lantern Lanes');
    if (s.caravan === 1) out.push(s.caravanDone ? 'Return to Pell' : 'Find Pell’s caravan (east road)');
    if (s.smith === 1) out.push('Temper an item at the forge');
    if (s.lore === 1) out.push(`Read lore stones (${Object.keys(W().lore).length}/6)`);
    if (!out.length) return '';
    return `<div class="dim" style="margin-top:4px">${out.slice(0, 3).map((o) => '• ' + o).join('<br>')}</div>`;
  },
  journal() {
    const ob = this.objective();
    const w = W();
    let main = ob ? `<div class="gold">${ob.t}</div>` + ob.o.map((o) => `<div>${o}</div>`).join('') : '';
    main += `<div class="dim" style="margin-top:6px">${STORY_SO_FAR(w)}</div>`;
    const side = this.sideTracker().replace(/<div class="dim"[^>]*>/, '<div>');
    return { main, side };
  },
  // ---------- events ----------
  event(type, a, b) {
    const w = W();
    if (type === 'kill') {
      G.save.codex[a] = (G.save.codex[a] || 0) + 1;
      if (w.quest === 'q_trial2' && a === 'thornling' && Math.hypot(b.x - 115.5, b.y - 86.5) < 14) {
        w.qstep = (w.qstep || 0) + 1;
        if (w.qstep === 1) ui.hint(`Watch for <b>red</b> ground markings — that is where enemies will strike. ${ui.key('dodge')} to roll through attacks.`, 7000);
        if (w.qstep >= 3) { w.quest = 'q_trial3'; sfx('quest'); ui.toast('Objective complete: return to Captain Ostrow'); this.refreshMarkers(); }
      }
      if (b && b.caravan && S().caravan === 1) {
        const left = G.entities.filter((e) => e.caravan && !e.dead).length;
        if (!left) { S().caravanDone = 1; ui.toast('The caravan is safe. Return to Pell.'); sfx('quest'); this.refreshMarkers(); }
      }
      if (b && b.elite) bountyEvent('elite', b);
      bountyEvent('kill', b);
    }
    if (type === 'area' && a === 'forest' && !w.flags.forestSeen) { w.flags.forestSeen = 1; ui.hint('The Whisperwood. Find the waystone, then the rift portal: <b>Thornheart Hollow</b>.', 6000); }
    if (type === 'area' && a === 'gloam' && !w.flags.gloamSeen) { w.flags.gloamSeen = 1; ui.hint(`Shades hide in the Gloam. Their <span class="purple">shroud</span> halves your damage — burst it with <b>Lantern Flare</b> ${ui.key('flare')}.`, 8000); }
    if (type === 'tamed') { if (S().pets === 1) { ui.toast('Return to Bram'); this.refreshMarkers(); } G.save.stats.tamed++; }
    if (type === 'harvest') { if (S().farm === 1) { S().farmN = (S().farmN || 0) + 1; if (S().farmN >= 3) { S().farm = 2; ui.toast('Quest complete: Seeds of Hope'); reward(0.4, 40); G.save.farm.seeds.emberroot = (G.save.farm.seeds.emberroot || 0) + 3; G.save.farm.seeds.frostmint = (G.save.farm.seeds.frostmint || 0) + 3; } } }
    if (type === 'cardwin') { if (S().cards === 1) this.refreshMarkers(); }
    if (type === 'temper' && S().smith === 1) { S().smith = 2; ui.toast('Quest complete: Arms of the Warden'); reward(0.3, 0); G.save.shards += 20; }
    if (type === 'lore' && S().lore === 1 && Object.keys(w.lore).length >= 6) { ui.toast('Return to Elder Maren'); this.refreshMarkers(); }
    if (type === 'waystone' && a === 'forest' && w.quest === 'q_hearts') ui.hint('Waystones heal you, refill flasks and save. Use them to fast travel.', 5000);
  },
  gotHeart(h) {
    const w = W();
    w.carrying = h;
    sfx('heart');
    ui.areaBanner(HEART_NAMES[h], 'Return it to the Great Lantern');
    this.refreshMarkers();
  },
  lanternUse() {
    const w = W();
    if (w.carrying) {
      const h = w.carrying;
      w.carrying = null;
      if (!w.hearts.includes(h)) w.hearts.push(h);
      game.updateLantern();
      game.updateVeil();
      const L = G.entities.find((e) => e.objKind === 'lantern');
      sfx('heart'); camera.addShake(4);
      if (L) { ring(L.x, L.y, 6, '#ffd36b', 1.2); flashCircle(L.x, L.y, 8, '#ffd36b', 0.8); embers(L.x, L.y, 60); }
      G.flash = 0.6; G.flashCol = '#ffd36b';
      reward(0.9, 150);
      for (const p of G.players) if (p.local) { p.hero.flask.max = Math.min(6, p.hero.flask.max + 1); p.hero.flask.charges = p.hero.flask.max; }
      const n = w.hearts.length;
      const lines = HEART_LINES[n];
      ui.dialog(lines, { onClose: () => {
        ui.toast(`The Great Lantern burns brighter (${n}/3). Your lantern grows stronger: +1 flask, stronger Flare.`, 5000);
        if (n === 1) { w.flags.cards = 1; w.flags.pets = 1; ui.hint('Villagers have new things for you. Look for <b>!</b> above their heads.', 6000); }
        if (n === 3 && w.flags.siegeDone) { w.quest = 'q_final'; this.openVeilHint(); }
        this.refreshMarkers();
      } });
      game.save();
      return;
    }
    const n = w.hearts.length;
    ui.dialog([{ who: 'The Great Lantern', text: n === 3 ? 'The Lantern blazes, whole again. Its light reaches the farthest shore.' : `The Lantern gutters. ${3 - n} empty socket${3 - n === 1 ? '' : 's'} wait for their Ember Heart${3 - n === 1 ? '' : 's'}.` }]);
  },
  openVeilHint() { ui.hint('The Gloam Veil to the north-west has weakened. The Hollow Spire awaits.', 7000); },
  openVeil() {
    const w = W();
    w.flags.veilOpen = 1;
    if (w.quest !== 'q_final' && w.quest !== 'q_done') w.quest = 'q_final';
    game.updateVeil();
    const v = G.veil;
    if (v) { ring(v.x, v.y, 5, '#ffd36b', 1); flashCircle(v.x, v.y, 5, '#fff2a0', 0.6); embers(v.x, v.y, 40, '#ffd36b'); }
    sfx('flare'); camera.addShake(5);
    ui.areaBanner('The Veil Burns Away', 'The Gloamheart lies open');
  },
  veilUse() {
    const w = W();
    if (w.hearts.length >= 3 && w.flags.siegeDone) { this.openVeil(); return; }
    ui.dialog([{ who: 'The Gloam Veil', text: w.hearts.length < 3 ? `A wall of living dark. Your lantern flickers against it, but it will not yield.\n\n(The Great Lantern needs all three Ember Hearts — ${w.hearts.length}/3.)` : 'The Veil trembles, but Hearthmere must first survive the night the Gloam came. (Defend the village at the Siege Bell.)' }]);
  },
  onSiegeWon(first) {
    const w = W();
    if (first) {
      w.flags.siegeDone = 1;
      reward(0.8, 120);
      ui.dialog([
        { who: 'Captain Ostrow', text: 'Ha! They broke on our walls like waves on a rock! Hearthmere stands!' },
        { who: 'Elder Maren', text: 'Did you hear it? Beneath the howling... a voice. Sera’s voice. Calling the Gloam forward like a shepherd.' },
        { who: 'Elder Maren', text: w.hearts.length >= 3 ? 'All three Hearts burn in the Lantern. Its light has scorched the Veil thin. Go, Warden. Bring her home.' : 'Bring back the last Heart. When the Lantern is whole, its light will burn away the Veil.' },
      ], { onClose: () => { if (w.hearts.length >= 3) { w.quest = 'q_final'; this.openVeilHint(); } this.refreshMarkers(); } });
    }
  },
  newGamePlus() {
    ui.confirm('Relive the chapter at Ember Tier? You keep your hero, gear, companions, cards and village — but the Hearts are lost again and every foe is far stronger (+10 levels per tier).', () => {
      const S0 = G.save, w = S0.world;
      S0.endgame.ng = (S0.endgame.ng || 0) + 1;
      Object.assign(w, { hearts: [], bosses: {}, quest: 'q_hearts', qstep: 0, carrying: null, ending: 0, opened: {}, echo: null });
      for (const k of ['veilOpen', 'siegeDone', 'siegeReady', 'siegeTalked', 'seraHome']) delete w.flags[k];
      const sera = G.entities.find((e) => e.npcId === 'sera'); if (sera) sera.remove = true;
      game.applyDifficulty(); game.updateLantern(); game.updateVeil();
      for (const e of G.entities) if (e.objKind === 'chest') e.used = false;
      for (const e of G.entities) if (e.objKind === 'rift') e.done = false;
      import('./spawns.js').then((m) => m.initSpawns(true));
      this.refreshMarkers(); game.save();
      ui.areaBanner(`Ember Tier ${S0.endgame.ng}`, 'The Hearts have been stolen once more');
    });
  },
  onFinalWon() {
    const w = W();
    w.quest = 'q_done'; w.ending = 1; w.flags.endgame = 1; w.flags.seraHome = 1;
    game.updateLantern();
    const ob = G.entities.find((e) => e.objKind === 'obelisk'); if (ob) ob.sealed = false;
    reward(1.5, 500);
  },
  // ---------- dialogue ----------
  talk(id, p) {
    const w = W(), s = S();
    const sh = (name, args) => () => ui.open(name, Object.assign({ p }, args || {}));
    switch (id) {
      case 'elder': {
        if (w.quest === 'q_wake') {
          ui.dialog([
            { who: 'Elder Maren', text: 'You’re awake. Good. Look at it, child — the Great Lantern. Three hundred years it has burned, and now it gutters like a candle stub.' },
            { who: 'Elder Maren', text: 'Sera took the three Ember Hearts. My Sera. Your teacher. I don’t know why. I only know the dark has grown bold since.' },
            { who: 'Elder Maren', text: 'One Heart was hidden in the Whisperwood, east. One in the Sunken Fen, west. One beneath the Cinder Peaks, south. Something foul has nested on each of them.' },
            { who: 'Elder Maren', text: 'You carry Sera’s second lantern. Its light can burst the Gloam’s shroud. But first — Captain Ostrow is at the east gate. Let him see if your arm is as steady as your heart.' },
          ], { onClose: () => { w.quest = 'q_trial'; this.refreshMarkers(); ui.hint('Follow the <b>◆</b> on your minimap to the east gate.', 5000); } });
          return;
        }
        if (s.lore === 1 && Object.keys(w.lore).length >= 6) {
          s.lore = 2;
          ui.dialog([{ who: 'Elder Maren', text: 'You’ve read the old stones. Then you know the Wardens were never meant to fight the dark — only to keep a light burning in it. Take this. It was Sera’s, when she was small.' }], { onClose: () => reward(0.5, 0, makeItem(Math.max(5, hero().level), hero().calling, { rarity: 3, legendary: 'lostlantern' })) });
          return;
        }
        const opts = [{ t: 'Ask about the Gloam', fn: () => ui.dialog([{ who: 'Elder Maren', text: 'The Gloam is the dark between the stars. Not evil, perhaps — but hungry. Its creatures wear a shroud that turns aside steel and spell alike. Your Lantern Flare burns it away.' }]) },
          { t: 'Ask about Sera', fn: () => ui.dialog([{ who: 'Elder Maren', text: w.ending ? 'She is home. Every evening she sits by the Lantern and tells it stories. I think it listens.' : 'She was the best of us. Brave, stubborn, kind. In the weeks before she left she stopped sleeping. She said the dark was talking to her in my voice.' }]) }];
        if (!s.lore && w.quest !== 'q_trial') opts.push({ t: 'Ask about the old stones', fn: () => { s.lore = 1; ui.dialog([{ who: 'Elder Maren', text: 'Lore stones are scattered across the isle — the Wardens carved their wisdom into them. Read six and come back to me. There is something I’d like you to have.' }]); } });
        if (w.ending) opts.push({ t: `Begin Ember Tier ${(G.save.endgame.ng || 0) + 1} (New Game+)`, fn: () => this.newGamePlus() });
        opts.push({ t: 'Farewell', fn: () => {} });
        ui.dialog([{ who: 'Elder Maren', text: w.ending ? 'The Lantern has never burned so bright, Warden. Thank you.' : `The Lantern holds ${w.hearts.length} of 3 Hearts. Every one you return gives us more nights.` }], { options: opts });
        return;
      }
      case 'guard': {
        if (w.quest === 'q_trial' || w.quest === 'q_wake') {
          ui.dialog([
            { who: 'Captain Ostrow', text: 'So you’re Sera’s apprentice. Thornlings have crept up to the east gate again — little brambly things, but they bite.' },
            { who: 'Captain Ostrow', html: `Clear them out. Remember: <span class="gold">attack</span> ${ui.key('attack')}, <span class="gold">dodge-roll</span> ${ui.key('dodge')} through red markings, and use your <span class="gold">skills</span> ${ui.key('skill1')}. Roll at the last moment and the world slows — a <span class="gold">perfect dodge</span>.` },
          ], { onClose: () => { w.quest = 'q_trial2'; w.qstep = 0; this.refreshMarkers(); import('./spawns.js').then((m) => m.respawnTutorial()); } });
          return;
        }
        if (w.quest === 'q_trial3') {
          ui.dialog([
            { who: 'Captain Ostrow', text: 'Not bad at all! You’ve Sera’s footwork. Here, take this — better than that rusty thing.' },
            { who: 'Captain Ostrow', text: 'Three Hearts, three nests of monsters. The Whisperwood is gentlest — go there first. Touch the waystones you find; they’ll carry you home in a blink.' },
          ], { onClose: () => { w.quest = 'q_hearts'; reward(0.6, 25, makeItem(2, hero().calling, { slot: 'weapon', rarity: 1 })); this.refreshMarkers(); ui.hint(`Equip new gear in your inventory ${ui.key('inventory')}.`, 6000); } });
          return;
        }
        const opts = [{ t: 'Tips for combat', fn: () => ui.dialog(TIPS.map((t) => ({ who: 'Captain Ostrow', html: t }))) }];
        if (w.flags.siegeDone) opts.unshift({ t: 'Gloam Nights (endless siege)', fn: sh('siegeMenu') });
        opts.push({ t: 'Farewell', fn: () => {} });
        ui.dialog([{ who: 'Captain Ostrow', text: w.flags.siegeDone ? 'The walls hold, thanks to you. The Gloam still comes some nights — ring the bell when you’re ready to meet it.' : 'Stay sharp out there, Warden.' }], { options: opts });
        return;
      }
      case 'beast': {
        if (!s.pets) {
          ui.dialog([
            { who: 'Bram the Beastkeeper', text: 'Ho there! The wild beasts out there aren’t Gloam-spawn — they’re just frightened. Foxlings, mossbacks, glimmermoths...' },
            { who: 'Bram the Beastkeeper', html: 'Wear one down until it’s <span class="gold">weak</span>, then offer it a <span class="gold">treat</span> and it may follow you home. Here — take a few. Companions fight beside you, and in my pen they train and battle!' },
          ], { onClose: () => { s.pets = 1; w.flags.pets = 1; G.save.petTreats += 3; ui.toast('+3 Treats'); this.refreshMarkers(); } });
          return;
        }
        if (s.pets === 1 && G.save.pets.length) {
          s.pets = 2;
          ui.dialog([{ who: 'Bram the Beastkeeper', text: 'Look at that! It trusts you already. Bring your companions to my pen to train them — and when they’re ready, test them against my students in the arena.' }], { onClose: () => { reward(0.4, 30); this.refreshMarkers(); } });
          return;
        }
        ui.open('beastkeeper', { p });
        return;
      }
      case 'farmer': {
        if (w.hearts.length < 1) { ui.dialog([{ who: 'Wren the Farmer', text: 'Nothing grows in this half-light. When the Lantern burns brighter, come see me — I’ll have work for you.' }]); return; }
        if (!s.farm) {
          ui.dialog([{ who: 'Wren the Farmer', text: 'Feel that? Warmth! The Lantern’s reaching my fields again. Here are some seeds. Plant them in the soil by my cart, water them, and they’ll grow even while you’re away.' },
            { who: 'Wren the Farmer', text: 'Sunwheat makes treats for beasts. Heartberries brew into stronger flasks. Emberroot and frostmint — Ilsa can cook those into meals that’ll make you fight like a bear.' }], { onClose: () => { s.farm = 1; G.save.farm.seeds.sunwheat = (G.save.farm.seeds.sunwheat || 0) + 3; G.save.farm.seeds.heartberry = (G.save.farm.seeds.heartberry || 0) + 2; this.refreshMarkers(); } });
          return;
        }
        ui.open('farmer', { p });
        return;
      }
      case 'tavern': {
        if (w.hearts.length < 1) { ui.dialog([{ who: 'Ilsa', text: 'The Gutter & Flame is open, love — though the mood’s grim. Bring some light back to this village and I’ll teach you a game.' }], { options: [{ t: 'Cook a meal', fn: sh('cook') }, { t: 'Farewell', fn: () => {} }] }); return; }
        if (!s.cards) {
          ui.dialog([{ who: 'Ilsa', text: 'Ever played Lantern Lanes? Three lanes, six turns. Play your cards, and whoever has the most power in two lanes wins.' },
            { who: 'Ilsa', text: 'Every beast you fell leaves a little of itself behind — a card. Here’s a starter deck. Win a game against my regulars and I’ll make it worth your while.' }], { onClose: () => { s.cards = 1; w.flags.cards = 1; import('./cards.js').then((m) => m.giveStarter()); this.refreshMarkers(); } });
          return;
        }
        if (s.cards === 1 && G.save.cards.wins >= 1) {
          s.cards = 2;
          ui.dialog([{ who: 'Ilsa', text: 'Ha! A natural. Here, a booster for your trouble. Beat all my regulars and you can challenge me — the Tavern Champion.' }], { onClose: () => { reward(0.3, 0); import('./cards.js').then((m) => m.givePack(2)); this.refreshMarkers(); } });
          return;
        }
        ui.open('tavern', { p });
        return;
      }
      case 'smith': {
        if (w.hearts.length >= 1 && !s.smith) {
          ui.dialog([{ who: 'Dagna the Smith', text: 'Heard you brought a Heart home. Then you’ll be needing better steel. Salvage what you don’t need into shards, bring me ore, and I’ll temper your gear.' }], { onClose: () => { s.smith = 1; G.save.mats.ore += 3; G.save.shards += 10; ui.toast('+3 Ore, +10 Shards'); this.refreshMarkers(); ui.open('smith', { p }); } });
          return;
        }
        ui.open('smith', { p });
        return;
      }
      case 'merchant': {
        if (!s.caravan && w.quest !== 'q_wake') {
          ui.dialog([{ who: 'Pell the Peddler', text: 'Warden! My caravan — bandits jumped it on the road south-east of the village. Gloam-touched, they were, eyes like coals. If you could see them off... I’d be ever so grateful. Discount-grateful!' }], { onClose: () => { s.caravan = 1; this.refreshMarkers(); } });
          return;
        }
        if (s.caravan === 1 && s.caravanDone) {
          s.caravan = 2;
          ui.dialog([{ who: 'Pell the Peddler', text: 'My wares! My lovely wares! You have my thanks — and twenty percent off, forever.' }], { onClose: () => { reward(0.5, 80); this.refreshMarkers(); ui.open('merchant', { p }); } });
          return;
        }
        ui.open('merchant', { p });
        return;
      }
      case 'builder': {
        if (w.hearts.length >= 2 && !w.flags.siegeTalked && !w.flags.siegeDone) {
          ui.dialog([{ who: 'Hobb the Builder', text: 'Warden — the scouts say the Gloam is massing in the north. It’ll come for the Lantern on the next dark night. We need walls, towers, traps.' },
            { who: 'Hobb the Builder', html: 'I’ve set aside some timber and stone. Open <span class="gold">Build</span> to place defenses around the Lantern, then ring the <span class="gold">Siege Bell</span> south of the square when you’re ready. Wood and stone come from logs and outcrops out in the wilds.' }],
          { onClose: () => { w.flags.siegeTalked = 1; G.save.mats.wood += 20; G.save.mats.stone += 15; ui.toast('+20 Wood, +15 Stone'); this.refreshMarkers(); ui.open('builder', { p }); } });
          return;
        }
        ui.open('builder', { p });
        return;
      }
      case 'sera': {
        ui.dialog(SERA_LINES[Math.floor(Math.random() * SERA_LINES.length)].map((t) => ({ who: 'Sera', text: t })));
        return;
      }
    }
  },
};

function npcAt(id) { const n = VILLAGE_NPCS.find((v) => v.id === id); return n ? n.at : null; }

const TIPS = [
  'Red markings on the ground show where an attack will land. When they fill, it hits. <span class="gold">Roll through them.</span>',
  'Every foe has <span class="gold">poise</span> — the yellow line under their health. Heavy blows break it, and a <span class="gold">staggered</span> foe takes 50% more damage.',
  'Elements react: <span class="ember">Fire</span> on frozen foes <span class="gold">MELTS</span>. <span class="purple">Storm</span> on burning foes <span class="gold">OVERLOADS</span>. <span class="blue">Frost</span> on wet foes <span class="gold">FREEZES</span>. Storm on wet foes <span class="gold">CONDUCTS</span>.',
  'Your flask refills at waystones, and kills slowly fill it too. Elites fill it faster.',
  'Shrouded Gloam creatures shrug off most damage. A <span class="gold">Lantern Flare</span> burns the shroud away.',
];

const HEART_LINES = {
  1: [{ who: 'Elder Maren', text: 'The Heart of the Wood! Feel it, child — the warmth in the stones. The Lantern remembers how to burn.' },
    { who: 'Elder Maren', text: 'The village will wake up now. Wren will want her fields back, and Ilsa her card table. Go see them — there’s more to keeping a light than fighting for it.' }],
  2: [{ who: 'Elder Maren', text: 'Two Hearts. The Lantern’s light reaches the palisade again.' },
    { who: 'Elder Maren', text: 'But the Gloam has noticed. Hobb says something is massing to the north. Speak with him — we must be ready for the night it comes.' }],
  3: [{ who: 'Elder Maren', text: 'All three. Oh... look at it. I haven’t seen it burn like this since I was a girl.' },
    { who: 'Elder Maren', text: 'The light reaches the Gloamheart now. The Veil will not hold against it. Sera is in there, at the Hollow Spire. I know it.' },
    { who: 'Elder Maren', text: 'Whatever she has become... bring her home, if you can. And if you can’t — bring yourself home.' }],
};
const SERA_LINES = [
  ['The Gloam isn’t a monster. It’s a lonely thing — the dark between the stars, cold for so long.', 'It wanted the Hearts because it wanted to be warm. I thought... if I gave it what it wanted, it would leave us be.'],
  ['You fought well. Better than I taught you. Keep the lantern burning, apprentice.'],
  ['The rifts still breathe beneath the isle. The Gloam remembers the warmth now. It will keep reaching.', 'Go into the Deep Rifts. Every one you close is a night we sleep without fear.'],
  ['Mother tells me you play Lantern Lanes now. I used to beat everyone at the Gutter & Flame. Including Ilsa. Don’t tell her I said that.'],
];
function STORY_SO_FAR(w) {
  const n = w.hearts.length;
  if (w.ending) return 'Sera has returned to Hearthmere and the Great Lantern blazes whole. Yet the Deep Rifts still breathe beneath the isle...';
  if (w.quest === 'q_final') return 'The Lantern burns whole. The Veil has thinned. Sera waits in the Hollow Spire.';
  if (n === 0) return 'Sera, the last Warden, has stolen the three Ember Hearts. The Great Lantern is guttering, and the Gloam grows bold.';
  return `${n} of 3 Ember Hearts have been returned to the Great Lantern. Its light grows, and so does the Gloam’s attention.`;
}

// ---------- bounties ----------
function bountyEvent(kind, mob) {
  const b = G.save.world.bounty;
  if (!b || b.done) return;
  if (b.kind === kind && (!b.mob || (mob && mob.mobId === b.mob))) {
    b.n++;
    if (b.n >= b.need) { b.done = 1; ui.toast('Bounty complete! Claim it at the Bounty Board.'); sfx('quest'); }
  }
}
