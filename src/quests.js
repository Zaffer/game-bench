// Quest definitions and state machine. World/NPC specifics live in content.js.
import { G } from './state.js';
import { xpToNext } from './data.js';
import { sfx, stinger } from './snd.js';

// step: { t: text, ev: event, id/fam/tag/flag: matcher, n: count, at: 'npc:x' | 'poi:x' | 'inter:x' | fn, map }
// step with subs: [{ t, flag, at, map }] completes when every flag is set.
export const QUESTS = {
  m_wake: { main: true, name: 'Embers in the Dark', desc: 'You woke beside a dying hearth with a lantern at your hip and no memory of lighting it.',
    steps: [{ t: 'Speak with Elder Maren', ev: 'talk', id: 'elder', at: 'npc:elder' }], reward: { xpLv: 0.25 } },
  m_first: { main: true, name: 'First Light', desc: 'Gloamlings have snuffed the waystone fire by the pond. Drive them off and relight it.',
    steps: [
      { t: 'Drive off the gloamlings at the pond', ev: 'kill', tag: 'pondpack', n: 4, at: 'poi:pondCamp' },
      { t: 'Relight the waystone fire', ev: 'use', id: 'camp_pond', at: 'inter:camp_pond' },
      { t: 'Return to Elder Maren', ev: 'talk', id: 'elder', at: 'npc:elder' },
    ], reward: { xpLv: 0.6, gold: 40, sp: 1 } },
  m_beacons: { main: true, name: 'The Three Beacons', desc: 'Three Beacons once ringed the island and held the Gloam at bay. Relight them, in any order you dare.',
    steps: [
      { t: 'Relight the Beacons', subs: [
        { t: 'Whisperwood — the Rootwarren', flag: 'beacon_forest', at: 'poi:beaconForest', dun: 'warren' },
        { t: 'Saltmarsh — the Drowned Chapel', flag: 'beacon_marsh', at: 'poi:beaconMarsh', dun: 'chapel' },
        { t: 'Frostpeak — Hoarfrost Hollow', flag: 'beacon_peaks', at: 'poi:beaconPeaks', dun: 'hollow' },
      ] },
      { t: 'Return to Elder Maren', ev: 'talk', id: 'elder', at: 'npc:elder' },
    ], reward: { xpLv: 0.5, gold: 200 } },
  m_spire: { main: true, name: 'The Hollow Lantern', desc: 'The Gloamwall has parted. Beyond the Ashen Reach stands the Hollow Spire, and in it, the Lantern King.',
    steps: [
      { t: 'Pass the Gloam Gate and cross the Ashen Reach', ev: 'reach', poi: 'campAsh', r: 9, at: 'poi:campAsh' },
      { t: 'Enter the Hollow Spire', ev: 'enter', id: 'spire', at: 'poi:spire' },
      { t: 'Confront the Lantern King', ev: 'kill', mid: 'lanternking', n: 1, at: 'dun:boss', dun: 'spire' },
      { t: 'Decide the fate of the Great Lantern', ev: 'flag', flag: 'ending', at: 'dun:boss', dun: 'spire' },
    ], reward: { xpLv: 1.0, gold: 500 } },
  m_after: { main: true, name: 'What Light Remains', desc: 'The chapter is closed, but the Gloam still seeps through Rifts in the world.',
    steps: [
      { t: 'Speak with Elder Maren in Emberrest', ev: 'talk', id: 'elder', at: 'npc:elder' },
      { t: 'Close a Gloam Rift (use the Riftstone)', ev: 'rift', n: 1, at: 'inter:riftstone' },
    ], reward: { xpLv: 1, gold: 300 } },
  // ---- side quests
  s_pet: { name: 'A Friend for the Road', desc: 'Beastkeeper Odo believes no Wickbearer should walk alone.',
    steps: [
      { t: 'Choose a companion from Odo', ev: 'flag', flag: 'starterPet', at: 'npc:keeper' },
      { t: 'Befriend a wild beast (weaken it, then press the Companion key with a Kinship Charm)', ev: 'tame', n: 1 },
      { t: 'Return to Odo', ev: 'talk', id: 'keeper', at: 'npc:keeper' },
    ], reward: { xpLv: 0.6, gold: 60, mats: { treat: 3, charm: 2 } } },
  s_cards: { name: 'A Hand of Kindle', desc: 'Rook swears Kindle is the only honest game on Vael. Rook is not an honest man.',
    steps: [
      { t: 'Play a match of Kindle against Rook', ev: 'cardplay', id: 'tavern_rook', at: 'npc:rook' },
      { t: 'Win a match against any opponent', ev: 'cardwin', n: 1, at: 'npc:rook' },
    ], reward: { xpLv: 0.4, gold: 50, mats: { packCard: 2 } } },
  s_champion: { name: 'The Tavern Champion', desc: 'Vex has not lost a game of Kindle in nine years. She is bored. Entertain her.',
    steps: [{ t: 'Defeat Vex at Kindle', ev: 'cardwin', id: 'champion_vex', n: 1, at: 'npc:vex' }], reward: { xpLv: 0.6, gold: 400, mats: { packCard: 5 } } },
  s_fish: { name: 'The One That Got Away', desc: 'Old Pim has fished the pond for thirty years, chasing a glow beneath the water.',
    steps: [
      { t: 'Catch 3 fish (find ripples on the water)', ev: 'fish', n: 3, at: 'poi:pond' },
      { t: 'Catch the Lanternfish', ev: 'fish', id: 'fish_gold', n: 1, at: 'poi:pond' },
      { t: 'Show Pim the Lanternfish', ev: 'talk', id: 'fisher', at: 'npc:fisher' },
    ], reward: { xpLv: 0.6, gold: 150, legend: 'wickring' } },
  s_smith: { name: 'Star-iron', desc: 'Something fell from the sky over Frostpeak last winter. Brann wants a piece of it.',
    steps: [
      { t: 'Gather Star-iron from the crater on Frostpeak', ev: 'have', id: 'stariron', n: 3, at: 'poi:orefield' },
      { t: 'Bring the Star-iron to Brann', ev: 'talk', id: 'smith', at: 'npc:smith' },
    ], reward: { xpLv: 0.6, gold: 100, legend: 'stariron', take: { stariron: 3 } } },
  s_cook: { name: 'Hearth and Home', desc: 'Hesta will teach you to cook, if you bring her something worth cooking.',
    steps: [
      { t: 'Bring Hesta 2 Raw Meat and 2 Glowleaf', ev: 'have2', needs: { meat: 2, herb: 2 }, at: 'npc:cook' },
      { t: 'Speak with Hesta', ev: 'talk', id: 'cook', at: 'npc:cook' },
    ], reward: { xpLv: 0.5, mats: { stew: 2, feast: 1 }, take: { meat: 2, herb: 2 } } },
  s_hermit: { name: 'The Quiet Grove', desc: 'A hermit in Whisperwood says the oldest tree in the grove has begun to walk — and to rot.',
    steps: [
      { t: 'Slay the Blightbark in the grove', ev: 'kill', tag: 'blightbark', n: 1, at: 'poi:grove' },
      { t: 'Return to the hermit', ev: 'talk', id: 'hermit', at: 'npc:hermit' },
    ], reward: { xpLv: 0.6, gold: 120, item: { slot: 'charm', minRarity: 3 } } },
  s_witch: { name: 'What the Marsh Keeps', desc: 'A husk in the old ruins still answers to its name. The marsh-witch thinks he can be brought back. Others would call it mercy to end him.',
    steps: [
      { t: 'Find Captain Orrin in the marsh ruins', ev: 'talk', id: 'orrin', at: 'poi:ruins' },
      { t: 'Bring 3 Gloam Essence to the witch — or end Orrin\'s suffering', ev: 'flag', flag: 'orrinFate', at: 'npc:witch' },
    ], reward: { xpLv: 0.7, gold: 100 } },
  s_ghost: { name: 'The Watch That Never Ended', desc: 'A watchman\'s ghost still waits on Frostpeak for a signal that never came.',
    steps: [
      { t: 'Light the three signal braziers: dawn, noon, then dusk', ev: 'flag', flag: 'towerLit', at: 'poi:tower' },
      { t: 'Speak with the watchman', ev: 'talk', id: 'ghost', at: 'npc:ghost' },
    ], reward: { xpLv: 0.6, item: { slot: 'helm', minRarity: 3 } } },
  s_tablets: { name: 'Words of the Wickbearers', desc: 'Stone tablets left by those who carried the lantern before you. Each one read makes you a little more.',
    steps: [{ t: 'Find the lore tablets', ev: 'tablet', n: 8 }], reward: { xpLv: 1, legend: 'hollowlantern' } },
  s_arena: { name: 'The Emberrest League', desc: 'Odo runs a friendly league for companions. Mostly friendly.',
    steps: [{ t: 'Win league matches at the Arena', ev: 'arena', n: 5, at: 'inter:arena' }], reward: { xpLv: 0.6, gold: 300, pet: 'slimeking' } },
  s_stead: { name: 'A Hearth of Your Own', desc: 'East of Emberrest an old steading lies empty, its hearth cold since the Gloam came. Ilse says it belongs to whoever lights it.',
    steps: [
      { t: 'Kindle the cold hearth of the old steading, east of Emberrest', ev: 'flag', flag: 'camp_stead', at: 'inter:stead' },
      { t: 'Plant 3 seeds (open Build at your steading and pick a seed)', ev: 'plant', n: 3, at: 'inter:stead' },
      { t: 'Build 4 things for your home (strike trees and rocks for materials)', ev: 'build', n: 4, at: 'inter:stead' },
      { t: 'Harvest a ripe crop (they ripen while you adventure)', ev: 'harvest', n: 1, at: 'inter:stead' },
      { t: 'Tell Ilse the hearth is lit', ev: 'talk', id: 'villagerA', at: 'npc:villagerA' },
    ], reward: { xpLv: 0.6, gold: 80, mats: { seed_wheat: 4, seed_melon: 2, wood: 10 } } },
  s_siege: { name: 'What the Light Draws', desc: 'A lit hearth can be seen a long way off. Ilse\'s grandmother kept ward-lanterns for a reason.',
    steps: [
      { t: 'Dare the Gloam at your hearth and hold the steading', ev: 'siege', n: 1, at: 'inter:stead' },
      { t: 'Return to Ilse', ev: 'talk', id: 'villagerA', at: 'npc:villagerA' },
    ], reward: { xpLv: 0.7, gold: 150, mats: { seed_star: 2, essence: 3 } } },
  s_hunts: { name: 'The Night Hunts', desc: 'With the King gone, old things grow bold after dark. Three Gloamlords prowl the wilds at night.',
    steps: [{ t: 'Slay the Gloamlords (they appear only at night)', subs: [
      { t: 'Old Tusk — Goldenreach', flag: 'hunt_oldtusk', at: 'poi:hunt1' },
      { t: 'Mother Silk — Saltmarsh', flag: 'hunt_mothersilk', at: 'poi:hunt2' },
      { t: 'The Pale Wolf — Frostpeak', flag: 'hunt_palewolf', at: 'poi:hunt3' },
    ] }], reward: { xpLv: 2, gold: 800, legendRandom: true } },
};
for (const k in QUESTS) QUESTS[k].id = k;

