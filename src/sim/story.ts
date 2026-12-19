// Story director: stages, NPCs, interactions, spawning, surges, rest, endings, endgame.
import { Ent, K, PS, AS, TEAM } from './ent';
import type { World } from './world';
import { DAY_LEN } from './world';
import { Zone, POI, T, type Exit, TIDE_HIGH } from './map';
import { RNG, dist, TAU, clamp } from './util';
import { spawnObj, spawnNpc, spawnTurret, spawnArea, dropLoot, spawnPet } from './objs';
import { makeUnique, makeWeapon, rollItem, SKILL, draftKnacks, type Char } from './items';
import { respawn } from './player';
import { fishStart, deedState } from './actions';
import { setSt } from './enemies';

/** Letters the sea kept (bottles on the flats). */
export const LETTERS: [string, string][] = [
  ['A letter home', '"Ma — the pay is good and the captain is fair. Home by herring season. Keep my boots by the door. — T."'],
  ['A mate\'s note', '"We saw a light where the chart shows rock. The mate says lighthouse. I say the chart was drawn by men who had been there."'],
  ['To Anna', '"If the sea gives you this and not me, sell the fiddle. Do not wait on the wall. — J."'],
  ['A receipt', '"Lowmark harbour dues, paid in full, the brig Petrel. Signed: H. Hale, clerk to the Reeve."'],
  ['Torn page', '"They rowed out to us before the hull had settled. I thought: rescue. They brought hooks."'],
  ['Day three', '"Day three on the Teeth. Water gone. Something walks the flats at night in a diving dress, carrying a lamp. We do not call to it."'],
  ['For Pip', '"My little Pip — your father mends nets for the town now. They are good to us here. I do not ask where the timber comes from."'],
  ['A copybook', 'A child\'s hand, over and over: "The sea gives." Underneath, an adult\'s: "It does not. We take."'],
];
/** Ships whose nameboards still lie out on the flats. */
export const SHIPS: [string, number][] = [['Petrel', 29], ['Anna Lee', 27], ['Good Hope', 24], ['Calliope', 22], ['Saint Brigid', 19], ['Tern', 17], ['Halcyon', 14], ['Mary Ellen', 11], ['Providence', 9], ['Dunlin', 6], ['Fair Wind', 3], ['Sorrow\'s End', 1]];
const FIND_MODEL: Record<string, string> = { dig: 'dig_spot', bottle: 'bottle', board: 'nameboard', net: 'net_pile' };
const FIND_HOLD: Record<string, number> = { dig: 0.7, bottle: 0.35, board: 0.35, net: 0.9 };

export const HEARTS: [number, number][] = [[-15, 3], [4, -16], [15, -2]];
export interface JournalEntry { id: string; title: string; lines: string[]; done: boolean }
type Table = [string, number, number, number?][]; // def, min, max, chanceHidden
const TABLES: Record<string, { lvl: number; list: Table; elite?: number }> = {
  tutorial: { lvl: 1, list: [['scuttler', 1, 1]] },
  strand: { lvl: 1, list: [['scuttler', 2, 3, 0.3], ['gull', 0, 1], ['spitter', 0, 1]] },
  strand2: { lvl: 2, list: [['scuttler', 1, 2, 0.4], ['urchin', 1, 2], ['spitter', 0, 1], ['gull', 0, 2]], elite: 0.12 },
  teeth: { lvl: 3, list: [['urchin', 1, 2], ['spitter', 1, 2], ['scuttler', 1, 2, 0.5], ['eel', 0, 1], ['gull', 0, 1]], elite: 0.15 },
  boneyard: { lvl: 3, list: [['w_deck', 1, 2], ['w_harp', 0, 1], ['jelly', 0, 2], ['scuttler', 0, 2, 0.5]], elite: 0.1 },
  boneyard_elite: { lvl: 4, list: [['w_brute', 1, 1], ['w_lamp', 1, 1], ['w_deck', 1, 2]] },
  tangle: { lvl: 3, list: [['eel', 1, 2], ['jelly', 1, 2], ['scuttler', 1, 2, 0.6], ['angler', 0, 1]], elite: 0.12 },
  deepflats: { lvl: 5, list: [['w_brute', 0, 1], ['w_deck', 1, 2], ['w_harp', 1, 1], ['jelly', 1, 2], ['angler', 0, 1], ['hullback', 0, 1]], elite: 0.2 },
  matron: { lvl: 4, list: [] },
  heart0: { lvl: 3, list: [['w_deck', 1, 2], ['jelly', 2, 2], ['eel', 0, 1]] }, heart1: { lvl: 3, list: [['w_harp', 1, 1], ['w_deck', 1, 1], ['jelly', 2, 2]] }, heart2: { lvl: 3, list: [['w_lamp', 1, 1], ['w_deck', 2, 2], ['jelly', 1, 2]] },
};

export class Story {
  stage = 'wake';
  journal: JournalEntry[] = [];
  beacons: Record<string, number> = { beacon0: 1 };
  respawnAt = 'start';
  cleared = new Set<number>();
  taken = new Set<string>();   // per-day pickups (crates, boxes)
  surge: { waves: [string, number][][]; i: number; t: number; alive: number; level: number; story: boolean } | null = null;
  lanternId = 0;
  t = 0; sceneT = 0; scene = '';
  msgCd = 0;
  barkT: Record<string, number> = {};
  hints: Record<string, number> = {};
  complete = false; ending = ''; savedStage = '';
  rngDay = new RNG(1);
  constructor(public w: World) {}

  // ---------------------------------------------------------------- journal
  note(id: string, title: string, line: string, done = false) {
    let j = this.journal.find((x) => x.id === id);
    if (!j) { j = { id, title, lines: [], done: false }; this.journal.unshift(j); }
    if (!j.lines.includes(line)) j.lines.push(line);
    j.done = done || j.done; j.title = title;
    this.w.emit({ t: 'journal', s: title, s2: line }); this.w.sfx('quest');
  }
  leads() { const f = this.w.flags; return (f.lead_candle ? 1 : 0) + (f.lead_stern ? 1 : 0) + (f.lead_tangle ? 1 : 0); }
  enemyLevel() { return 1 + this.leads() + (this.w.flags.rank ?? 0) * 2 + (this.complete ? 2 : 0); }
  lootTier(defTier: number) { let lv = 0; for (const p of this.w.players) lv = Math.max(lv, p.pl!.char.level); return clamp(1 + Math.floor(lv / 2) + (defTier >= 4 ? 1 : 0) + (this.w.flags.rank ?? 0), 1, 12); }

  /** One-line objective + world target, for the HUD compass hint and the agent API. */
  objective(): { text: string; zone: string; x: number; y: number }[] {
    const f = this.w.flags; const out: { text: string; zone: string; x: number; y: number }[] = [];
    const ow = this.w.getZone('overworld').markers;
    const add = (text: string, x: number, y: number, zone = 'overworld') => out.push({ text, zone, x, y });
    if (f.stern_flood && this.w.zone.id === 'stern') { const x = this.w.zone.exits[0]; add('The hold is flooding. Climb out!', x.x, x.y, 'stern'); return out; }
    if (this.w.zone.id === 'deeps') { const me = this.w.players[0]; let best: Ent | null = null, bd = 1e9; let n = 0; for (const e of this.w.ents) if (e.k === K.Enemy && e.alive) { n++; const d = me ? dist(e.x, e.y, me.x, me.y) : 0; if (d < bd) { bd = d; best = e; } } if (best) add(n <= 3 ? `Something still moves here (${n}).` : `Clear the fathom (${n} left), then choose: deeper, or out.`, best.x, best.y, 'deeps'); else { const st = this.w.ents.find((e) => e.k === K.Obj && e.data?.use === 'descend'); if (st) add('The fathom is clear. Descend, or climb out with what you have.', st.x, st.y, 'deeps'); } return out; }
    switch (this.stage) {
      case 'wake': add('Search the wreck. Someone is alive by the bow.', ow.cook.x, ow.cook.y); break;
      case 'strand': if (!this.beacons.beacon1) add('Head west toward the bell. Light the cairn on the way.', ow.beacon1.x, ow.beacon1.y); else add('The tide is turning. Reach Lowmark.', ow.gate.x + 3, ow.gate.y); break;
      case 'surge': add('Hold the gate lantern.', ow.lantern.x + 6, ow.lantern.y); break;
      case 'town': add('Look at the wall of names by the tavern in Lowmark.', 31.4, 118.1); break;
      case 'leads':
        if (this.leads() >= 3 && !f.long_ebb) add('Rest. Something is coming with the next tide.', ow.bed.x, ow.bed.y);
        if (!f.lead_candle) { if (this.w.zone.id === 'cave') add('Climb through the sea-cave.', 30, 6, 'cave'); else if (this.w.zone.id === 'lighthouse') add('Read the keeper\'s ledger.', 8, 5, 'lighthouse'); else add('"The light moved." The Candle, north. A sea-cave at low tide.', POI.cave[0] + 4, POI.cave[1] - 8); }
        if (!f.lead_stern) { if (this.w.zone.id === 'stern') add('Find the captain.', 30, 8, 'stern'); else add('"Where is the captain?" The stern, in the Boneyard, north-east.', POI.stern[0] + 0.4, POI.stern[1] + 2.4); }
        if (!f.lead_tangle) { const left = HEARTS.map((h2, i) => ({ h2, i })).filter((q) => !f['heart' + q.i]); if (dist(this.w.players[0]?.x ?? 0, this.w.players[0]?.y ?? 0, POI.sinkhole[0], POI.sinkhole[1]) > 40 || !left.length) add(left.length ? '"What comes up with the tide?" Follow the singing, south-east.' : 'Face what rises from the sinkhole.', POI.sinkhole[0] - 6, POI.sinkhole[1] - 6); else for (const q of left) add('Burn out the singing nests.', POI.sinkhole[0] + q.h2[0], POI.sinkhole[1] + q.h2[1]); }
        break;
      case 'ebb': if (!f.has_lamp && f.reeve_called) { const rv = this.w.ents.find((e) => e.data?.reeve && e.alive); if (rv) add('Put the Reeve down.', rv.x, rv.y); else add('Meet Ansel at the gate.', ow.gate.x + 0.3, ow.gate.y + 0.9); } else if (!f.has_lamp) add('Meet Ansel at the gate.', ow.gate.x + 0.3, ow.gate.y + 0.9); else if (this.w.zone.id === 'trench') add('Carry the lamp down. End it.', 30, 20, 'trench'); else add('Carry the lamp east, into the Trench.', 236, 132); break;
      case 'choice': add('Decide what becomes of the light.', 30, 16, 'trench'); break;
      case 'end': { const bo = this.bounty(); const be = this.w.ents.find((e) => e.data?.bounty && e.alive); if (bo && be) add(`Bounty: ${bo.name}, seen in ${bo.where}.`, be.x, be.y); else add('The tide is yours. Bounties and deeds: the notice board' + (f.bounties ? ` (${f.bounties} taken)` : '') + '.', ow.board.x, ow.board.y - 1);
        { const dx2 = this.w.getZone('overworld').exits.find((x) => x.to === 'deeps'); if (dx2) add(f.deepsBest ? `The Deeps: fathom ${f.deepsBest} reached.` : 'The Deeps: a chain by the far cairn. The ferry lands there.', dx2.x, dx2.y + 1); }
        add(f.surgeBest ? `The storm bell: surge ${f.surgeBest} broken.` : 'The storm bell, and the Ring.', ow.bell.x, ow.bell.y); break; }
    }
    if (f.sail === 1 && this.w.zone.id === 'overworld') add('Your choice: a ship steers for the false light. Feed a lit beacon on the flats to warn her, or stay behind the wall.', ow.beacon1.x, ow.beacon1.y);
    if (f.mender_met && !f.mender_done && this.w.zone.id === 'overworld' && this.stage !== 'end') add('The Net-Mender follows your light. Lowmark\'s gate is west.', f.mender_x ?? ow.gate.x, f.mender_y ?? ow.gate.y);
    return out;
  }

  // ---------------------------------------------------------------- zone population
  onZone(z: Zone) {
    const w = this.w;
    if (z.id === 'overworld') this.populateOverworld(z); else this.populateInterior(z);
    for (const p of w.players) if (p.pl!.char.pet) spawnPet(w, p);
    // what the sea took where you fell is still lying there
    for (const p of w.players) this.restoreLost(p);
  }
  restoreLost(p: Ent) { const w = this.w; const L = (p.pl!.char as any).lost; if (L && L.zone === w.zone.id && !w.ents.some((o) => o.k === K.Area && o.def === 'haulmark' && o.owner === p.id)) { const o = spawnArea(w, 'haulmark', L.x, L.y, 0.5, 1e9, p); o.data = { haul: (L.haul ?? []).slice(), zone: w.zone.id, brass: L.brass | 0 }; } }
  onPlayerJoin(p: Ent) { if (p.pl!.char.pet) spawnPet(this.w, p); this.restoreLost(p); if (this.stage !== 'wake' && p.pl!.char.level === 1 && this.w.players.length > 1) this.catchUp(p); }
  private catchUp(p: Ent) { // late joiners get a kit near the host's level
    const host = this.w.players[0]; if (!host || host === p) return; const c = p.pl!.char, hc = host.pl!.char;
    c.level = Math.max(1, hc.level); c.pendingKnacks = 0; for (let i = 0; i < Math.floor(c.level / 2) - 1; i++) { const pick = draftKnacks(this.w.rng, c)[0]; if (pick) c.knacks.push(pick); } if (c.level >= 2) c.pendingKnacks = 1; c.skills = hc.skills.slice(); c.slots = hc.slots.slice();
    const ht = Math.max(1, hc.gear.weapon.tier);
    { const taken = new Set(this.w.players.filter((q) => q !== p).map((q) => q.pl!.char.gear.weapon.wc)); const wc2 = (['cutlass', 'gaff', 'hatchet', 'maul'] as const).find((k) => !taken.has(k)) ?? 'cutlass'; c.gear.weapon = makeWeapon(wc2, ht, 1); } c.gear.weapon.ups = Math.max(0, (hc.gear.weapon.ups ?? 0) - 1); // a newcomer does not turn up with the skipper's own weapon
    // a newcomer is kitted out like one of the crew: coat, hat, a share of brass, then their own pick from Tally's rack
    if (!c.gear.coat) c.gear.coat = rollItem(this.w.rng, Math.max(1, ht - 1), { slot: 'coat', minRar: 1 });
    if (!c.gear.hat && hc.gear.hat) c.gear.hat = rollItem(this.w.rng, Math.max(1, ht - 1), { slot: 'hat', minRar: 1 });
    c.brass = Math.max(c.brass, 30 + Math.floor(hc.brass * 0.4));
    this.w.recalc(p); p.hp = p.maxHp;
    if (this.w.flags.surge1 && !c.seen.rack) { const slot = p.pl!.slot; this.after(0.8, () => { if (p.alive && !c.seen.rack && !this.bossFight() && !this.w.flags.surge) this.w.emit({ t: 'ui', s: 'rack', slot, a: 1 }); }); }
  }