export function qs(id) { return G.quests[id]; }
export const isActive = (id) => !!(G.quests[id] && !G.quests[id].done);
export const isDone = (id) => !!(G.quests[id] && G.quests[id].done);
export const stepOf = (id) => (isActive(id) ? G.quests[id].step : -1);
export function curStep(id) { const q = G.quests[id]; return q && !q.done ? QUESTS[id].steps[q.step] : null; }

export function startQuest(id, quiet) {
  if (G.quests[id]) return false;
  G.quests[id] = { step: 0, n: 0, done: false };
  const Q = QUESTS[id];
  if (!quiet) { G.banner && G.banner(Q.main ? 'NEW CHAPTER QUEST' : 'NEW QUEST', Q.name, 'quest'); sfx('quest'); }
  if (Q.main || !G.tracked || !isActive(G.tracked)) G.tracked = id;
  checkPassive(id);
  return true;
}
function advance(id) {
  const q = G.quests[id], Q = QUESTS[id];
  q.step++; q.n = 0;
  if (q.step >= Q.steps.length) return complete(id);
  G.toast && G.toast('Quest updated: ' + Q.steps[q.step].t, 'quest', 'quest');
  sfx('quest', { vol: 0.5, pitch: 1.2 });
  checkPassive(id);
}
function complete(id) {
  const q = G.quests[id], Q = QUESTS[id], p = G.player;
  q.done = true;
  G.banner && G.banner('QUEST COMPLETE', Q.name, 'done');
  sfx('questDone'); stinger('questdone');
  const r = Q.reward || {};
  if (G.grantReward) G.grantReward(r, Q);
  if (G.tracked === id) { const next = Object.keys(G.quests).find((k) => isActive(k) && QUESTS[k].main) || Object.keys(G.quests).find((k) => isActive(k)); G.tracked = next || null; }
  if (G.onQuestDone) G.onQuestDone(id);
}
// steps that are satisfied by state rather than by a single event
function checkPassive(id) {
  const q = G.quests[id]; if (!q || q.done) return;
  const st = QUESTS[id].steps[q.step], p = G.player;
  if (st.subs) { if (st.subs.every((s) => G.flags[s.flag])) advance(id); return; }
  if (st.ev === 'flag' && G.flags[st.flag]) return advance(id);
  if (st.ev === 'have') { q.n = Math.min(st.n, p.mats[st.id] || 0); if (q.n >= st.n) return advance(id); }
  if (st.ev === 'have2') { let ok = true; for (const k in st.needs) if ((p.mats[k] || 0) < st.needs[k]) ok = false; if (ok) return advance(id); }
  if (st.ev === 'tablet') { q.n = p.tablets || 0; if (q.n >= st.n) return advance(id); }
}
// main entry: something happened in the world
export function questEvent(ev, d = {}) {
  for (const id in G.quests) {
    const q = G.quests[id]; if (q.done) continue;
    const st = QUESTS[id].steps[q.step];
    if (st.subs) { if (ev === 'flag') checkPassive(id); continue; }
    if (ev === 'flag' || ev === 'collect' || ev === 'tablet') { checkPassive(id); if (st.ev !== ev) continue; if (ev !== 'tablet') continue; continue; }
    if (st.ev !== ev) continue;
    let ok = true;
    if (st.id !== undefined && st.id !== d.id) ok = false;
    if (st.tag && st.tag !== d.tag) ok = false;
    if (st.fam && st.fam !== d.fam) ok = false;
    if (st.mid && st.mid !== d.mid) ok = false;
    if (st.poi) ok = d.poi === st.poi;
    if (!ok) continue;
    q.n += d.n || 1;
    if (q.n >= (st.n || 1)) advance(id);
  }
}
export function setFlag(name, v = true) {
  if (G.flags[name] === v) return;
  G.flags[name] = v;
  questEvent('flag', { flag: name });
}
// resolve where the tracked quest wants the player to go: {x,y,map,label} or null
export function trackTarget() {
  const id = G.tracked; if (!id || !isActive(id)) return null;
  const q = G.quests[id], st = QUESTS[id].steps[q.step];
  let s = st;
  if (st.subs) {
    const open = st.subs.filter((x) => !G.flags[x.flag]); if (!open.length) return null;
    const p = G.player, w = G.maps.world;
    s = open[0];
    if (w && G.map === w) { let bd = 1e9; for (const o of open) { const pt = G.resolveAt(o.at, o); if (pt) { const d = Math.hypot(pt.x - p.x, pt.y - p.y); if (d < bd) { bd = d; s = o; } } } }
  }
  if (!s.at && !st.at) return null;
  return G.resolveAt ? G.resolveAt(s.at || st.at, s) : null;
}
export function questProgressText(id) {
  const q = G.quests[id]; if (!q) return '';
  if (q.done) return 'Complete';
  const st = QUESTS[id].steps[q.step];
  if (st.subs) return st.t;
  const n = st.n || 1;
  return st.t + (n > 1 ? ` (${Math.min(q.n, n)}/${n})` : '');
}
export function rewardXp(r) { return r.xpLv ? Math.round(xpToNext(Math.min(29, G.player.level)) * r.xpLv) : (r.xp || 0); }