  private populateOverworld(z: Zone) {
    const w = this.w, f = w.flags, m = z.markers;
    // interactables bound to props
    for (const k of Object.keys(m)) {
      if (k.startsWith('beacon')) { const p = z.propByTag(k); if (!p) continue; if (this.beacons[k] && p.model === 'beacon_off') z.swapProp(p, 'beacon_on'); spawnObj(w, 'beacon', p.x, p.y, { use: 'beacon', hold: this.beacons[k] ? 0 : 0.9, r: 0.7, tag: k }); spawnObj(w, 'rest', p.x - 1.6, p.y + 1.2, { use: 'rest', hold: 0.6, r: 0.5, tag: k }); }
      if (k.startsWith('chest')) { const i = +k.slice(5); spawnObj(w, 'chest', m[k].x, m[k].y, { model: f['chest' + i] ? 'chest_open' : 'chest', use: f['chest' + i] ? '' : 'chest', hold: 0.35, r: 0.5, solid: true, tag: k, data: { i } }); }
      if (k.startsWith('fish')) spawnObj(w, 'fishspot', m[k].x, m[k].y, { use: 'fish', r: 0.8, tag: k });
      if (k.startsWith('socket')) this.spawnSocket(z, +k.slice(6));
    }
    spawnObj(w, 'rest', m.bed.x, m.bed.y - 0.4, { use: 'rest', hold: 0.6, r: 0.9, tag: 'beacon0' });
    spawnObj(w, 'pot', m.pot.x - 0.6, m.pot.y - 0.8, { use: 'cook', r: 0.7 });
    this.spawnFinds();
    spawnObj(w, 'cards', m.cards.x, m.cards.y - 1.1, { use: 'cards', r: 0.7 });
    if (f.ending === 1) { const nb = z.propByTag('nameboards'); if (nb && !nb.hidden) z.removeProp(nb); } else spawnObj(w, 'nameboards', 31, 116.6, { use: 'boards', r: 1.6 });
    spawnObj(w, 'board', m.board.x, m.board.y - 1, { use: 'bounty', r: 0.6 });
    spawnObj(w, 'skiff', m.ferry.x + 0.8, m.ferry.y + 1.6, { use: 'ferry', r: 1.6 });
    spawnObj(w, 'ring', m.ring.x, m.ring.y, { use: 'ring', r: 1.2 });
    spawnObj(w, 'bell', m.bell.x, m.bell.y - 0.6, { use: 'stormbell', hold: 1.2, r: 0.9 });
    for (let i = 0; i < 6; i++) { const p = z.propByTag('plot' + i); if (p) spawnObj(w, 'plot', p.x, p.y, { use: 'plot', r: 0.8, data: { i }, tag: 'plot' + i }); }
    // townsfolk
    const N = (id: string, model: string, mk: string, name: string, face = 0.8) => { const e = spawnNpc(w, id, model, m[mk].x, m[mk].y, name, face); return e; };
    if (!f.odd_buried) { const c = N('cook', 'npc_cook', 'cook', 'Odd, ship\'s cook', 2.5); c.data.pose = 'down'; c.data.poseFrame = f.cook_dead ? 4 : 3; }
    else spawnObj(w, 'grave', m.cook.x, m.cook.y, { model: 'grave1', r: 0.45, solid: true });
    if (f.town_intro && !f.mender_done && !w.ents.some((e) => e.data?.mender)) this.spawnMender(f.mender_x ?? POI.beacon2[0] + 8, f.mender_y ?? POI.beacon2[1] + 4);
    N('hale', 'npc_hale', 'hale', 'Hale, harbour-mistress', 0.2);
    N('tally', 'npc_tally', 'tally', 'Tally, salvage-master', 1.2); N('brannock', 'npc_brannock', 'brannock', 'Brannock, smith', 1.4); N('pip', 'npc_pip', 'pip', 'Pip', 1.0);
    N('ferry', 'npc_ferry', 'ferry', 'Ferryman', 3.0);
    if (f.long_ebb && !f.ending) { const a = spawnNpc(w, 'ansel', 'npc_ansel', m.gate.x + 0.3, m.gate.y + 0.9, 'Ansel, keeper', 2.6); void a; }
    const idle: [number, number, string][] = [[41, 126, 'npc_town1'], [47, 119, 'npc_town2'], [33, 131, 'npc_town3'], [38, 120.4, 'npc_town2'], [25, 127, 'npc_town1']];
    idle.forEach((p, i) => { const e = spawnNpc(w, 'folk' + i, p[2], p[0], p[1], ['Mab, gaffer', 'Old Tar', 'Quick Sal', 'Jory, dockhand', 'Widow Kerr', 'Ned, lamp-boy', 'Corrin, cooper', 'Aunt Bessa'][i % 8], i * 1.3); e.pal = i % 2 ? 7 : 8; });
    // the gate lantern exists as a target during surges
    // salvage + breakables at wrecks (per-day)
    this.rngDay = new RNG(w.day * 7919 + 13);
    const r = this.rngDay; let ci = 0;
    for (const p of z.props) {
      if (!p.model.startsWith('hull_')) continue; ci++;
      const far = p.x > 160 ? 2 : p.x > 120 ? 1 : 0;
      if (r.chance(0.55)) { const id = 'crate' + ci; const x = p.x + r.range(-2.5, 2.5), y = p.y + r.range(1.6, 3); if (!this.taken.has(id) && z.free(x, y, 0.5)) spawnObj(w, 'crate', x, y, { model: 'crate1', use: 'haul', hold: 0.3, r: 0.4, solid: true, tag: id, data: { tier: 1 + far } }); }
      for (let i = 0; i < 2; i++) if (r.chance(0.6)) { const id = 'box' + ci + '_' + i; const x = p.x + r.range(-3, 3), y = p.y + r.range(1.6, 3.4); if (!this.taken.has(id) && z.free(x, y, 0.5)) { const oil = r.chance(0.3); spawnObj(w, oil ? 'barrel_oil' : r.chance(0.25) ? 'barrel' : 'box', x, y, { model: oil ? 'barrel_oil' : 'crate2', hp: 8, r: 0.38, solid: true, tag: id, data: { breakable: true } }).model = oil ? 'barrel_oil' : 'crate2'; } }
    }
    // tutorial dressing at the Marigold
    if (this.stage === 'wake') {
      const [wx, wy] = POI.wreck;
      for (const [x, y] of [[wx - 4.6, wy + 2.6], [wx - 5.2, wy + 3.5], [wx - 4.9, wy + 4.4], [wx - 7.5, wy + 1.4]]) spawnObj(w, 'box', x, y, { model: 'crate2', hp: 8, r: 0.38, solid: true, data: { breakable: true } });
      spawnObj(w, 'barrel_oil', wx - 14.5, wy - 0.5, { model: 'barrel_oil', hp: 8, r: 0.38, solid: true, data: { breakable: true } });
    }
    // story objects
    if (!f.lead_tangle) {
      spawnObj(w, 'note', POI.sinkhole[0] - 12.5, POI.sinkhole[1] - 9.5, { model: 'divesuit', use: 'divernote', r: 0.6, solid: true });
      HEARTS.forEach((h2, i) => { if (f['heart' + i]) return; const o = spawnObj(w, 'bloomheart', POI.sinkhole[0] + h2[0], POI.sinkhole[1] + h2[1], { model: 'bloom_pod2', hp: 110, r: 0.6, solid: true, tag: 'heart' + i, data: { breakable: true } }); o.lightR = 4; o.lightC = [0.3, 0.9, 0.8]; });
    }
    this.restock(z, true);
  }

  private spawnSocket(z: Zone, i: number) {
    const w = this.w, f = w.flags; const mk = z.markers['socket' + i]; const kinds = ['ballista', 'ballista', 'ballista', 'ballista', 'barricade', 'barricade', 'barricade', 'oil', 'oil', 'lure', 'lure'];
    const built = f['sock' + i] ?? (i === 0 ? 1 : 0); const kind = f['sockk' + i] ?? kinds[i]; // any socket takes any defence; the sign suggests one
    if (!built) { if (f.surge1) spawnObj(w, 'socket', mk.x, mk.y, { use: 'build', r: 0.6, model: 'sign_post', data: { i, kind }, tag: 'sock' + i }); return; }
    if (kind === 'ballista') { const t = spawnTurret(w, mk.x, mk.y, null, 1e9, 14 + 6 * built + this.enemyLevel() * 3); t.s = 'sock' + i; t.maxHp = t.hp = 9999; }
    else if (kind === 'barricade') { const o = spawnObj(w, 'barricade', mk.x, mk.y, { model: 'barricade', r: 0.7, solid: true, tag: 'sock' + i }); o.maxHp = 0; }
    else if (kind === 'oil') { spawnObj(w, 'oiltrap', mk.x, mk.y, { model: 'oil_trap', r: 0.8, tag: 'sock' + i }); }
    else if (kind === 'lure') { spawnObj(w, 'lurepost', mk.x, mk.y, { model: 'lure_lamp', r: 0.3, solid: true, tag: 'sock' + i }); }
  }

  bounty(): { name: string; def: string; x: number; y: number; where: string } | null {
    const w = this.w; if (!this.complete || w.flags['bounty' + w.day]) return null;
    const B: [string, string][] = [['Old Snapper', 'hullback'], ['The Widowmaker', 'angler'], ['Bosun Graves', 'w_brute'], ['Caltrop', 'urchin'], ['Mother Lash', 'eel'], ['The Quartermaster', 'w_lamp']];
    const P: [number, number, string][] = [[206, 140, 'the deep flats, east'], [186, 66, 'the Boneyard'], [150, 208, 'the Tangle'], [128, 40, 'the Teeth'], [132, 124, 'the mid Strand'], [212, 110, 'the trench lip']];
    const b = B[w.day % B.length], p = P[(w.day * 5 + 2) % P.length]; return { name: b[0], def: b[1], x: p[0], y: p[1], where: p[2] };
  }
  /** (Re)spawn creatures from spawn points. Each tide restocks the flats. */
  restock(z: Zone, initial = false) {
    const w = this.w; if (z.id !== 'overworld') return;
    if (this.stage === 'surge' || w.flags.surge) return;
    const bo = this.bounty();
    if (bo && !w.ents.some((e) => e.data?.bounty)) { let x = bo.x, y = bo.y; for (let k = 0; k < 20 && !(z.free(x, y, 1.2) && z.eAt(x, y) < 1.1 && z.eAt(x, y) > 0.15); k++) { x = bo.x + w.rng.range(-6, 6); y = bo.y + w.rng.range(-6, 6); } const e = w.spawnEnemy(bo.def, x, y, { lvl: this.enemyLevel() + 3, elite: true, tag: 'bounty' }); e.maxHp = e.hp = Math.round(e.maxHp * 2.2); e.data.bounty = bo.name; e.data.title = bo.name.toUpperCase(); e.ai!.boss = true; e.ai!.homeX = x; e.ai!.homeY = y; w.bossId = e.id; }
    z.spawns.forEach((s, i) => {
      if (this.cleared.has(i)) return;
      if (s.table === 'tutorial' && this.stage !== 'wake') return;
      if (s.table.startsWith('heart')) { if (w.flags.lead_tangle || w.flags[s.table]) return; }
      if (s.table === 'matron') { if (!w.flags.lead_tangle && !w.ents.some((e) => e.def === 'matron')) { const b = w.spawnEnemy('matron', s.x, s.y, { lvl: 3 + this.leads(), tag: 's' + i }); b.ai!.st = AS.Hidden; } return; }
      if (!initial && w.nearestPlayer(s.x, s.y, 22)) return;
      if (w.ents.some((e) => e.k === K.Enemy && e.alive && e.ai!.spawnTag === 's' + i)) return;
      const tb = TABLES[s.table]; const r = new RNG(w.day * 131 + i * 977 + 5);
      const lvl = tb.lvl + this.leads() + (w.flags.rank ?? 0) * 2 + (this.complete ? 1 : 0);
      let left = s.n; let eliteDone = false;
      for (const [def, lo, hi, hid] of tb.list) {
        let n = r.int(lo, hi); if (s.table === 'tutorial') n = s.n; n = Math.min(n, left); left -= n;
        for (let j = 0; j < n; j++) {
          let x = s.x, y = s.y, ok = false;
          for (let k = 0; k < 8 && !ok; k++) { const an = r.range(0, TAU), rr = r.range(0, s.rad); x = s.x + Math.cos(an) * rr; y = s.y + Math.sin(an) * rr; ok = z.free(x, y, 0.6) && z.eAt(x, y) < 1.1; }
          if (!ok) continue;
          const elite = !eliteDone && !!tb.elite && r.chance(tb.elite) && def !== 'jelly' && def !== 'gull'; if (elite) eliteDone = true;
          const e = w.spawnEnemy(def, x, y, { lvl, elite, tag: 's' + i, hidden: def === 'scuttler' && !!hid && r.chance(hid) && s.table !== 'tutorial' });
          if (def === 'scuttler' && z.tAt(x, y) === 6) e.pal = elite ? 4 : 5;
          if (s.table === 'tutorial') { e.maxHp = e.hp = Math.round(e.maxHp * 0.55); e.maxPoise = e.poise = 10; }
        }
      }
    });
  }

  /** the three ways the story can end, standing in the Trench (also after a reload at that moment) */
  spawnChoice() { const w = this.w; if (w.ents.some((o) => o.k === K.Obj && o.def === 'choice')) return; spawnObj(w, 'choice', 26, 15.5, { model: 'anvil', use: 'end_smash', hold: 1.2, r: 0.7, solid: true }); spawnObj(w, 'choice', 30, 13.5, { model: 'vent', use: 'end_sink', hold: 1.2, r: 0.7, solid: true }); spawnObj(w, 'choice', 34, 15.5, { model: 'crate_stack', use: 'end_carry', hold: 1.2, r: 0.7, solid: true }); }
  private populateInterior(z: Zone) {
    const w = this.w, f = w.flags;
    if (z.id === 'trench' && this.stage === 'choice') { this.spawnChoice(); return; }
    for (const s of z.spawns) {
      if (s.tag && f['dead_' + s.tag]) continue;
      if (s.table.startsWith('boss:')) { w.spawnEnemy(s.table.slice(5), s.x, s.y, { lvl: 3 + this.leads() + (z.id === 'trench' ? 2 : 0), tag: s.tag }); continue; }
      if (s.table.startsWith('obj:')) { const [, def, model, use] = s.table.split(':'); if (s.tag && f['got_' + s.tag]) continue; spawnObj(w, def, s.x, s.y, { model, use, r: def === 'bellhang' ? 0.45 : 0.6, solid: def !== 'lampspot' && def !== 'bellhang', hold: 0.3, tag: s.tag, hp: def === 'box' || def === 'barrel_oil' ? 8 : 0, data: def === 'box' || def === 'barrel_oil' ? { breakable: true } : def === 'chest' ? { i: s.tag } : {} }); continue; }
      if (s.table.startsWith('npc:')) { const [, id, model, name] = s.table.split(':'); spawnNpc(w, id, model, s.x, s.y, name, 1.2); continue; }
      const parts = s.table.split(','); const lvl = 2 + this.leads() + (z.id === 'trench' ? 3 : 0) + (z.id === 'deeps' ? (f.deepsFloor ?? 1) : 0) + (f.rank ?? 0) * 2;
      for (let i = 0; i < s.n; i++) { const def = parts[i % parts.length]; const an = (i / s.n) * TAU; const e = w.spawnEnemy(def.replace('!', ''), s.x + Math.cos(an) * s.rad * 0.6, s.y + Math.sin(an) * s.rad * 0.6, { lvl, elite: def.endsWith('!'), tag: s.tag }); if (def.startsWith('angler')) e.ai!.st = AS.Hidden; }
    }
  }

  // ---------------------------------------------------------------- prompts & interaction
  exitOpen(x: Exit): true | string {
    const w = this.w, f = w.flags;
    if (x.need === 'complete') { if (!this.complete) return ''; if (x.to === 'deeps' && !f.deepsFloor) { f.deepsFloor = 1; w.zones.delete('deeps'); for (const k of Object.keys(f)) if (/^(dead_d\d|got_deeps)/.test(k)) delete f[k]; } }
    if (x.need === 'candle_key' && !f.candle_key) return 'Barred from inside';
    if (x.need === 'long_ebb' && !f.long_ebb) return 'The sea still covers it';
    if (x.need === 'long_ebb' && !f.has_lamp) return 'You need the lamp';
    if (x.need === 'boss_dead' && w.bossId && w.get(w.bossId)?.alive) return 'No way out';
    if (x.lowTideOnly && w.tide > 0.5) return 'Flooded. Wait for the ebb';
    if (w.flags.surge) return 'Not now';
    for (const e of w.ents) if (e.k === K.Enemy && e.alive && e.ai!.boss && !e.data?.bounty && e.ai!.st !== AS.Hidden && e.ai!.st !== AS.Idle && w.players.some((p) => Math.hypot(p.x - e.x, p.y - e.y) < 24)) return 'No way out';
    return true;
  }
  promptFor(o: Ent, p: Ent): string {
    const f = this.w.flags, c = p.pl!.char;
    switch (o.data.use) {
      case 'dig': return this.w.depthAt(o.x, o.y) > 0.08 ? '' : 'Dig';
      case 'bottle': return this.w.depthAt(o.x, o.y) > 0.08 ? '' : 'Uncork the bottle';
      case 'board': return this.w.depthAt(o.x, o.y) > 0.08 ? '' : 'Read the nameboard';
      case 'net': return this.w.depthAt(o.x, o.y) > 0.08 ? '' : 'Cut it free';
      case 'beacon': return this.beacons[o.s] ? (f.sail === 1 && Math.hypot(o.x - POI.town[0], o.y - POI.town[1]) > 26 ? 'Feed the beacon: warn the ship' : '') : 'Light the beacon';
      case 'rest': return this.beacons[o.s] ? 'Rest until the ebb' : '';
      case 'chest': return 'Open';
      case 'haul': return c.haul.length < p.pl!.stats.haulMax ? 'Shoulder the crate' : 'Hands full';
      case 'fish': return this.w.depthAt(o.x, o.y) > 0.03 ? 'Fish' : '';
      case 'cook': return 'Cook';
      case 'cards': return f.town_intro ? 'Play Tidelines' : '';
      case 'boards': return 'Look at the wall';
      case 'bounty': return this.complete ? 'Bounties' : f.surge1 ? 'Read the notices' : '';
      case 'ferry': return '';
      case 'ring': return f.surge1 && !this.w.ents.some((o: Ent) => o.def === 'duelist' && o.alive) ? 'The Ring' : '';
      case 'stormbell': return this.complete && !f.surge ? 'Ring the storm bell' : '';
      case 'plot': return f.surge1 ? 'Tend the plot' : '';
      case 'build': return 'Build defence';
      case 'divernote': return f.note_diver ? '' : 'Search the diving suit';
      case 'read': return o.s === 'log' && this.w.ents.some((q) => q.def === 'captain' && q.alive) ? '' : 'Read';
      case 'lampspot': return f.lampAt === o.s ? 'Take the lamp' : 'Hang the lamp here';
      case 'ringbell': return o.s === 'bellhook' ? 'Look at the empty hook' : 'Ring the bell of the ' + SHIPS[+o.s.slice(4)][0];
      case 'end_smash': return 'Smash the lamp';
      case 'end_carry': return 'Carry it back to Hale';
      case 'end_sink': return 'Give it to the deep';
      case 'descend': return this.w.ents.some((e) => e.k === K.Enemy && e.alive) ? 'Something still moves here' : 'Descend deeper';
      case 'surface': return 'Climb out with your haul';
      case 'stairs': return 'Climb';
    }
    return '';
  }
  npcPrompt(n: Ent, p: Ent): string {
    void p; if (n.def === 'cook') return !this.w.flags.cook_dead ? 'Kneel' : this.w.flags.surge1 && !this.w.flags.odd_buried ? 'Bury Odd' : '';
    if ((n.def === 'ansel' || n.def === 'hale') && this.w.ents.some((e) => e.data?.reeve && e.alive)) return '';
    if (n.def.startsWith('folk')) return 'Talk';
    if (n.def === 'ferry') return 'Ferry';
    return 'Talk';
  }
  /** A scrap at Pip's pen ends: the stray is down, or your pet is. */
  sparEnd(e: Ent, win: boolean) {
    const w = this.w; const owner = w.get(e.data.owner); const tier = e.data.tier ?? 0; const name = e.data.title ?? 'THE STRAY'; if (w.bossId === e.id) w.bossId = 0; e.data.spar = 0;
    if (!win) { e.remove = true; w.emit({ t: 'banner', s: 'SCRAP LOST', s2: 'A feed, a nap, and try again.' }); this.bark(this.npc('pip'), 'Aw. He needs a nap. So do you.', 4); return; }
    if (owner && owner.pl) { const c = owner.pl.char as any; const first = (c.spar ?? 0) <= tier; if (first) c.spar = tier + 1; const pet = c.pet; const brass = first ? 20 + tier * 20 : 6;
      c.brass += brass; if (pet) { if (first && pet.lvl < 10) { pet.lvl++; pet.xp = 0; } else pet.xp += 12; spawnPet(w, owner); }
      w.emit({ t: 'banner', s: 'SCRAP WON', s2: `${pet?.name ?? 'Your pet'} stands over ${name.charAt(0) + name.slice(1).toLowerCase()}.` }); w.emit({ t: 'toast', s: `<span class="gold">+${brass}◈</span>` + (first && pet ? ` · ${pet.name} grew to level ${pet.lvl}` : ''), slot: owner.pl.slot });
      this.bark(this.npc('pip'), tier >= 3 ? 'Nobody beats the Admiral! Nobody! ...You did.' : ['Mops will sulk all week.', 'The Duchess is pretending she let you.', 'Old Barnacle respects you now. That is rare.'][tier] ?? 'Again!', 4.5); w.sfx('pet_happy', e.x, e.y); w.emit({ t: 'save' }); }
  }
  // ---- Pip's father: a Wearer who only mends. He turns toward lantern light; walk him home.
  spawnMender(x: number, y: number) {
    const w = this.w; const z = w.zone; for (let k = 0; k < 30 && !z.free(x, y, 0.6); k++) { x += w.rng.range(-1.5, 1.5); y += w.rng.range(-1.5, 1.5); }
    const e = w.spawnEnemy('w_deck', x, y, { lvl: 1, tag: 'mender' }); e.team = TEAM.NONE; e.pal = 10; e.data.mender = 1; e.data.met = w.flags.mender_met ? 1 : 0; e.maxHp = e.hp = 9999; e.lightR = 1.6; e.lightC = [0.5, 0.9, 0.8]; e.ai!.alert = 0; return e;
  }
  /** Where the lead sailor would run to at the turn: the nearest lit cairn, or the town gate. */
  nearestFire(): { name: string; d: number; dir: string } | null {
    const w = this.w, p = w.players[0]; if (!p || w.zone.id !== 'overworld') return null; const m = w.zone.markers;
    const NAMES: Record<string, string> = { beacon0: 'Lowmark gate', beacon1: 'the strand cairn', beacon2: 'the north cairn', beacon3: 'the Tangle cairn', beacon4: 'the far cairn' };
    let best: { name: string; d: number; dir: string } | null = null;
    for (const k of Object.keys(NAMES)) { if (k !== 'beacon0' && !this.beacons[k]) continue; const q = k === 'beacon0' ? m.gate : m[k]; if (!q) continue; const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (best && d >= best.d) continue; const a = Math.atan2(dy, dx); const dir = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]; best = { name: NAMES[k], d, dir }; }
    return best;
  }
  omenSeen(e: Ent) {
    const w = this.w; w.flags.omen_seen = 1; w.sfx('wearer_moan', e.x, e.y);
    this.say('omen', [['you', 'One of ours. The carpenter. He is not looking at me.'], ['you', 'He is looking at the light on the shore.']], undefined, true);
  }
  menderMet(e: Ent) {
    const w = this.w; w.flags.mender_met = 1; w.sfx('wearer_moan', e.x, e.y);
    this.say('mender1', [['you', 'A Wearer. Sitting in the wet, mending a net that is not there.'], ['you', 'It does not reach for me. It turns its lamp-head toward my lantern, and waits.'], ['you', 'Pip said her father went out for his net.']]);
    this.note('q_mender', 'The Net-Mender', 'A Wearer out on the flats that only mends. It follows lantern light. Lowmark\'s gate is west.');
    for (const q of w.players) w.emit({ t: 'toast', s: 'He follows your light. <span class="teal">Walk him home</span> — or leave him to his net.', slot: q.pl!.slot });
  }
  menderHome(e: Ent) {
    const w = this.w, f = w.flags; if (f.mender_done) return; f.mender_done = 1; e.remove = true; w.sfx('story_sting');
    this.say('mender2', [['pip', '...Dad?'], ['pip', 'He is still mending. Look. He is still mending.'], ['hale', 'Boathouse. Lock the door behind him.'], ['hale', '...And leave the child a lamp.']]);
    this.note('q_mender', 'The Net-Mender', 'We walked Pip\'s father home by lantern light. He sits in the boathouse and mends. Pip brings him a lamp every night.', true);
    w.giveXp(160, e.x, e.y); this.giveRelic(1);
    for (const q of w.players) { const pet = q.pl!.char.pet; if (pet) { pet.lvl = Math.min(10, pet.lvl + 2); spawnPet(w, q); w.emit({ t: 'toast', s: `Pip hugs ${pet.name}. <span class="gold">+2 levels</span>`, slot: q.pl!.slot }); } }
    w.emit({ t: 'save' });
  }
  /** A short staged exchange, shown as a dialogue strip. The sim never waits for it (co-op and online stay live). */
  say(id: string, lines: [string, string][], then?: () => void, free = false) {
    const w = this.w; if (this.hints['scene_' + id]) { then?.(); return; } this.hints['scene_' + id] = 1;
    // staged scenes hold the world still (letterbox, camera on the speaker) until read or skipped; `free` ones are passing remarks
    const block = !free && !w.headless;
    let dur = 0.6; for (const [, t] of lines) dur += t.length / 55 + 1.5 + t.length * 0.032;
    if (block) { w.cine = dur * 1.5 + 4; w.cineId = id; }
    if (then || block) { const tm = { t: block ? dur * 1.5 + 3.5 : w.headless ? 0.5 : dur, f: () => { delete this.sceneCb[id]; if (w.cineId === id) { w.cine = 0; w.cineId = ''; } then?.(); } }; this.timers.push(tm); this.sceneCb[id] = tm; }
    w.emit({ t: 'scene', s: id, b: block ? 1 : 0, o: lines.map(([who, text]) => { const n = who === 'you' ? undefined : w.ents.find((e) => e.k === K.Npc && e.def === who); if (who === 'reeve') { const rv = w.ents.find((e) => e.data?.reeve); return { who: 'The Reeve', text, id: rv?.id ?? 0, model: 'reeve' }; } return { who: who === 'you' ? '' : n ? n.s.split(',')[0] : who, text, id: n?.id ?? 0, model: n?.model ?? '' }; }) });
  }
  timers: { t: number; f: () => void }[] = []; sceneCb: Record<string, { t: number; f: () => void }> = {};
  /** a client finished reading (or skipped) a scene: run its follow-up now */
  sceneDone(id: string) { const tm = this.sceneCb[id]; if (tm) tm.t = Math.min(tm.t, 0.35); }
  after(t: number, f: () => void) { this.timers.push({ t, f }); }
  tickTimers(dt: number) { if (this.timers.length) { for (const tm of this.timers) tm.t -= dt; const due = this.timers.filter((tm) => tm.t <= 0); this.timers = this.timers.filter((tm) => tm.t > 0); for (const tm of due) tm.f(); } }
  /** a short held beat on something (a boss rising): letterbox, camera pushes in, nobody moves */
  beat(e: Ent, secs = 1.7) { const w = this.w; if (w.headless || w.cine > 0) return; w.cine = secs; w.cineId = 'beat' + e.id; w.emit({ t: 'cine', id: e.id, a: secs }); }
  bark(n: Ent | undefined, text: string, dur = 3.2) { if (!n) return; n.talk = text; n.talkT = dur; this.w.emit({ t: 'bark', id: n.id, s: text, x: n.x, y: n.y }); }
  npc(id: string) { return this.w.ents.find((e) => e.k === K.Npc && e.def === id); }

  talk(n: Ent, p: Ent) {
    const w = this.w, f = w.flags, c = p.pl!.char, slot = p.pl!.slot;
    const ui = (s: string) => w.emit({ t: 'ui', s, slot, id: n.id });
    switch (n.def) {
      case 'cook':
        if (f.cook_dead && f.surge1 && !f.odd_buried) {
          f.odd_buried = 1; n.remove = true; spawnObj(w, 'grave', n.x, n.y, { model: 'grave1', r: 0.45, solid: true }); w.emit({ t: 'burst', x: n.x, y: n.y, s: 'sand' }); w.sfx('build', n.x, n.y); w.sfx('story_sting');
          this.say('odd', [['you', 'Odd fed forty of us off a stove the size of a hat.'], ['you', 'He saw the light move before any of us. Nobody listened to the cook.'], ['you', 'Above the tide-line, then. With his ladle. Rest easy.']]);
          this.note('q_odd', 'Odd', 'We buried the cook above the tide-line with his ladle. A hot meal sits longer in the belly now. It seems right.', true); w.giveXp(90, n.x, n.y);
          for (const q of w.players) w.emit({ t: 'toast', s: '<span class="gold">Odd\'s ladle</span> — meals last twice as long', slot: q.pl!.slot });
          break;
        }
        if (!f.cook_dead) { this.bark(n, 'That light... it moved.', 4); f.cook_dead = 1; n.data.poseFrame = 4; w.sfx('story_sting'); this.note('q_light', '"The light moved."', 'Odd saw it before we struck. Lights do not move.'); this.stage = 'strand'; this.note('q_survive', 'Wrecked', 'The Marigold is gone. A bell tolls in the west.'); }
        break;
      case 'hale':
        if (this.stage === 'surge') this.bark(n, 'Hold the lantern!');
        else if (!f.town_intro) { this.bark(n, 'You fight. Good. Tally will kit you.'); }
        else if (f.read_manifest && !f.told_manifest) { f.told_manifest = 1; this.say('manifest_h', [['you', 'The Marigold carried grain. Relief, for Lowmark.'], ['hale', 'I read every manifest the sea brings me.'], ['hale', 'Charity comes once. The tide comes twice a day.']], undefined, true); }
        else if (f.long_ebb && !f.ending) this.bark(n, 'Every town on this coast starved. Not mine.', 4.5);
        else if (f.ending === 2) this.bark(n, 'Partners, then. Light it at dusk.', 4);
        else if (f.ending === 1) this.bark(n, 'So we starve honest.', 4);
        else if (f.ending === 3) this.bark(n, 'Dark nights. Nothing at the wall. I do not know what to do with quiet.', 5);
        else if (this.leads() >= 1) this.bark(n, 'Stay off the Candle. I will not say it twice.', 4);
        else this.bark(n, 'Sea gives. Sea takes. Work, and you eat.', 4);
        break;
      case 'tally':
        if (!c.skills.includes('flaskfire')) { this.learn(p, 'flaskfire'); this.bark(n, 'Lamp-oil. Burns anything dry. Take it.'); }
        if (f.surge1 && !c.seen.rack) { this.bark(n, c.gear.weapon.name.includes('Oar') ? 'That oar won\'t do. Pick from the rack.' : 'New hands pick from the rack. No charge.'); ui('rack'); break; }
        ui('shop'); break;
      case 'brannock':
        if (f.surge1 && !c.skills.includes('ballista')) { this.learn(p, 'ballista'); this.bark(n, 'You held the wall. Take a ballista.'); }
        ui('smith'); break;
      case 'pip':
        if (!c.pet) { this.bark(n, 'They like you! Pick one. Be nice.'); ui('petpick'); } else { if (!c.skills.includes('net')) { this.learn(p, 'net'); this.bark(n, 'Dad\'s net. He doesn\'t need it now.'); } ui('pet'); }
        break;
      case 'ansel':
        if (f.bells && !f.told_bells && f.lead_candle && !(f.long_ebb && !f.has_lamp)) { f.told_bells = 1; this.say('bells_a', [['you', 'The bells, under your floor.'], ['ansel', 'I could not melt them. I could not ring them. So I hung them.'], ['ansel', f.bell_hook ? 'The empty hook is the Marigold\'s. I put it up the night you struck.' : 'There is a hook down there with nothing on it yet. I put it up the night you struck.']], undefined, true); break; }
        if (f.long_ebb && !f.has_lamp) {
          if (w.cine > 0) break;
          if (f.reeve_called && (this.sceneCb.ebb || w.ents.some((e) => e.def === 'duelist' && e.alive))) { this.bark(n, 'I cannot. You must.', 3); break; }
          f.reeve_called = 1; delete this.hints.scene_ebb; w.sfx('story_sting');
          this.say('ebb', f.reeve_seen ? [['hale', 'Again, Reeve.']] : [['ansel', 'The sea has gone out past the horizon. It is drawing breath.'], ['ansel', 'It follows this lamp. Carry it down into the Trench, and it will never come here.'], ['hale', 'That lamp fed this town for thirty years. Every town on this coast starved. Not mine.'], ['hale', 'Reeve. They do not leave with it.'], ['reeve', 'Thirty winters I have carried what she decides. One more is no weight.']], () => {
            if (w.zone.id !== 'overworld' || f.has_lamp) { f.reeve_called = 0; return; }
            f.reeve_seen = 1; const m = w.zone.markers.gate; let rx = m.x + 5.5, ry = m.y + 0.2; if (!w.zone.free(rx, ry, 0.6)) { rx = m.x - 3; ry = m.y - 0.4; } const e = w.spawnEnemy('duelist', rx, ry, { lvl: this.enemyLevel() + 1, tag: 'reeve' }); e.model = 'reeve'; e.pal = 0; e.r = 0.42; e.h = 2.3; e.data.woke = true; e.data.reeve = 1; e.data.title = 'THE REEVE'; e.ai!.alert = 1; setSt(e, AS.Chase); e.ai!.stT = -1; e.ai!.homeX = m.x; e.ai!.homeY = m.y; e.ai!.tgt = w.players[0].id; e.maxHp = e.hp = Math.round(e.maxHp * 2.6); e.maxPoise = e.poise = e.maxPoise * 2.6; w.bossId = e.id; if (f.bossck_reeve) { e.hp = Math.round(e.maxHp * 0.5); e.data.gate = 1; e.data.fury = 1; }
            w.emit({ t: 'boss', s: 'THE REEVE', s2: "Hale's law in Lowmark", id: e.id }); w.sfx('roar', e.x, e.y); this.beat(e, 1.8);
          });
        }
        else if (w.zone.id === 'lighthouse') this.bark(n, f.lead_candle ? 'Thirty years. I kept count.' : 'Hale holds the oil. I hold the match.', 4.5);
        else this.bark(n, 'East. Before the sea remembers.', 4);
        break;
      case 'ferry': ui('ferry'); break;
      default: {
        const lines = f.ending === 1 ? ['No more boards on that wall.', 'A ship passed. It just... passed.', 'We will manage. We did before.'] : f.ending === 2 ? ['New board going up tonight.', 'Don\'t look at me like that.', 'Brass is brass.'] : f.ending === 3 ? ['Ansel never came back.', 'The dark is quiet now.', 'Who lights it, with him gone?'] : this.stage === 'surge' ? ['Get to the wall!', 'They come for the light!'] : ['Tide\'s your clock here.', 'Don\'t be on the flats at dusk.', 'Good salvage lately.', 'You\'re the ones off the Marigold?', 'Shells turn a blade. Hook \'em over.', 'The kelp sings some nights.', 'Oil burns. Water carries lightning.', 'The drowned ones chase a light. Any light.', 'Gulls will thieve your pickings.'];
        this.bark(n, lines[(n.id + Math.floor(w.time / 7)) % lines.length]);
      }
    }
  }
  learn(p: Ent, id: string) {
    const w = this.w;
    for (const q of w.players) { const c = q.pl!.char; if (c.skills.includes(id)) continue; c.skills.push(id); const i = c.slots.indexOf(null); if (i >= 0) c.slots[i] = id; w.emit({ t: 'learn', s: SKILL[id].name, s2: SKILL[id].text, slot: q.pl!.slot, o: id }); }
    w.sfx('levelup', p.x, p.y, 0.7);
  }
  /** A relic this crew does not own yet (from the pool that is not tied to the story). */
  giveRelic(tierBonus = 0): boolean {
    const w = this.w; const pool = ['widow', 'bellfounder', 'sealawyer', 'drowned', 'lamplighter', 'brineheart', 'gullfeather'];
    const owned = new Set<string>(); for (const p of w.players) { const c = p.pl!.char; for (const it of [c.gear.weapon, c.gear.coat, c.gear.hat, c.gear.charm1, c.gear.charm2, ...c.bag]) if (it && it.uniq) owned.add(it.uniq); }
    const left = pool.filter((u) => !owned.has(u) && !w.flags['relic_' + u]); if (!left.length) return false;
    const id = w.rng.pick(left); w.flags['relic_' + id] = 1; this.give(() => makeUnique(id, this.lootTier(4) + tierBonus)); return true;
  }
  give(item: (c: Char) => ReturnType<typeof makeUnique>) { for (const q of this.w.players) { const it = item(q.pl!.char); q.pl!.char.bag.push(it); this.w.emit({ t: 'loot', x: q.x, y: q.y, s: it.name, a: it.rar, slot: q.pl!.slot, o: it }); } this.w.sfx('equip'); }

  use(o: Ent, p: Ent) {
    const w = this.w, f = w.flags, pl = p.pl!, c = pl.char, z = w.zone;
    const ui = (s: string) => w.emit({ t: 'ui', s, slot: pl.slot, id: o.id });
    switch (o.data.use) {
      case 'beacon': {
        if (this.beacons[o.s] && f.sail === 1 && Math.hypot(o.x - POI.town[0], o.y - POI.town[1]) > 26) { this.sailWarn(o); break; }
        if (this.beacons[o.s]) break;
        this.beacons[o.s] = 1; const pr = z.propByTag(o.s); if (pr) z.swapProp(pr, 'beacon_on'); o.data.hold = 0;
        this.respawnAt = o.s; w.sfx('beacon_light', o.x, o.y); w.emit({ t: 'beacon', x: o.x, y: o.y, s: o.s }); w.giveXp(40, o.x, o.y);
        for (const q of w.players) { q.hp = q.maxHp; q.pl!.flask = q.pl!.stats.flaskMax; }
        const n = Object.keys(this.beacons).length - 1;
        w.emit({ t: 'banner', s: 'BEACON LIT', s2: 'The ferryman can find you here.' });
        if (this.stage === 'strand' && o.s === 'beacon1') { w.timeFrozen = false; w.dayT = 0.445 * DAY_LEN; }
        if (n >= 4 && !c.skills.includes('conch')) this.learn(p, 'conch');
        w.emit({ t: 'save' });
        break;
      }
      case 'rest': this.rest(p); break;
      case 'dig': {
        this.taken.add(o.s); o.remove = true; w.sfx('crate_open', o.x, o.y, 0.6); w.emit({ t: 'dust', x: o.x, y: o.y, a: 6 }); w.giveXp(5, o.x, o.y); f.digs = (f.digs ?? 0) + 1;
        const roll = w.rng.next(), tier = this.lootTier(1);
        if (roll < 0.5) dropLoot(w, 'brass', o.x, o.y, 8 + w.rng.int(0, 10) + tier * 2);
        else if (roll < 0.76) dropLoot(w, w.rng.pick(['chitin', 'pearl', 'timber', 'iron', 'feather']), o.x, o.y, 1);
        else if (roll < 0.86) { dropLoot(w, 'brass', o.x, o.y, 30 + tier * 4); w.emit({ t: 'toast', s: 'A drowned purse.', slot: pl.slot }); }
        else if (roll < 0.93) { const d = dropLoot(w, 'gear', o.x, o.y + 0.4, tier, null, 1); d.owner = pl.slot + 1; }
        else { const s = w.spawnEnemy('scuttler', o.x, o.y, { lvl: Math.max(1, c.level - 1), tag: 'add' }); s.ai!.alert = 1; s.ai!.tgt = p.id; setSt(s, AS.Chase); w.emit({ t: 'bark', id: p.id, s: 'Something lives in it!', x: p.x, y: p.y }); }
        if (!this.hints.dig) { this.hints.dig = 1; w.emit({ t: 'hint', s: 'Every ebb leaves new things on the flats: <span class="gold">glints in the sand</span>, bottles, nameboards. The flood covers them again.' }); }
        break;
      }
      case 'bottle': {
        this.taken.add(o.s); o.remove = true; w.sfx('pickup', o.x, o.y); const n = f.letters ?? 0;
        if (n < LETTERS.length) { f.letters = n + 1; const L = LETTERS[n]; this.note('letter' + n, 'Bottle: ' + L[0], L[1], true); w.giveXp(15, o.x, o.y); w.sfx('story_sting', o.x, o.y, 0.5); this.say('letter' + n, [[L[0], L[1]]], undefined, true); }
        else { dropLoot(w, 'brass', o.x, o.y, 15); w.emit({ t: 'toast', s: 'Empty. The glass will sell.', slot: pl.slot }); }
        break;
      }
      case 'board': {
        this.taken.add(o.s); o.remove = true; w.sfx('pickup', o.x, o.y); const n = f.boards ?? 0;
        if (n < SHIPS.length) { f.boards = n + 1; const S2 = SHIPS[n]; w.giveXp(18, o.x, o.y); this.note('boards', 'Names off the flats', SHIPS.slice(0, n + 1).map((q) => 'the ' + q[0]).join(', ') + '.', n + 1 >= 8); w.emit({ t: 'banner', s: 'THE ' + S2[0].toUpperCase(), s2: S2[1] === 1 ? 'Lost last winter.' : `Lost ${S2[1]} winters back.` }); }
        break;
      }
      case 'net': {
        this.taken.add(o.s); o.remove = true; w.sfx('swing_light', o.x, o.y); f.freed = (f.freed ?? 0) + 1; w.giveXp(12, o.x, o.y);
        const b = w.spawnEnemy('c_puffin', o.x, o.y, {}); w.emit({ t: 'bark', id: b.id, s: '♥', x: o.x, y: o.y }); w.emit({ t: 'heal', x: o.x, y: o.y, a: 0, id: b.id });
        if (w.rng.chance(0.6)) dropLoot(w, 'feather', o.x, o.y, 1); else dropLoot(w, 'pearl', o.x, o.y, 1);
        break;
      }
      case 'chest': {
        const i = o.data.i; f[typeof i === 'number' ? 'chest' + i : 'got_' + i] = 1; o.model = 'chest_open'; o.data.use = ''; w.sfx('crate_open', o.x, o.y); w.emit({ t: 'burst', x: o.x, y: o.y, s: 'gold' });
        const tier = this.lootTier(2);
        for (const q of w.players) { const d = dropLoot(w, 'gear', o.x, o.y + 0.6, tier, null, 1); d.owner = q.pl!.slot + 1; }
        dropLoot(w, 'brass', o.x, o.y + 0.5, 25 + tier * 6); dropLoot(w, 'pearl', o.x, o.y + 0.5, 1); w.giveXp(30, o.x, o.y);
        if (i === 0 && !c.skills.includes('grapple')) this.learn(p, 'grapple');
        if (i === 5 || i === 7 || i === 12 || i === 'chest_stern2' || i === 'chest_cave' || i === 'chest_bells') this.giveRelic();
        if (i === 'deeps' && (f.deepsFloor ?? 1) % 3 === 0) this.giveRelic(1);
        if (i === 11 && !c.skills.includes('ink')) this.learn(p, 'ink');
        if (i === 'deeps') { for (const q of w.players) { const d = dropLoot(w, 'gear', o.x, o.y + 0.6, tier + 1, null, 2); d.owner = q.pl!.slot + 1; } }
        break;
      }
      case 'haul': if (c.haul.length < pl.stats.haulMax) { c.haul.push(o.data.tier ?? 1); this.taken.add(o.s); o.remove = true; w.sfx('pickup', o.x, o.y); w.emit({ t: 'toast', s: `Salvage ${c.haul.length}/${pl.stats.haulMax}`, slot: pl.slot }); if (!this.hints.haul) { this.hints.haul = 1; w.emit({ t: 'hint', s: 'Carry crates to Tally in Lowmark. Fall, and they stay where you dropped.' }); } } else w.emit({ t: 'deny', slot: pl.slot }); break;
      case 'fish': { const dx = o.x - p.x, dy = o.y - p.y; if (Math.hypot(dx, dy) > 0.3) { p.face = Math.atan2(dy, dx); p.pl!.aimX = Math.cos(p.face); p.pl!.aimY = Math.sin(p.face); } fishStart(w, p); ui('fish'); break; }
      case 'cook': ui('cook'); break;
      case 'cards': ui('cards'); break;
      case 'bounty': ui('bounty'); break;
      case 'ring': ui('ring'); break;
      case 'plot': ui('plot'); break;
      case 'build': ui('build'); break;
      case 'boards':
        if (this.stage === 'town' || !f.town_intro) { f.town_intro = 1; this.stage = 'leads'; w.sfx('story_sting'); w.emit({ t: 'banner', s: 'MARIGOLD', s2: 'The paint on your ship\'s name is still wet.' }); this.say('boards', [['you', 'Forty-one names, nailed up like trophies. Every ship that ever struck the Teeth.'], ['you', 'MARIGOLD. They painted us on this morning. Before we had even washed ashore.'], ['you', 'Someone in this town knew we were coming.']]);
          this.note('q_boards', 'The wall of names', 'Forty ship name-boards hang in Lowmark. Ours is the newest.');
          this.note('q_captain', '"Where is the captain?"', 'The stern broke away and drifted north-east, into the Boneyard.');
          this.note('q_tide', '"What comes up with the tide?"', 'Pip says the kelp sings at dusk, far to the south-east.');
          this.note('q_light', '"The light moved."', 'The lighthouse — the Candle — stands north of town. A sea-cave opens under it at low tide.');
          if (!c.skills.includes('shanty')) this.learn(p, 'shanty');
          w.giveXp(60, p.x, p.y);
        } else w.emit({ t: 'bark', id: p.id, s: f.ending === 1 ? 'The wall is bare.' : 'Forty-one names.', x: p.x, y: p.y });
        break;
      case 'divernote': if (!f.note_diver) { f.note_diver = 1; this.note('q_tide', '"What comes up with the tide?"', 'A Lowmark diver\'s slate: "It grows in the suits. It turns to face the lamp. Tell Ansel to STOP."'); w.sfx('story_sting'); w.giveXp(40, p.x, p.y); } break;
      case 'read': this.readObj(o, p); break;
      case 'stormbell': if (this.complete && !f.surge) ui('stormbell'); break;
      case 'ringbell': {
        if (o.s === 'bellhook') { if (!f.bell_hook) { f.bell_hook = 1; w.giveXp(60, o.x, o.y); w.sfx('story_sting'); this.note('bells', 'The bell room', 'One hook hangs empty. The rope on it is new, and has never been wet.', true); } w.emit({ t: 'banner', s: 'AN EMPTY HOOK', s2: 'The rope on it is new.' }); break; }
        w.sfx('bell', o.x, o.y); { const S2 = SHIPS[+o.s.slice(4)]; w.emit({ t: 'bark', id: o.id, s: `the ${S2[0]} · ${S2[1] === 1 ? 'last winter' : S2[1] + ' winters gone'}`, x: o.x, y: o.y }); }
        for (const q of w.near(o.x, o.y, 13)) if (q.k === K.Enemy && q.alive && q.ai && !q.ai.boss && q.ai.st !== AS.Hidden && !q.ai.alert) { q.ai.alert = 1; q.ai.tgt = p.id; } // a bell carries; what lives down here comes to it
        { const bit = 1 << +o.s.slice(4); const was = f.bellsRung ?? 0; f.bellsRung = was | bit; if (was !== 4095 && f.bellsRung === 4095) { w.giveXp(160, o.x, o.y); w.sfx('story_sting'); this.note('bells', 'The bell room', 'I rang them all, once each. Twelve names said aloud down here, where the town cannot hear.', true); w.emit({ t: 'banner', s: 'TWELVE NAMES', s2: 'Rung once each. Nobody up there heard.' }); } }
        if (!f.bells) { f.bells = 1; w.giveXp(80, o.x, o.y); w.sfx('story_sting'); this.note('bells', 'The bell room', 'Under the Candle: every bell they ever took, hung in the dark where the town cannot hear them.'); w.emit({ t: 'banner', s: 'THE BELL ROOM', s2: 'Every bell they ever took.' }); }
        break;
      }
      case 'lampspot': f.lampAt = f.lampAt === o.s ? 0 : (o.s as any); w.sfx('equip', o.x, o.y); break;
      case 'end_smash': this.finish(1); break; case 'end_carry': this.finish(2); break; case 'end_sink': this.finish(3); break;
      case 'stairs': { const d = o.data; p.x = d.tx; p.y = d.ty; for (const q of w.players) { q.x = d.tx + (q.pl!.slot % 2) * 0.7; q.y = d.ty + (q.pl!.slot >> 1) * 0.7; q.px = q.x; q.py = q.y; } w.emit({ t: 'fade', a: 0.3 }); w.sfx('door'); break; }
      case 'descend': if (w.wantZone) break; if (w.ents.some((e) => e.k === K.Enemy && e.alive)) { w.emit({ t: 'deny', slot: pl.slot }); break; } for (const k of Object.keys(f)) if (/^(dead_d\d|got_deeps)/.test(k)) delete f[k]; f.deepsFloor = (f.deepsFloor ?? 1) + 1; f.deepsBest = Math.max(f.deepsBest ?? 0, f.deepsFloor); w.zones.delete('deeps'); w.wantZone = { id: 'deeps', x: 6, y: 20 }; w.zoneT = 0; w.emit({ t: 'fade', a: 0.35 }); break;
      case 'surface': if (w.wantZone) break; for (const k of Object.keys(f)) if (/^(dead_d\d|got_deeps)/.test(k)) delete f[k]; f.deepsBest = Math.max(f.deepsBest ?? 0, f.deepsFloor ?? 1); f.deepsFloor = 0; w.zones.delete('deeps'); w.wantZone = { id: 'overworld', x: POI.beacon4[0] + 1.4, y: POI.beacon4[1] + 1.4 }; w.zoneT = 0; w.emit({ t: 'fade', a: 0.35 }); break;
    }
  }
  private readObj(o: Ent, p: Ent) {
    const w = this.w, f = w.flags;
    if (o.s === 'ledger' && !f.lead_candle) {
      f.lead_candle = 1; f.candle_key = 1; w.sfx('story_sting');
      this.note('q_light', '"The light moved."', 'The keeper\'s ledger: forty ships in thirty years. Dates. Cargo. Hale\'s mark beside every one. The last line reads MARIGOLD.', true);
      w.emit({ t: 'banner', s: 'THE LEDGER', s2: 'Forty ships. Hale\'s mark on every line.' });
      this.say('ledger', [['ansel', 'Thirty years I have swung the lamp out over the Teeth. Hale holds the oil. I hold the match.'], ['you', 'Forty ships. Dates. Cargo. Her mark beside every one.'], ['ansel', 'And the last line is yours. I am sorry. I am so tired of being sorry.'], ['ansel', 'Take the lens. When you are ready to end it, I will not stop you.']]);
      this.learn(p, 'flare'); this.give(() => makeUnique('lens', this.lootTier(3))); w.giveXp(220, p.x, p.y); this.afterLead();
    } else if (o.s === 'log' && !f.lead_stern) {
      f.lead_stern = 1; w.sfx('story_sting');
      this.note('q_captain', '"Where is the captain?"', 'Her log, last entry: "Light two points off the bow where none is charted. Steering for it." The Bloom wore her afterwards.', true);
      w.emit({ t: 'banner', s: 'THE LOG', s2: '"A light where none is charted. Steering for it."' });
      this.say('log', [['The log', '"Light two points off the bow, where none is charted."'], ['The log', '"Steering for it. God keep us."'], ['you', 'She trusted a light. Then the Bloom wore her like a coat.']], () => { if (this.w.zone.id !== 'stern') return; f.stern_flood = this.w.time; this.w.emit({ t: 'banner', s: 'THE HULL LETS GO', s2: 'The sea is coming in. Climb out before the hold fills.' }); this.w.emit({ t: 'shake', a: 1 }); this.w.sfx('break_wood', p.x, p.y); this.w.sfx('tide_turn', p.x, p.y); });
      this.give(() => makeUnique('bell', this.lootTier(3))); w.giveXp(120, p.x, p.y); this.afterLead();
    } else if (o.s === 'manifest' && !f.read_manifest) {
      f.read_manifest = 1; w.sfx('story_sting'); w.giveXp(90, p.x, p.y);
      this.note('q_cargo', 'What she carried', 'The Marigold\'s manifest: seed grain, salt pork, forty casks of lamp oil. Relief for the parish of Lowmark, bought by subscription in the city.', true);
      w.emit({ t: 'banner', s: 'THE MANIFEST', s2: 'Relief for the parish of Lowmark.' });
      this.say('manifest', [['The manifest', '"Seed grain. Salt pork. Lamp oil, forty casks."'], ['The manifest', '"Relief for the parish of Lowmark, by public subscription."'], ['you', 'She was coming to feed them.']], undefined, true);
    } else w.emit({ t: 'bark', id: p.id, s: '...', x: p.x, y: p.y });
    o.data.use = '';
  }
  afterLead() {
    const w = this.w; const n = this.leads();
    w.emit({ t: 'save' });
    if (n === 2) this.note('q_ebb', 'The tide is wrong', 'The sea came higher last night than the wall-marks. One question is still open.');
    if (n === 3) this.note('q_ebb', 'The tide is wrong', 'A false light. A drowned crew. A thing that follows lamps. Rest — and see what the morning brings.');
  }

  // ---------------------------------------------------------------- rest / death
  rest(p: Ent) {
    const w = this.w; if (w.restT > 0) return;
    for (const e of w.near(p.x, p.y, 13)) if (e.k === K.Enemy && e.alive && e.ai && e.ai.st !== AS.Idle && e.ai.st !== AS.Wander && e.ai.st !== AS.Hidden) { w.emit({ t: 'toast', s: 'Not while they hunt you', slot: p.pl!.slot }); w.emit({ t: 'deny', slot: p.pl!.slot }); return; }
    if (w.flags.surge || this.stage === 'surge' || this.stage === 'wake' || this.stage === 'strand') { w.emit({ t: 'toast', s: 'No time to rest', slot: p.pl!.slot }); return; }
    const o = w.ents.find((e) => e.k === K.Obj && e.data?.use === 'rest' && Math.hypot(e.x - p.x, e.y - p.y) < 3);
    if (o) this.respawnAt = o.s;
    w.emit({ t: 'fade', a: 1.4, s: 'rest' }); w.restT = 0.7;
  }
  private doRest() {
    const w = this.w;
    w.dayT = 0.075 * DAY_LEN; w.day++; w.tide = 0.2; this.onDawn();
    for (const q of w.players) { if (q.pl!.ps === PS.Down) q.pl!.ps = PS.Free; q.hp = q.maxHp; q.pl!.flask = q.pl!.stats.flaskMax; q.pl!.stam = q.pl!.stats.stamMax; q.pl!.buffs.lifelineUsed = 0; q.burn = q.poison = 0; }
    w.emit({ t: 'banner', s: 'DAY ' + w.day, s2: 'The sea has gone out.' }); w.emit({ t: 'save' });
    if (this.stage === 'leads' && this.leads() >= 3 && !w.flags.long_ebb) this.beginEbb();
  }
  // ---------------------------------------------------------------- "A Sail": the false light at work, once, at dusk after a first lead
  /** is the crew in a boss fight right now (not merely sharing a zone with a sleeping one) */
  bossFight() { return this.w.ents.some((e) => e.k === K.Enemy && e.alive && !!e.ai && e.ai.boss && e.ai.alert > 0 && e.ai.st !== AS.Hidden && e.ai.st !== AS.Idle); }
  private sailPos(k: number, turned: number): [number, number] { const kk = Math.min(1, k); let x = 214 + (129 - 214) * kk, y = 7 + (13.5 - 7) * kk; if (turned > 0) { x += turned * 0.55; y -= turned * 0.5; } return [x, y]; }
  private sailShip(): Ent | null { const w = this.w; if (w.zone.id !== 'overworld') return null; let s = w.ents.find((o) => o.data?.brig) ?? null; if (!s) { s = spawnObj(w, 'brig', 214, 7, { model: 'brig', r: 0.1, data: { brig: 1 } }); s.lightR = 7; s.lightC = [1, 0.74, 0.42]; } return s; }
  /** If she struck: from the next day her crew walk the Teeth, in the dress the sea gave them. */
  private petrelCrew() {
    const w = this.w, f = w.flags; if (f.sail !== 3 || f.sail_crew === 2 || w.day <= (f.sail_day ?? 0) || w.zone.id !== 'overworld') return;
    const here = w.ents.filter((e) => e.data?.petrel && e.alive); if (here.length) { const ld = w.players[0]; if (ld && here.some((e) => Math.hypot(e.x - ld.x, e.y - ld.y) < 12)) f.sail_crew = 2; return; }
    const lvl = this.enemyLevel(); let n = 0;
    for (const def of ['w_deck', 'w_deck', 'w_harp', 'w_deck', 'w_lamp']) { for (let k = 0; k < 20; k++) { const x = 121 + w.rng.range(-6, 6), y = 27 + w.rng.range(-5, 5); if (w.zone.free(x, y, 0.8) && w.zone.eAt(x, y) > 0.3) { const e = w.spawnEnemy(def, x, y, { lvl, tag: 'petrel' }); e.data.petrel = 1; n++; break; } } }
    if (n) this.note('q_sail', 'The Petrel', 'She struck the Teeth at the top of the tide. Her crew walk the rocks under the Candle now, in the dress the sea gave them.', true);
  }
  /** The first dusk after the chapter ends shows what the choice bought: under the true light a ship passes with her lamps lit; under the wreckers' light another one strikes. */
  private epilogueShip() {
    const w = this.w, f = w.flags; if (!this.complete || f.epi_ship === 2 || (f.ending !== 1 && f.ending !== 2) || w.zone.id !== 'overworld') return;
    if (!f.epi_ship) { const p = w.phase(); if (p < 0.5 || p > 0.6 || f.surge || w.cine > 0 || this.bossFight()) return; f.epi_ship = 1; f.epi_t0 = w.time; const s = this.sailShip(); if (s) { s.x = s.px = 214; s.y = s.py = 7; this.beat(s, 3); } w.sfx('story_sting'); w.emit({ t: 'banner', s: f.ending === 1 ? 'A SHIP PASSES' : 'ANOTHER SAIL', s2: f.ending === 1 ? 'All her lamps lit. Nobody rows out.' : 'The lamp you carried home is doing its work.' }); return; }
    const t = w.time - f.epi_t0, s = this.sailShip(); const k = t / 96;
    if (s) { const [x, y] = f.ending === 1 ? [214 - t * 1.05, 7] : this.sailPos(k, 0); s.x = s.px = x; s.y = s.py = y; s.z = 0.06 * Math.sin(w.time * 1.7); }
    if (f.ending === 2 && k >= 1) { f.epi_ship = 2; if (s) { this.beat(s, 2.6); w.emit({ t: 'slam', x: s.x, y: s.y, a: 3 }); w.sfx('break_wood', s.x, s.y); this.after(3.2, () => { s.remove = true; }); } w.emit({ t: 'shake', a: 1 }); w.emit({ t: 'banner', s: 'SHE STRIKES', s2: 'Your share will be on the table by morning.' }); }
    else if (f.ending === 1 && t > 150) { f.epi_ship = 2; if (s) s.remove = true; }
  }
  private sailUpdate() {
    const w = this.w, f = w.flags; const SAIL_SECS = 104;
    if (this.complete) { this.epilogueShip(); return; }
    if (f.sail === 3 && f.sail_crew !== 2 && (w.tick % 60) === 2) this.petrelCrew();
    if (!f.sail) {
      const p = w.phase(); if (this.stage !== 'leads' || this.leads() < 1 || w.zone.id !== 'overworld' || f.surge || this.bossFight() || w.cine > 0 || w.timeFrozen || p < 0.44 || p > 0.6) return;
      f.sail = 1; f.sail_t0 = w.time; f.sail_day = w.day; const s = this.sailShip(); if (s) this.beat(s, 2.8);
      w.sfx('story_sting'); w.emit({ t: 'banner', s: 'A SAIL', s2: 'Hale has lit the Candle early. She is steering for it.' });
      w.emit({ t: 'hint', s: 'A fire where the chart shows none would turn her. <span class="gold">Feed any lit beacon on the flats</span> before the sea closes in, and the town will know who did it. Or stay behind the wall.' });
      this.note('q_sail', 'A sail', 'A brig, lanterns lit, steering for the false light on the Candle. The Teeth are under her bow.');
      this.bark(this.npc('hale'), 'Inside the wall tonight. All of you.', 5);
      return;
    }
    if (f.sail !== 1 && !f.sail_turn) return;
    for (const o of w.ents) if (o.k === K.Obj && o.data?.use === 'beacon' && this.beacons[o.s]) o.data.hold = f.sail === 1 ? 1.0 : 0; // feeding a beacon is a deliberate act: hold to do it
    const k = (w.time - f.sail_t0) / SAIL_SECS; const s = this.sailShip();
    if (f.sail_turn) { const tt = w.time - f.sail_turn; if (s) { const [x, y] = this.sailPos(f.sail_k ?? k, tt); s.x = s.px = x; s.y = s.py = y; s.z = 0.06 * Math.sin(w.time * 1.7); if (tt > 26) { s.remove = true; f.sail_turn = 0; } } else if (tt > 26) f.sail_turn = 0; return; }
    if (s) { const [x, y] = this.sailPos(k, 0); s.x = s.px = x; s.y = s.py = y; s.z = 0.06 * Math.sin(w.time * 1.7); }
    if (k >= 1) { // nobody warned her
      f.sail = 3; this.note('q_sail', 'The Petrel', 'She struck the Teeth at the top of the tide. Lowmark rowed out before the hull had settled.', true);
      if (s) { this.beat(s, 2.6); w.emit({ t: 'slam', x: s.x, y: s.y, a: 3 }); w.sfx('break_wood', s.x, s.y); this.after(3.2, () => { s.remove = true; }); }
      if (w.zone.id === 'overworld') { w.emit({ t: 'shake', a: 1 }); w.sfx('roar', w.players[0]?.x ?? 0, w.players[0]?.y ?? 0, 0.5); w.sfx('story_sting'); w.emit({ t: 'banner', s: 'THE PETREL STRIKES', s2: 'Lowmark rows out before the hull has settled.' }); }
    }
  }
  private sailWarn(o: Ent) {
    const w = this.w, f = w.flags; if (f.sail !== 1) return; f.sail = 2; f.sail_k = (w.time - f.sail_t0) / 104; f.sail_turn = w.time;
    w.sfx('fire_whoosh', o.x, o.y); w.sfx('beacon_light', o.x, o.y); w.emit({ t: 'burst', x: o.x, y: o.y, s: 'fire' }); w.emit({ t: 'beacon', x: o.x, y: o.y, s: o.s }); w.emit({ t: 'shake', a: 0.3 }); w.giveXp(150, o.x, o.y);
    this.note('q_sail', 'A sail', 'You fed the beacon till it roared. A fire where none is charted: she wore round and stood off. Lowmark saw who lit it.', true);
    this.after(1.4, () => { const s = this.sailShip(); if (s) this.beat(s, 2.6); w.sfx('story_sting'); w.emit({ t: 'banner', s: 'SHE STANDS OFF', s2: 'Forty souls sail on and never learn your name.' }); });
  }
  /** What the ebb leaves on the flats each day: things to dig up, bottles, nameboards, something caught in a net. */
  spawnFinds() {
    const w = this.w, z = w.zone; if (z.id !== 'overworld') return;
    for (const o of w.ents) if (o.k === K.Obj && (o.data?.find || o.data?.petrelWreck)) o.remove = true;
    // if the Petrel struck, what is left of her lies under the Teeth, and the sand around her gives up her cargo for days
    if (w.flags.sail === 3 && w.day > (w.flags.sail_day ?? 0)) {
      spawnObj(w, 'wreckage', 129.6, 14.6, { model: 'hull_mid1', r: 0.2, data: { petrelWreck: 1 } }); spawnObj(w, 'wreckage', 126.4, 16.6, { model: 'mast_fallen', r: 0.2, data: { petrelWreck: 1 } });
      const pr = new RNG(77 + w.day); let made = 0; for (let k = 0; k < 40 && made < 4; k++) { const x = 129 + pr.range(-6, 6), y = 17 + pr.range(-3, 5); if (z.free(x, y, 0.9) && z.eAt(x, y) > 0.1 && !this.taken.has('petrel' + made)) { spawnObj(w, 'find', x, y, { model: 'dig_spot', use: 'dig', hold: 0.7, r: 0.55, tag: 'petrel' + made, data: { find: 1, fm: 'dig_spot' } }); made++; } }
    }
    const rng = new RNG(9100 + w.day * 131); const pts: [number, number][] = []; const town = z.markers.town ?? z.markers.beacon0;
    // the first walk west: three things the ebb left on purpose, a little off the straight line
    if (!w.flags.surge1) ([['net', 131, 147.2], ['bottle', 117, 147.6], ['dig', 105.5, 138.2]] as [string, number, number][]).forEach(([kind, fx, fy], i) => {
      if (this.taken.has('first' + i)) return;
      for (let k = 0; k < 40; k++) { const x = fx + (k ? rng.range(-3, 3) : 0), y = fy + (k ? rng.range(-3, 3) : 0); const e = z.eAt(x, y), t = z.tAt(x, y); if (!(e > 0.13 && e < 0.85 && (t === T.SAND || t === T.MUD || t === T.SHINGLE) && z.free(x, y, 0.9))) continue; pts.push([x, y]); spawnObj(w, 'find', x, y, { model: FIND_MODEL[kind], use: kind, hold: FIND_HOLD[kind], r: 0.55, tag: 'first' + i, data: { find: 1, fm: FIND_MODEL[kind] } }); break; }
    });
    const kinds: string[] = []; for (let i = 0; i < 40; i++) kinds.push(i % 10 === 3 && (w.flags.boards ?? 0) < SHIPS.length ? 'board' : i % 13 === 6 ? 'bottle' : i % 13 === 11 ? 'net' : 'dig');
    kinds.forEach((kind, i) => {
      let ok = false, x = 0, y = 0;
      for (let k = 0; k < 50 && !ok; k++) { x = rng.range(10, z.w - 10); y = rng.range(10, z.h - 10); const e = z.eAt(x, y); const t = z.tAt(x, y); ok = e > 0.13 && e < 0.85 && (t === T.SAND || t === T.MUD || t === T.SHINGLE) && z.free(x, y, 0.9) && Math.hypot(x - town.x, y - town.y) > 15 && Math.hypot(x - POI.wreck[0], y - POI.wreck[1]) > 17 && !pts.some((q) => Math.hypot(q[0] - x, q[1] - y) < 6.5); }
      if (!ok) return; pts.push([x, y]);
      if (this.taken.has('find' + i)) return;
      spawnObj(w, 'find', x, y, { model: FIND_MODEL[kind], use: kind, hold: FIND_HOLD[kind], r: 0.55, tag: 'find' + i, data: { find: 1, fm: FIND_MODEL[kind] } });
    });
  }
  onDawn() {
    const w = this.w; this.cleared.clear(); this.taken.clear(); this.spawnFinds();
    if (w.flags.sail === 1) { w.flags.sail = 3; for (const o of w.ents) if (o.data?.brig) o.remove = true; this.note('q_sail', 'The Petrel', 'You slept. She struck the Teeth at the top of the tide, and Lowmark rowed out before the hull had settled.', true); } // nobody was watching: the night went the way it always goes
    if (w.flags.ending === 2 && this.complete) { for (const p of w.players) { const c = p.pl!.char; if (c.haul.length < p.pl!.stats.haulMax) c.haul.push(2); c.brass += 40; } w.emit({ t: 'toast', s: 'A ship struck the Teeth last night. <span class="gold">Your share.</span>' }); }
    w.flags.plotDay = w.day;
    // rain does a gardener's work: a wet day brings every planted plot on a stage
    if (w.flags.rained) { w.flags.rained = 0; let any = false; for (let i = 0; i < 6; i++) { const v = w.flags['plot' + i]; if (v && typeof v === 'object' && w.day - v.d < 2) { v.d -= 1; any = true; } } if (any) w.emit({ t: 'toast', s: 'Rain overnight. <span class="green">The plots have shot up.</span>' }); }
    if (w.zone.id === 'overworld') { for (const e of w.ents) if ((e.k === K.Enemy && !e.ai!.boss && !w.nearestPlayer(e.x, e.y, 26)) || (e.k === K.Obj && (e.def === 'crate' || e.def === 'box' || e.def === 'barrel' || e.def === 'barrel_oil') && !w.nearestPlayer(e.x, e.y, 26))) e.remove = true; this.restock(w.zone); }
  }
  onWipe() { this.w.emit({ t: 'fade', a: 2.6, s: 'wipe' }); }
  onSwept(e: Ent) { void e; }
  respawnAll() {
    const w = this.w;
    const anyUp = w.players.some((p) => p.pl!.ps !== PS.Washed && p.pl!.ps !== PS.Down);
    if (anyUp) { // only some were swept: they wash up beside a friend
      const a = w.players.find((p) => p.pl!.ps !== PS.Washed && p.pl!.ps !== PS.Down)!;
      for (const p of w.players) if (p.pl!.ps === PS.Washed) { p.x = a.x + 0.7; p.y = a.y + 0.5; respawn(w, p); p.hp = Math.round(p.maxHp * 0.5); }
      return;
    }
    if (w.zone.id === 'stern' && w.flags.stern_flood) { // the flooded hold spits you out with the rest of her leavings: no toll, just a mouthful of sea
      const x = w.zone.exits[0]; for (const p of w.players) { respawn(w, p, true); p.hp = Math.round(p.maxHp * 0.4); } w.setZone('overworld', x.tx, x.ty);
      w.emit({ t: 'banner', s: 'SPAT OUT', s2: 'The Marigold keeps her dead. Not you.' }); w.emit({ t: 'save' }); return;
    }
    if (w.flags.surge) this.endSurge(false);
    const du = w.ents.find((o) => o.def === 'duelist' && o.alive);
    if (du && du.data.reeve) { du.remove = true; w.bossId = 0; w.flags.reeve_called = 0; const m = w.zone.markers.town ?? w.zone.markers.beacon0; for (const p of w.players) { respawn(w, p); p.x = p.px = m.x + p.pl!.slot * 0.7; p.y = p.py = m.y + 1; } w.emit({ t: 'banner', s: 'THE REEVE STANDS', s2: 'Ansel is still waiting at the gate.' }); return; }
    if (du) { du.remove = true; w.bossId = 0; const m = w.zone.markers.ring; for (const p of w.players) { respawn(w, p); p.x = p.px = m.x - 2 + p.pl!.slot * 0.7; p.y = p.py = m.y + 1; } w.emit({ t: 'banner', s: 'BOUT LOST', s2: 'The Ring is patient. Come back sharper.' }); return; }
    const ow = w.getZone('overworld'); const mk = w.zone.id === 'trench' ? { x: 232, y: 134.5 } : ow.markers[this.respawnAt] ?? ow.markers.beacon0; // fall to the Undertow and you come to at the Trench mouth, lamp in hand
    for (const p of w.players) respawn(w, p);
    if (w.flags.deepsFloor) w.flags.deepsFloor = 0;
    if (w.zone.id !== 'overworld') { w.zones.delete('deeps'); w.setZone('overworld', mk.x, mk.y); }
    else { for (const p of w.players) { p.x = mk.x + (p.pl!.slot % 2) * 0.8; p.y = mk.y + (p.pl!.slot >> 1) * 0.8; p.px = p.x; p.py = p.y; } for (const e of w.ents) if (e.k === K.Enemy && e.alive && e.ai) { e.ai.tgt = 0; e.ai.alert = 0; if (e.ai.st !== AS.Hidden) setSt(e, AS.Return); } }
    if (this.stage === 'wake' || (this.stage === 'strand' && this.respawnAt === 'start')) { /* tide stays out */ }
    else if (w.tide > 0.7 && this.stage !== 'ebb') { w.dayT = 0.075 * DAY_LEN; w.day++; w.tide = 0.2; this.onDawn(); }
    w.emit({ t: 'banner', s: 'WASHED ASHORE', s2: 'The tide carried you back.' }); w.emit({ t: 'save' });
  }

  // ---------------------------------------------------------------- surges (tower defence)
  startSurge(level: number, story = false) {
    const w = this.w; const z = w.getZone('overworld'); const mk = z.markers.lantern;
    w.flags.surge = 1; w.flags.storm = story ? 0 : 1; w.tideHold = TIDE_HIGH - 0.1; w.timeFrozen = true; if (w.dayT < 0.64 * DAY_LEN || w.dayT > 0.9 * DAY_LEN) w.dayT = 0.68 * DAY_LEN;
    for (const e of w.ents) if (e.k === K.Enemy && !e.data?.omen) e.remove = true;
    const lan = spawnTurret(w, mk.x, mk.y, null, 1e9, 0); lan.def = 'lantern'; lan.model = ''; lan.maxHp = lan.hp = 260 + level * 60; lan.r = 0.6; lan.t = 1e9; this.lanternId = lan.id;
    const L = level; const waves = (story
      ? [[['scuttler', 6]], [['scuttler', 4], ['jelly', 3], ['w_deck', 2]], [['w_deck', 3], ['w_harp', 1], ['scuttler', 4], ['w_brute', 1]]]
      : [[['scuttler', 4 + L], ['jelly', 1 + (L >> 1)]], [['w_deck', 2 + (L >> 1)], ['w_harp', 1 + (L >> 2)], ['scuttler', 3]], [['w_brute', 1 + (L >> 2)], ['w_lamp', 1], ['w_deck', 2 + (L >> 1)], ['jelly', 2]], [['hullback', 1 + (L >> 3)], ['w_brute', 1], ['w_harp', 2], ['urchin', 2 + (L >> 1)]]].slice(0, 3 + (L >= 2 ? 1 : 0))) as [string, number][][];
    this.surge = { waves, i: -1, t: 3, alive: 0, level, story };
    // gate closes behind: enemies must come up the jetty
    w.emit({ t: 'banner', s: story ? 'THE SURGE' : 'STORM SURGE ' + level, s2: 'They come for the light. Hold the lantern.' }); w.sfx('wave_warn');
    if (story) { this.bark(this.npc('hale'), 'They come for the light! Hold the lantern!', 4); }
  }
  private surgeTick(dt: number) {
    const w = this.w, s = this.surge!; s.t -= dt;
    let alive = 0; const lan = w.get(this.lanternId);
    for (const e of w.ents) if (e.k === K.Enemy && e.alive && e.ai!.spawnTag === 'surge') { alive++; if (!e.ai!.tgt && lan && e.ai!.st !== AS.Stagger) { e.ai!.tgt = lan.id; e.ai!.alert = 1; if (e.ai!.st === AS.Idle || e.ai!.st === AS.Wander || e.ai!.st === AS.Suspect || e.ai!.st === AS.Return) setSt(e, AS.Chase); } }
    s.alive = alive;
    if (!lan || !lan.alive) { this.endSurge(false); return; }
    // oil traps trip when crowded; lure posts pulse
    for (const o of w.ents) {
      if (o.k !== K.Obj) continue;
      if (o.def === 'oiltrap' && (o.t -= dt) <= 0) { let n = 0; for (const e of w.near(o.x, o.y, 1.6)) if (e.k === K.Enemy && e.alive) n++; if (n >= 2) { o.t = 14; const a = spawnArea(w, 'fire', o.x, o.y, 1.9, 5, null); a.team = TEAM.PLAYER; a.dmg = 30 + this.enemyLevel() * 6; w.sfx('fire_whoosh', o.x, o.y); o.model = 'oil_trap_lit'; } else if (o.t < -1) o.model = 'oil_trap'; }
      if (o.def === 'lurepost' && (o.t -= dt) <= 0) { o.t = 16; spawnArea(w, 'lurelamp', o.x, o.y, 0.4, 7, null); }
      if (o.def === 'barricade' && (w.tick % 30) === 0) for (const e of w.near(o.x, o.y, 1.3)) if (e.k === K.Enemy && e.alive) { e.slow = 1.2; w.damage(null, e, { dmg: 4, kind: 'env', silent: true }); }
    }
    // stragglers: anything from the wave still loitering far from the lantern is sent at it again, so a wave never ends in dead air
    if ((w.tick % 120) === 60) for (const e of w.ents) { if (e.k !== K.Enemy || !e.alive || e.ai!.spawnTag !== 'surge') continue; e.data.sAge = (e.data.sAge ?? 0) + 2; if (e.data.sAge < 10 || Math.hypot(e.x - 62, e.y - 128.5) < 15 || e.ai!.st === AS.Windup || e.ai!.st === AS.Strike || e.ai!.st === AS.Stagger) continue; const np = w.nearestPlayer(e.x, e.y, 60); e.ai!.alert = 1; e.ai!.tgt = np && e.data.sAge > 20 ? np.id : this.lanternId; e.ai!.homeX = 62; e.ai!.homeY = 128.5; if (e.ai!.st !== AS.Chase && e.ai!.st !== AS.Circle) setSt(e, AS.Chase); e.data.rushT = w.time + 2.5; }
    if (alive === 0 && s.t <= 0) {
      s.i++;
      if (s.i >= s.waves.length) { this.endSurge(true); return; }
      const z = w.zone; const lvl = this.enemyLevel() + Math.floor(s.level / 2);
      for (const [def, n] of s.waves[s.i]) for (let k = 0; k < n * (s.story ? 1 : 1.5) * (1 + (w.players.length - 1) * 0.5); k++) {
        let x = 0, y = 0; for (let t = 0; t < 10; t++) { x = w.rng.range(84, 93); y = w.rng.range(119, 138); if (z.free(x, y, 0.7)) break; }
        const e = w.spawnEnemy(def, x, y, { lvl, tag: 'surge' }); e.ai!.homeX = 62; e.ai!.homeY = 128.5; e.ai!.alert = 1; setSt(e, AS.Chase); e.ai!.stT = -w.rng.range(0, 1.5);
        if (!s.story && k % 3 === 1) { const pt = w.nearestPlayer(62, 128.5, 60); if (pt) e.ai!.tgt = pt.id; } // some come for the crew, not the lantern
      }
      s.t = 5; w.emit({ t: 'banner', s: `WAVE ${s.i + 1} / ${s.waves.length}`, s2: w.flags.chapel_bell ? 'The Marigold\'s bell rings from the chapel.' : '' }); w.sfx('wave_warn');
      if (w.flags.chapel_bell) { w.sfx('bell'); for (const q of w.players) if (q.alive) { q.hp = Math.min(q.maxHp, q.hp + q.maxHp * 0.25); q.pl!.buffs.ward = Math.max(q.pl!.buffs.ward ?? 0, 12); q.pl!.stam = q.pl!.stats.stamMax; w.emit({ t: 'heal', x: q.x, y: q.y, a: Math.round(q.maxHp * 0.25), id: q.id }); } }
    }
  }
  endSurge(win: boolean) {
    const w = this.w, s = this.surge; if (!s) return; this.surge = null; w.flags.surge = 0; w.flags.storm = 0; w.tideHold = null; w.timeFrozen = false;
    const lan = w.get(this.lanternId); if (lan) lan.remove = true;
    for (const e of w.ents) if (e.k === K.Enemy && e.ai!.spawnTag === 'surge') { e.remove = true; if (e.alive) w.emit({ t: 'burst', x: e.x, y: e.y, s: 'water' }); }
    for (const o of w.ents) if (o.k === K.Obj && o.def === 'oiltrap') o.model = 'oil_trap';
    w.dayT = 0.94 * DAY_LEN;
    if (s.story) {
      w.flags.surge1 = 1; this.stage = 'town'; this.respawnAt = 'beacon0';
      w.emit({ t: 'banner', s: win ? 'THE WALL HELD' : 'THE LANTERN FELL', s2: win ? 'Dawn. Lowmark owes you a bed.' : 'Dawn drove them off. Barely.' });
      this.say('dawn', [['hale', win ? 'You fight. Good. Lowmark feeds those who work.' : 'We lost the lantern, not the wall. You bled for it. That counts here.'], ['hale', 'Tally will kit you. Brannock mends. Take a dead man\'s coat — he has no more use for it.'], ['hale', 'The sea gives, the sea takes. And stay off the Candle.']]);
      for (const p of w.players) { const it = rollItem(w.rng, 2, { slot: 'coat', minRar: 1 }); it.rar = Math.max(1, it.rar); p.pl!.char.bag.push(it); w.emit({ t: 'loot', x: p.x, y: p.y, s: it.name, a: it.rar, slot: p.pl!.slot, o: it }); }
      this.note('q_survive', 'Lowmark', 'A town on stilts that lives on salvage. They took us in. Tally, Brannock and Pip have work. The tavern is north-west.', true);
      w.giveXp(win ? 120 : 60); for (const p of w.players) { p.hp = p.maxHp; p.pl!.flask = p.pl!.stats.flaskMax; if (p.pl!.ps === PS.Down) p.pl!.ps = PS.Free; }
      for (let i = 1; i < 11; i++) this.spawnSocket(w.zone, i);
    } else {
      w.emit({ t: 'banner', s: win ? 'SURGE BROKEN' : 'THE LANTERN FELL', s2: win ? 'The sea gives.' : 'The sea takes.' });
      if (win) { const tier = this.lootTier(3) + Math.floor(s.level / 2); for (const p of w.players) for (let i = 0; i < 1 + Math.floor(s.level / 2); i++) { const d = dropLoot(w, 'gear', 56, 128.5, tier, null, i === 0 ? 2 : 1); d.owner = p.pl!.slot + 1; } dropLoot(w, 'brass', 56, 128.5, 60 + s.level * 40); w.giveXp(100 + s.level * 60); if (s.level >= 3 && s.level > (w.flags.surgeBest ?? 0)) this.giveRelic(1); w.flags.surgeBest = Math.max(w.flags.surgeBest ?? 0, s.level); }
    }
    w.sfx(win ? 'levelup' : 'down'); w.emit({ t: 'save' });
  }
  onLanternDown() { /* handled in surgeTick */ }

  // ---------------------------------------------------------------- the long ebb + finale
  beginEbb() {
    const w = this.w, f = w.flags; f.long_ebb = 1; this.stage = 'ebb'; w.tideHold = -1.7; w.timeFrozen = true; w.dayT = 0.44 * DAY_LEN; f.fastTide = 1;
    w.sfx('bell'); w.sfx('story_sting'); w.emit({ t: 'banner', s: 'THE LONG EBB', s2: 'The sea has drawn back past the horizon.' });
    this.note('q_ebb', 'The Long Ebb', 'The sea went out and kept going. The Trench is open in the east. Ansel is waiting at the gate.');
    if (w.zone.id === 'overworld' && !this.npc('ansel')) { const m = w.zone.markers; spawnNpc(w, 'ansel', 'npc_ansel', m.gate.x + 0.3, m.gate.y + 0.9, 'Ansel, keeper', 2.6); }
  }
  bossDown(def: string) {
    const w = this.w, f = w.flags; delete f['bossck_' + def];
    if (def === 'undertow') { this.stage = 'choice'; w.emit({ t: 'banner', s: 'IT RECOILS', s2: 'The lamp is yours. Choose.' }); w.sfx('story_sting'); this.after(1.8, () => this.say('choice', [['you', 'It is reeling. And the lamp is still burning.'], ['you', 'Smash it on the anvil, and the false light dies with it. Lowmark goes hungry and honest.'], ['you', 'Carry it home, and nothing changes but who holds the match.'], ['you', 'Or give it to the vent, still lit, and let the thing follow its light down into the dark.']]));
      this.spawnChoice();
      this.give(() => makeUnique('eye', this.lootTier(5)));
    }
    if (def === 'captain') { f.dead_captain = 1; this.give(() => makeUnique('captain', this.lootTier(3))); this.learn(w.players[0], 'whirl'); }
    if (def === 'matron') {
      f.lead_tangle = 1; w.sfx('story_sting');
      this.note('q_tide', '"What comes up with the tide?"', 'The Matron guarded a nursery. The Bloom grows inside the dead and their gear — and every pod leans toward the lighthouse beam. It follows light. We taught it to.', true);
      w.emit({ t: 'banner', s: 'THE NURSERY', s2: 'Every pod leans toward the lighthouse.' });
      this.after(1.8, () => this.say('nursery', [['you', 'Every pod leans the same way. North-west. Toward the lighthouse.'], ['you', 'It follows light. Thirty years of wrecks taught it that light means food.'], ['you', 'It is not coming for ships any more. It is coming for Lowmark.']]));
      this.learn(w.players[0], 'ward'); this.learn(w.players[0], 'coil'); this.give(() => makeUnique('stormglass', this.lootTier(3))); w.giveXp(120); this.afterLead();
    }
    if (def === 'oldglim') { f.dead_oldglim = 1; this.learn(w.players[0], 'barnacle'); }
    if (def === 'duelist' && w.ents.find((o) => o.def === 'duelist' && o.data.reeve)) {
      f.reeve_done = 1; f.has_lamp = 1; delete f.bossck_reeve; w.sfx('story_sting'); for (const p of w.players) p.hp = p.maxHp;
      this.after(1.4, () => this.say('ebb2', [['reeve', 'Enough. I am done hitting people for a lamp.'], ['hale', '...Go, then. Drown for strangers.'], ['ansel', 'East, past Last Shelf. Before the sea remembers itself.']]));
      this.note('q_ebb', 'The Long Ebb', 'Ansel unbolted the wrecking lamp. Hale set her Reeve on us, and lost. The thing in the Trench follows the lamp.'); for (const pp of w.players) w.emit({ t: 'toast', s: '<span class="gold">The wrecking lamp</span>', slot: pp.pl!.slot });
      w.giveXp(150); this.give(() => rollItem(w.rng, this.lootTier(3), { slot: 'hat', minRar: 2 })); w.emit({ t: 'save' });
    } else if (def === 'duelist') {
      const e = w.ents.find((o) => o.def === 'duelist'); const rank = e?.data.rank ?? 0;
      for (const p of w.players) { p.pl!.char.duel = Math.max(p.pl!.char.duel ?? 0, rank + 1); p.hp = p.maxHp; }
      w.emit({ t: 'banner', s: 'BOUT WON', s2: rank >= 4 ? 'Lowmark has no one left to send.' : 'The Ring nods. Someone harder steps up.' });
      const m = w.zone.markers.ring; const tier = this.lootTier(2) + Math.floor(rank / 2); for (const p of w.players) { const d = dropLoot(w, 'gear', m.x, m.y, tier, null, rank >= 3 ? 2 : 1); d.owner = p.pl!.slot + 1; }
      if (rank >= 4) this.giveRelic(1);
    }
    w.emit({ t: 'save' });
  }
  finish(ending: number) {
    const w = this.w, f = w.flags; if (this.complete) return;
    f.ending = ending; this.complete = true; this.stage = 'end'; this.ending = ['', 'smash', 'carry', 'sink'][ending]; f.fastTide = 0;
    w.tideHold = null; w.timeFrozen = false; w.dayT = 0.02 * DAY_LEN; w.day++; w.tide = 0.45; f.has_lamp = ending === 2 ? 1 : 0;
    const lines: Record<number, [string, string[]]> = {
      1: ['THE TRUE LIGHT', ['You broke the wrecking lamp on the rocks of the Trench.', 'Ansel lit the true lamp that night. A ship passed Lowmark and did not stop.', 'The name-boards came down. The town is poorer. It sleeps.']],
      2: ['THE WRECKERS', ['You carried the lamp home. Hale counted you a share.', 'The tavern wall has room for more names.', 'Each spring tide, something still comes up to look for the light.']],
      3: ['THE DEEP KEEPS IT', ['You gave the lamp, still burning, to the deep. The Undertow followed it down.', 'Ansel walked into the Trench after his light and was not seen again.', 'Lowmark is dark at night now. Nothing comes.']],
    };
    if (f.sail === 2) lines[ending][1].push('Somewhere a brig called the Petrel made port, and nobody aboard knows why.');
    else if (f.sail === 3) lines[ending][1].push(ending === 1 ? 'The Petrel\'s board was the last one nailed up, and the first taken down.' : 'The Petrel\'s board hangs with the rest.');
    w.emit({ t: 'ending', a: ending, s: lines[ending][0], o: lines[ending][1] });
    this.note('q_end', lines[ending][0], lines[ending][1].join(' '), true);
    for (const j of this.journal) j.done = true;
    w.giveXp(400);
    const ow = w.getZone('overworld'); const nb = ow.propByTag('nameboards'); if (ending === 1 && nb) ow.removeProp(nb);
    w.setZone('overworld', ow.markers.town.x, ow.markers.town.y); this.respawnAt = 'beacon0';
    this.onDawn();
    // the town, the morning after: one short scene at the gate before the tide is yours
    const AFTER: Record<number, [string, string][]> = {
      1: [['hale', 'Thirty winters I kept them fed. You have made us honest. Honest is hungry.'], ['pip', 'A ship went by last night with all its lamps lit. Nobody rowed out.'], ['you', 'Then be hungry. Nobody else drowns for it.']],
      2: [['hale', 'Your share, as agreed. Count it if you like.'], ['hale', 'You understand us now. I think that is worse for you than hating us.'], ['you', 'The wall has room for more names. One of them was nearly mine.']],
      3: [['pip', 'It is so dark now. The strays sleep better.'], ['hale', 'No light, no wrecks, no Bloom. You ended this town and saved it in one throw.'], ['you', 'The sea keeps what it is given. Let it keep this.']],
    };
    this.after(1.6, () => this.say('after', AFTER[ending]));
    w.emit({ t: 'complete', a: ending }); w.emit({ t: 'save' });
  }

  // ---------------------------------------------------------------- per-tick
  update(dt: number) {
    // the first minutes: one crab alone by the wreck to learn the roll on, a pair further on, and only then the packs
    if (!this.w.flags.opened && !this.w.flags.surge1 && this.w.tick > 3 && this.w.zone.id === 'overworld') { this.w.flags.opened = 1; const es = this.w.ents.filter((q) => q.k === K.Enemy && q.alive && q.team !== 0 && !q.def.startsWith('c_') && !q.ai?.boss).map((q) => ({ q, d: Math.hypot(q.x - POI.wreck[0], q.y - POI.wreck[1]) })).filter((v) => v.d < 34).sort((a, b) => a.d - b.d); let nearN = 0, midN = 0; for (const v of es) { if (v.d < 15) { if (nearN++ >= 1) v.q.remove = true; } else if (midN++ >= 2) v.q.remove = true; } }
    if (this.stage !== this.savedStage) { if (this.savedStage) this.after(1.5, () => this.w.emit({ t: 'save' })); this.savedStage = this.stage; } // every story milestone is written down at once
    if ((this.w.tick % 6) === 2 && (this.w.flags.sail === 1 || this.w.flags.sail_turn || this.w.flags.epi_ship === 1 || (this.w.tick % 60) === 2)) this.sailUpdate();
    // finds: hidden while the sea covers them; dig spots glint when someone is near
    if ((this.w.tick % 40) === 13 && this.w.zone.id === 'overworld') { const w = this.w; for (const o of w.ents) { if (o.k !== K.Obj || !o.data?.find) continue; const dry = w.depthAt(o.x, o.y) <= 0.08; o.model = dry ? o.data.fm : ''; if (dry && o.data.use !== 'net' && w.rng.chance(0.4) && w.players.some((p) => Math.hypot(p.x - o.x, p.y - o.y) < 14)) w.emit({ t: 'glint', x: o.x, y: o.y }); if (dry && o.data.use === 'net' && (w.tick % 320) === 13 && w.players.some((p) => Math.hypot(p.x - o.x, p.y - o.y) < 10)) { w.emit({ t: 'bark', id: o.id, s: w.rng.pick(['peep!', 'peep...', '!']), x: o.x, y: o.y }); w.sfx('gull_cry', o.x, o.y, 0.35); } } }
    // ---- water inside: the Marigold's hold floods once her log is read; the sea-cave breathes with the swell; the Trench fills in the last phase
    { const w = this.w, f = w.flags, z = w.zone;
      if (z.id === 'stern') {
        if (f.stern_flood) {
          const t = w.time - f.stern_flood; z.sea = Math.min(3.2, 2.33 + t * 0.011);
          if (t < 6 && (w.tick % 9) === 0) for (const p of w.players) w.emit({ t: 'ripple', x: p.x + w.rng.range(-3, 3), y: p.y + w.rng.range(-3, 3) });
          if ((w.tick % 200) === 0) { w.emit({ t: 'shake', a: 0.3 }); w.sfx('break_wood', w.players[0]?.x ?? 0, w.players[0]?.y ?? 0, 0.5); }
          if ((w.tick % 300) === 150 && t > 6 && w.ents.filter((o) => o.alive && o.data?.floodAdd).length < 3) { const p = w.rng.pick(w.players); for (let k = 0; k < 12; k++) { const an = w.rng.range(0, 6.283), r = w.rng.range(5, 8); const x = p.x + Math.cos(an) * r, y = p.y + Math.sin(an) * r; if (z.tAt(x, y) !== 0 && z.free(x, y, 0.8) && w.depthAt(x, y) > 0.15) { const j = w.spawnEnemy('jelly', x, y, { lvl: Math.max(1, p.pl!.char.level - 1), tag: 'add' }); j.data.floodAdd = 1; j.ai!.alert = 1; w.emit({ t: 'ripple', x, y }); break; } } }
        } else z.sea = -10;
      } else if (f.stern_flood) f.stern_flood = 0;
      if (z.id === 'cave') { const s = 0.5 - 0.5 * Math.cos(w.time * 6.283 / 20); z.sea = 1.08 + 0.9 * s * s * (3 - 2 * s); if ((w.tick % 1200) === 300) w.sfx('tide_turn', w.players[0]?.x ?? 0, w.players[0]?.y ?? 0, 0.5);
        if ((w.tick % 1200) === 900 && !f.bells) { const p0 = w.players[0]; if (p0) { const d = Math.hypot(p0.x - 39.5, p0.y - 33); if (d < 30) { w.sfx('bell', 39.5, 33, 0.5); const o = w.ents.find((q) => q.s === 'bell5'); if (o && d < 14) w.emit({ t: 'bark', id: o.id, s: '...', x: o.x, y: o.y }); } } } } // the swell stirs the bells: somewhere south, one tolls
      if (z.id === 'trench') { const u = w.ents.find((o) => o.def === 'undertow' && o.alive); const fl = u?.data?.flood ?? 0; const tgt = fl > 0 ? Math.min(2.5, 1.75 + fl * 0.0055) : -10; z.sea = tgt < 0 ? (z.sea > 1.5 ? z.sea - 0.004 : -10) : Math.max(tgt, Math.min(z.sea, tgt)); }
    }
    // you wake at the lit beacon nearest to where you last walked, not the last one you happened to touch
    if ((this.w.tick % 120) === 11 && this.w.zone.id === 'overworld' && this.w.flags.surge1 && !this.w.flags.surge) { const ld = this.w.players[0]; if (ld && ld.alive) { let bd = 1e9; for (const k in this.beacons) { const mk = this.beacons[k] ? this.w.zone.markers[k] : null; if (!mk) continue; const d2 = Math.hypot(mk.x - ld.x, mk.y - ld.y); if (d2 < bd) { bd = d2; this.respawnAt = k; } } } }
    if ((this.w.tick % 120) === 11 && this.w.zone.id === 'overworld' && (this.stage === 'strand' || this.stage === 'wake') && !this.w.flags.surge1 && !this.w.flags.omen_done && !this.w.replica && !this.w.ents.some((e) => e.data?.omen)) { const f = this.w.flags; const e = this.w.spawnEnemy('w_brute', f.omen_x ?? 119, f.omen_y ?? 141.6, { lvl: 1, tag: 'omen' }); e.team = TEAM.NONE; e.data.omen = 1; e.data.mode = f.omen_seen ? 2 : 0; e.ai!.alert = 0; }
    if ((this.w.tick % 120) === 7 && this.w.zone.id === 'overworld' && this.w.flags.town_intro && !this.w.flags.mender_done && !this.w.ents.some((e) => e.data?.mender)) this.spawnMender(this.w.flags.mender_x ?? POI.beacon2[0] + 8, this.w.flags.mender_y ?? POI.beacon2[1] + 4);
    if ((this.w.tick % 300) === 151 && this.w.flags.town_intro && this.stage !== 'title') for (const d of deedState(this.w)) if (d.done && !d.paid && !this.w.flags['deedseen_' + d.id]) { this.w.flags['deedseen_' + d.id] = 1; this.w.emit({ t: 'toast', s: `<span class="gold">Deed done:</span> ${d.text}. Collect at the notice board.` }); this.w.sfx('quest'); break; }
    // Lowmark notices where you have been: one short scene the next time you walk in after each lead
    if ((this.w.tick % 60) === 31 && this.w.zone.id === 'overworld' && this.stage === 'leads' && !this.w.flags.surge && this.w.cine <= 0 && !this.bossFight() && this.w.time > (this.w.flags.reactAt ?? 0)) {
      const w = this.w, f = w.flags, tm = w.zone.markers.town, ld = w.players[0];
      if (tm && ld && ld.alive && Math.hypot(ld.x - tm.x, ld.y - tm.y) < 11 && !w.near(ld.x, ld.y, 12).some((o) => o.k === K.Enemy && o.alive && o.team !== 0)) {
        const R: [string, any, [string, string][]][] = [
          ['react_stern', f.lead_stern, [['tally', 'That is the Marigold\'s log under your arm. You went into the stern.'], ['you', 'Your shelves are full of her timber.'], ['tally', 'Everyone\'s shelves are. In Lowmark we do not ask the sea where it shops.']]],
          ['react_tangle', f.lead_tangle, [['pip', 'You smell like the singing pools. Did you see a man with a net down there?'], ['you', 'What comes up with the tide used to be people, Pip.'], ['pip', 'I know. I leave fish out for them. Do not tell Hale.']]],
          ['react_candle', f.lead_candle, [['hale', 'You have been up the Candle. Ansel talks when he is tired.'], ['you', 'Forty ships in his ledger. My name is the last line.'], ['hale', 'And in thirty winters nobody here has buried a child for hunger. Weigh it how you like.']]],
        ];
        R.unshift(['sail_w', f.sail === 2 && w.day > (f.sail_day ?? 0), [['hale', 'Someone fed a cairn last night. Ships talk to other ships.'], ['hale', 'You cost this town a winter. I will remember who.'], ['pip', 'I saw her sails turn. I waved. Do not tell.']]]);
        R.unshift(['sail_s', f.sail === 3 && w.day > (f.sail_day ?? 0), [['hale', 'The Petrel. Oak, rope, forty barrels. Your share is on the table.'], ['you', 'There were lanterns on her deck. People were holding them.'], ['hale', 'There always are.']]]);
        const nx = R.find((q) => q[1] && !this.hints['scene_' + q[0]] && this.npc(q[2][0][0]));
        if (nx) { f.reactAt = w.time + 50; this.say(nx[0], nx[2], undefined, w.players.length > 1); if (nx[0] === 'sail_s') { for (const q of w.players) q.pl!.char.brass += 60; w.emit({ t: 'toast', s: 'Your share of the Petrel: <span class="gold">+60◈</span>' }); } }
      }
    }
    // townsfolk stretch their legs by day
    if ((this.w.tick % 200) === 77 && this.w.zone.id === 'overworld' && !this.w.flags.surge && !this.w.isNight() && this.stage !== 'title') {
      const w = this.w; const folk = w.ents.filter((e) => e.k === K.Npc && e.def.startsWith('folk') && !e.data.walk); const n = folk.length ? w.rng.pick(folk) : null;
      if (n && w.nearestPlayer(n.x, n.y, 30) && !w.nearestPlayer(n.x, n.y, 2)) { const d = n.data; d.ox ??= n.x; d.oy ??= n.y; const a = w.rng.range(0, TAU), r = w.rng.range(1.2, 3.6); const tx = d.ox + Math.cos(a) * r, ty = d.oy + Math.sin(a) * r; if (w.zone.free(tx, ty, 0.5) && w.los(n.x, n.y, tx, ty, false)) d.walk = { x: tx, y: ty, speed: 1.9, max: 6, face: w.rng.range(0, TAU) }; }
    }
    // shore life: keep a few shy animals around the crew, out on the flats
    if ((this.w.tick % 100) === 31 && this.w.zone.id === 'overworld' && !this.w.flags.surge && this.stage !== 'title' && this.w.players[0]) {
      const w = this.w, z = w.zone, lead = w.players[0]; let n = 0; for (const e of w.ents) if (e.k === K.Enemy && e.def.startsWith('c_')) n++;
      for (let k = 0; k < 6 && n < 6; k++) {
        const a = w.rng.range(0, TAU), r = w.rng.range(13, 21); const x = lead.x + Math.cos(a) * r, y = lead.y + Math.sin(a) * r;
        if (!z.inb(x | 0, y | 0) || !z.free(x, y, 0.6) || (x > 29 && x < 60 && y > 101 && y < 155)) continue;
        const depth = w.depthAt(x, y), t = z.tAt(x, y); let def = '';
        if (depth > 0.1 && depth < 0.45) def = w.rng.chance(0.35) ? 'c_otter' : ''; else if (depth <= 0 && (t === T.SAND || t === T.SHINGLE || t === T.MUD)) def = w.rng.chance(0.72) ? 'c_crab' : 'c_puffin';
        if (!def || w.near(x, y, 5).some((o) => o.k === K.Enemy && o.alive && o.team !== TEAM.NONE)) continue;
        const m = def === 'c_crab' ? w.rng.int(1, 3) : 1; for (let i = 0; i < m; i++) { const e = w.spawnEnemy(def, x + i * 0.5, y + (i % 2) * 0.4, { lvl: 1, tag: 'critter' }); e.team = TEAM.NONE; e.maxHp = e.hp = 9999; n++; }
      }
    }
    this.tickTimers(dt);
    const w = this.w, f = w.flags; this.t += dt;
    if (w.restT > 0) { w.restT -= dt; if (w.restT <= 0) this.doRest(); }
    if (this.surge) this.surgeTick(dt);
    const lead = w.players[0]; if (!lead) return;
    if (this.stage === 'wake') { w.timeFrozen = true; w.dayT = 0.40 * DAY_LEN; }
    else if (this.stage === 'strand') {
      if (!this.beacons.beacon1) { w.timeFrozen = true; w.dayT = 0.40 * DAY_LEN; }
      if (w.zone.id === 'overworld' && dist(lead.x, lead.y, w.zone.markers.gate.x, w.zone.markers.gate.y) < 7) { this.stage = 'surge'; this.respawnAt = 'beacon0'; this.beacons.beacon1 = this.beacons.beacon1 ?? 0; this.sceneT = 30; this.say('gate', [['hale', 'Survivors. Off the Marigold, by your coats.'], ['hale', 'The tide is coming, and what comes up with it. Get inside the wall.'], ['hale', 'You can hold a boat-hook? Then hold my gate.']], () => { if (this.sceneT > 0.5) this.sceneT = 0.5; }); w.emit({ t: 'save' }); }
    } else if (this.stage === 'surge' && !this.surge && this.sceneT > 0) { this.sceneT -= dt; if (this.sceneT <= 0) this.startSurge(1, true); }
    // leaving the wreck without kneeling by the cook still moves the story on
    if (this.stage === 'wake' && dist(lead.x, lead.y, POI.wreck[0], POI.wreck[1]) > 16) { this.stage = 'strand'; this.note('q_survive', 'Wrecked', 'The Marigold is gone. A bell tolls in the west.'); }
    // a friendly bout ends when someone falls
    if (f.duel && (w.tick % 20) === 0) { const down = w.players.find((p) => p.pl!.ps === PS.Down); if (down) { f.duel = 0; const win = w.players.find((p) => p !== down && p.pl!.ps !== PS.Down); for (const p of w.players) { if (p.pl!.ps === PS.Down) { p.pl!.ps = PS.Free; p.pl!.psT = 0; } p.hp = p.maxHp; p.invuln = 2; } w.emit({ t: 'banner', s: 'BOUT OVER', s2: win ? `${win.pl!.char.name} takes it.` : '' }); w.sfx('levelup'); } }
    // overheard lines: people speak once when you first come near
    if ((w.tick % 30) === 0) for (const n of w.near(lead.x, lead.y, 4.5)) {
      if (n.k !== K.Npc || this.hints['b_' + n.def + this.stage]) continue; let line = '';
      const st = this.stage;
      if (n.def === 'cook' && !f.cook_dead) line = '...here... over here...';
      else if (n.def === 'tally' && st === 'town') line = 'Marigold stock. Good timber, that.';
      else if (st === 'end' && n.def === 'tally') line = f.ending === 1 ? 'No wrecks, no stock. I am learning to fish. Badly.' : f.ending === 2 ? 'Fresh timber every spring tide. Your cut is in the till.' : 'Nothing comes up any more. Not Bloom, not salvage. Quiet shop.';
      else if (st === 'end' && n.def === 'brannock') line = f.ending === 1 ? 'Took the boards down myself. Good oak. It will make a boat.' : f.ending === 2 ? 'More hooks. Always more hooks.' : 'Ansel walked east and did not look back. I banked his fire for him.';
      else if (st === 'end' && n.def === 'pip') line = f.ending === 3 ? 'It is so dark now. The strays sleep better.' : f.ending === 1 ? 'A ship went by with all its lamps lit! It was the prettiest thing.' : 'Hale gave me a coin from the wreck. I buried it.';
      else if (st === 'end' && n.def === 'ferry') line = f.ending === 3 ? 'No fires to row to. I row anyway.' : 'I row at the flood. To fires only.';
      else if (n.def === 'tally' && f.sail === 2 && st !== 'end' && !this.hints.b_tally_sail) { this.hints.b_tally_sail = 1; line = 'Hale says I am to charge you double. I shall charge you the same and tell her double.'; }
      else if (n.def === 'tally' && f.sail === 3 && st !== 'end' && !this.hints.b_tally_sail) { this.hints.b_tally_sail = 1; line = 'Petrel stock, fresh in. Do not look at the names on the crates.'; }
      else if (n.def === 'brannock' && f.sail === 3 && st !== 'end' && !this.hints.b_bran_sail) { this.hints.b_bran_sail = 1; line = 'Forty pair of boots came in on the tide. I am to make hooks of the nails.'; }
      else if (n.def === 'brannock' && f.sail === 2 && st !== 'end' && !this.hints.b_bran_sail) { this.hints.b_bran_sail = 1; line = 'Good fire, that. I said nothing. I saw nothing.'; }
      else if (n.def === 'tally' && st === 'leads' && !f.read_manifest && !this.hints.b_tally_purser) { this.hints.b_tally_purser = 1; line = 'A purser keeps the papers aft of the galley, behind the stores. I never find the papers.'; }
      else if (n.def === 'brannock' && st === 'leads' && !f.bells && !this.hints.b_bran_bells) { this.hints.b_bran_bells = 1; line = 'Forty ships, and not one bell ever came to my forge. Ask the keeper where bells go.'; }
      else if (n.def === 'tally' && st === 'leads' && !f.odd_buried) line = 'Your cook is still out by the bow. The gulls will have him.';
      else if (n.def === 'pip' && st === 'leads' && !f.mender_done) line = 'Dad went out past the second cairn for his net. Hale says don\'t look.';
      else if (n.def === 'pip' && f.mender_done && !this.hints.b_pip_home) { this.hints.b_pip_home = 1; line = 'He hums when I bring the lamp.'; }
      else if (n.def === 'folk0' && st === 'town') line = 'Off the Marigold? ...Sorry for it.';
      else if (n.def === 'folk3' && (st === 'town' || st === 'leads')) line = 'Nailed it up this morning. Paint\'s still wet.';
      else if (n.def === 'pip' && st === 'town') line = 'Don\'t tell Hale I feed them.';
      else if (n.def === 'brannock' && st === 'town') line = 'Wall held. Thirty years it\'s held.';
      else if (n.def === 'hale' && st === 'leads' && f.lead_candle) line = 'You\'ve been up the Candle. I can smell the oil.';
      else if (n.def === 'hale' && st === 'leads' && this.leads() >= 2) line = 'Whatever you think you know — we ate.';
      else if (n.def === 'ferry' && st === 'town') line = 'I row at the flood. To fires only.';
      else if (n.def === 'ansel' && w.zone.id === 'lighthouse' && !f.lead_candle) line = 'You came up the well. Nobody comes up the well.';
      else if (n.def === 'ansel' && st === 'ebb' && !f.has_lamp) line = 'Here. Before she sees.';
      if (line) { this.hints['b_' + n.def + st] = 1; this.bark(n, line, 3.5); }
    }
    // tide bell
    const p = w.phase();
    if (!w.timeFrozen && w.zone.id === 'overworld') {
      if (p > 0.455 && p < 0.46 && !this.barkT.bell) { this.barkT.bell = 1; w.sfx('bell'); const nf = this.nearestFire(); w.emit({ t: 'banner', s: 'THE TIDE IS TURNING', s2: nf && nf.d > 14 ? `Nearest fire: ${nf.name}, ${Math.round(nf.d)} paces ${nf.dir}.` : 'Get to high ground.' }); }
      if (p > 0.395 && p < 0.4 && !this.barkT.bell0 && w.zone.id === 'overworld') { this.barkT.bell0 = 1; const nf = this.nearestFire(); if (nf && nf.d > 62) { w.sfx('bell', undefined, undefined, 0.6); w.emit({ t: 'toast', s: `Lowmark's bell: the tide turns soon, and the nearest fire is <span class="gold">${Math.round(nf.d)} paces ${nf.dir}</span> (${nf.name}).` }); } }
      if (p > 0.6) this.barkT.bell = this.barkT.bell0 = 0;
    }
    // marker of cleared spawns (so a cleared camp stays cleared until the next tide)
    if ((w.tick % 120) === 0 && w.zone.id === 'overworld') {
      w.zone.spawns.forEach((s, i) => { if (this.cleared.has(i)) return; if (!w.ents.some((e) => e.k === K.Enemy && e.alive && e.ai!.spawnTag === 's' + i) && w.nearestPlayer(s.x, s.y, 30)) this.cleared.add(i); });
      // creatures caught by the flood slip away
      if (w.tide > 0.6) for (const e of w.ents) if (e.k === K.Enemy && e.alive && !e.flying && !e.ai!.boss && e.ai!.spawnTag !== 'surge' && w.depthAt(e.x, e.y) > 0.6 && !w.nearestPlayer(e.x, e.y, 14)) e.remove = true;
    }
    // the singing: a directional hum near the Tangle at dusk (diegetic guidance)
    if ((w.tick % 240) === 0 && !f.lead_tangle && w.zone.id === 'overworld' && dist(lead.x, lead.y, POI.sinkhole[0], POI.sinkhole[1]) < 70) w.emit({ t: 'sing', x: POI.sinkhole[0], y: POI.sinkhole[1] });
    // carrying the lamp: Bloom everywhere is drawn to the bearer
    if (f.has_lamp && !this.complete && w.zone.id !== 'trench' && (w.tick % 90) === 0) for (const e of w.near(lead.x, lead.y, 16)) if (e.k === K.Enemy && e.alive && e.team === TEAM.BLOOM && e.ai && (e.ai.st === AS.Idle || e.ai.st === AS.Wander)) { e.ai.tgt = lead.id; e.ai.alert = 1; setSt(e, AS.Chase); }
  }
  onKill(e: Ent, killer: Ent | null) {
    void killer; const w = this.w;
    if (e.data?.bounty) { w.flags['bounty' + w.day] = 1; w.flags.bounties = (w.flags.bounties ?? 0) + 1; w.emit({ t: 'banner', s: 'BOUNTY TAKEN', s2: e.data.bounty + ' will trouble Lowmark no more.' }); const tier = this.lootTier(4) + 1; for (const p of w.players) { const d = dropLoot(w, 'gear', e.x, e.y, tier, null, 2); d.owner = p.pl!.slot + 1; } dropLoot(w, 'brass', e.x, e.y, 150 + this.enemyLevel() * 20); dropLoot(w, 'pearl', e.x, e.y, 2); w.giveXp(250); if ((w.flags.bounties ?? 0) % 2 === 1) this.giveRelic(1); w.emit({ t: 'save' }); return; }
    if (e.def === 'stray' && e.data?.spar) this.sparEnd(e, true);
    if (w.bossId === e.id) w.bossId = 0;
    if (e.ai!.boss) this.bossDown(e.def);
    if (e.ai!.spawnTag && e.ai!.spawnTag !== 'surge' && w.zone.id !== 'overworld' && !w.ents.some((o) => o !== e && o.k === K.Enemy && o.alive && o.ai!.spawnTag === e.ai!.spawnTag)) w.flags['dead_' + e.ai!.spawnTag] = 1;
    if (!this.hints.shell && e.def === 'scuttler') { /* first crab down */ }
  }
  onBreak(e: Ent) {
    if (e.s) this.taken.add(e.s);
    if (e.def === 'bloomheart') {
      const w = this.w, f = w.flags; f[e.s] = 1; const n = HEARTS.filter((_, i) => f['heart' + i]).length;
      w.emit({ t: 'burst', x: e.x, y: e.y, s: 'poison' }); w.sfx('jelly_pop', e.x, e.y); w.giveXp(35, e.x, e.y);
      if (n < 3) { w.emit({ t: 'banner', s: `NEST ${n} / 3`, s2: 'The singing falters.' }); }
      else { w.emit({ t: 'banner', s: 'THE SINGING STOPS', s2: 'Something stirs in the sinkhole.' }); w.sfx('story_sting'); }
    }
  }

  // ---------------------------------------------------------------- save
  serialize() { return { stage: this.stage, journal: this.journal, beacons: this.beacons, respawnAt: this.respawnAt, complete: this.complete, ending: this.ending, hints: this.hints, taken: [...this.taken].slice(0, 200), takenDay: this.w.day }; }
  load(d: any) { this.stage = d.stage; this.journal = d.journal ?? []; this.beacons = d.beacons ?? { beacon0: 1 }; this.respawnAt = d.respawnAt ?? 'beacon0'; this.complete = !!d.complete; this.ending = d.ending ?? ''; this.hints = d.hints ?? {}; if (this.stage === 'surge') this.stage = 'strand'; this.taken.clear(); if (Array.isArray(d.taken) && d.takenDay === this.w.day) for (const k of d.taken) this.taken.add(k); }
}
void rollItem;
