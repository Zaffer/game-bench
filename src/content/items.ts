// Item catalogue: every thing a Wick can own. Plain data + the small effect functions for usables and the extra lantern arts.
// Gear stats are summed by src/progress (recalc); weapons/arts are registered into the sim's registries here.
import { G } from '../core/game';
import { TEAM_GLOAM, type DamageInfo, type Entity } from '../core/types';
import '../sim/content';
import { registerWeapon, registerArt, registerStatus, weaponDef, type WeaponDef } from '../sim/defs';
import { registerArtEffect } from '../sim/arts';
import { applyStatus, canHit, explode, spawnProjectile } from '../sim/combat';
import { addFlame } from '../sim/player';
import { igniteTile } from '../sim/env';
import { setLit } from '../sim/interact';
import type { Ent } from '../sim/types';

export type ItemKind = 'weapon' | 'garb' | 'charm' | 'wick' | 'lens' | 'use' | 'throw' | 'upgrade' | 'mat' | 'key';
/** additive modifiers summed over a player's equipment */
export interface Mods { hp: number; stamina: number; atk: number; def: number; light: number; flask: number; flame: number; art: number; wax: number }
export const NO_MODS: Mods = { hp: 0, stamina: 0, atk: 0, def: 0, light: 0, flask: 0, flame: 0, art: 0, wax: 0 };
export interface ItemDef {
  id: string; name: string; icon: string; desc: string;
  kind: ItemKind;
  /** 0 common, 1 fine, 2 rare, 3 relic */
  rarity: number;
  /** wax to buy; sells for 40% (0 = cannot be sold) */
  price: number;
  mods?: Partial<Mods>;
  /** lens: the ArtDef id it teaches */
  art?: string;
  /** one short line of what it actually does, shown under the description */
  note?: string;
  /** usables: return false when it would be wasted (not consumed) */
  use?: (e: Ent) => boolean;
}
export const ITEMS: Record<string, ItemDef> = {};
export const ITEM_LIST: ItemDef[] = [];
export const RARITY_NAMES = ['Common', 'Fine', 'Rare', 'Relic'];
export const KIND_NAMES: Record<ItemKind, string> = { weapon: 'Weapon', garb: 'Garb', charm: 'Charm', wick: 'Wick', lens: 'Lens', use: 'Provision', throw: 'Throwable', upgrade: 'Keepsake', mat: 'Material', key: 'Key item' };
function item(d: ItemDef): ItemDef { ITEMS[d.id] = d; ITEM_LIST.push(d); return d; }
export function itemDef(id: string): ItemDef | undefined { return ITEMS[id]; }
/** Unknown ids still resolve to something showable so a typo elsewhere never crashes a screen. */
export function itemOrStub(id: string): ItemDef {
  return ITEMS[id] || { id, name: id.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()), icon: 'icon/bag', desc: 'Something picked up along the road.', kind: 'key', rarity: 0, price: 0 };
}

/** progress sets this so art effects scale with Glow + gear */
export const hooks = { artPow: (_e: Entity): number => 1 };

// ------------------------------------------------------------------ weapons
function variant(base: string, w: Partial<WeaponDef> & { id: string; name: string }): void {
  const b = weaponDef(base); if (!b) return;
  registerWeapon({ ...b, ...w });
}
variant('reed_bow', { id: 'bow_harthorn', name: 'Hart-horn Bow', damage: 20, critChance: 0.16, chargeMul: 2.5, onHit: { id: 'kindled_mark', dur: 3, chance: 1 } });
variant('quarry_maul', { id: 'hammer_kiln', name: 'Kiln Hammer', damage: 25, dtype: 'fire', onHit: { id: 'burning', dur: 4, chance: 0.5 } });
variant('wick_blade', { id: 'choir_blade', name: 'Choir Blade', damage: 15, dtype: 'light', parryWindow: 0.22, critChance: 0.1 });
variant('quarry_maul', { id: 'slagbreaker', name: 'Slagbreaker', damage: 27, chargeMul: 2.5, moveMul: 0.9 });
variant('lamp_glaive', { id: 'keepers_staff', name: "Keeper's Staff", damage: 19, dtype: 'light', critChance: 0.1 });
variant('moth_knives', { id: 'moth_needles', name: 'Moth-needles', damage: 10, critChance: 0.2, onHit: { id: 'bleeding', dur: 5, chance: 0.4 } });
registerStatus({ id: 'kindled_mark', name: 'Dazzled', icon: 'icon/kindled', good: false, dur: 3, speedMul: 0.8, taken: { light: 1.25, fire: 1.15 }, tint: 0xffe2a6 });
registerStatus({ id: 'ward_slow', name: 'Lamp-bound', icon: 'icon/warded', good: false, dur: 0.7, speedMul: 0.55, tint: 0xffe2a6 });

const W = (id: string, icon: string, rarity: number, price: number, desc: string, note: string): ItemDef =>
  item({ id, name: weaponDef(id)?.name || id, icon: 'icon/' + icon, desc, note, kind: 'weapon', rarity, price });
W('lamp_glaive', 'pole', 0, 60, 'Guild issue. A lamp-hook on a long ash haft, for keeping the dark at the far end.', 'Pole: reach and wide sweeps; third hit is a long thrust.');
W('wick_blade', 'blade', 1, 140, 'A short honest sword with a wax-sealed grip. It forgives a late guard.', 'Blade: fast and balanced, the most generous parry.');
W('quarry_maul', 'maul', 1, 150, 'It broke stone for forty years before it broke anything that screamed.', 'Maul: slow, shrugs off hits mid-swing; the heavy cracks the ground.');
W('moth_knives', 'knives', 1, 140, 'Paired, pale, and quiet. Made for the back of a thing that never heard you.', 'Knives: very fast; backstabs hit 2.5x; may open a bleed.');
W('reed_bow', 'bow', 1, 130, 'Marsh reed and gut string. Hold to draw; the vale goes quiet when you do.', 'Bow: hold Attack to draw; heavy shots pierce.');
W('bow_harthorn', 'bow', 3, 0, 'Strung between two tines the Glimmerhart let fall. Its arrows carry a little dawn.', 'Arrows dazzle: slowed, and weak to light and fire for 3 s.');
W('hammer_kiln', 'maul', 3, 0, "Marta's own. The head still holds the kiln's heat, and shares it.", 'Deals fire damage; half its blows set the target burning.');
W('choir_blade', 'blade', 3, 0, 'It hums one held note. Shades flinch from the sound before the edge.', 'Deals light damage (Gloam-things are weak to it); widest parry.');
W('slagbreaker', 'maul', 3, 0, 'Pulled from the Maw. Whatever it was mining, it finished.', 'Fully charged heavies hit 2.5x and shake the ground.');
W('keepers_staff', 'pole', 3, 0, "Maren's staff, worn smooth where a hand held it through a long watch.", 'Deals light damage with a keener edge.');
W('moth_needles', 'knives', 2, 320, 'Thin as proboscises. They drink more than they cut.', 'Bleeds nearly half the time, and for longer.');

// ------------------------------------------------------------------ garb
const garb = (id: string, name: string, icon: string, rarity: number, price: number, mods: Partial<Mods>, desc: string): ItemDef =>
  item({ id, name, icon: 'icon/' + icon, desc, kind: 'garb', rarity, price, mods });
garb('oilskin_coat', 'Oilskin Coat', 'coat', 0, 40, {}, 'Waxed against rain and worse. Every Wick is buried in one, eventually.');
garb('poachers_hides', "Poacher's Hides", 'hood', 1, 180, { def: 0.06, stamina: 15 }, 'Light, mud-coloured, and cut to run in.');
garb('kiln_apron', 'Kiln Apron', 'coat', 1, 200, { def: 0.1, hp: 15 }, 'Scorched leather thick as a plank. Sparks slide off it; so do claws, mostly.');
garb('wardens_mail', "Warden's Mail", 'shield', 2, 340, { def: 0.18, stamina: -10 }, 'Old Guild ringmail. Heavy as a promise, and as hard to put down.');
garb('lamplighters_best', "Lamplighter's Best", 'coat', 3, 0, { def: 0.08, art: 0.15, light: 1, flame: 1 }, 'Brass buttons, ember lining. Worn to light the Beacon, in the old days.');

// ------------------------------------------------------------------ charms
const charm = (id: string, name: string, icon: string, rarity: number, price: number, mods: Partial<Mods>, desc: string): ItemDef =>
  item({ id, name, icon: 'icon/' + icon, desc, kind: 'charm', rarity, price, mods });
charm('charm_moth', 'Moth Charm', 'charm_moth', 1, 160, { wax: 0.2 }, 'A pressed wing in glass. Wax finds its way to you: +20% gloamwax.');
charm('charm_bell', 'Vesper Bell', 'charm_bell', 1, 170, { flame: 1 }, 'It rings when no one touches it. Your lantern holds one more pip of Flame.');
charm('charm_tooth', 'Wolf-tooth Cord', 'charm_tooth', 1, 170, { atk: 0.07 }, 'Thornwolf fangs on a gut cord. You hit 7% harder, and feel worse about it.');
charm('charm_salt', 'Salt Poke', 'charm_salt', 1, 160, { def: 0.07 }, 'A pinch of blessed salt at the throat. Take 7% less harm.');
charm('ring_brass', 'Brass Ring', 'ring_brass', 1, 150, { stamina: 15 }, 'A lamp-fitting worn as a ring. +15 breath for the long fights.');
charm('charm_harts_favour', "Hart's Favour", 'antler', 3, 0, { hp: 20, light: 1.2 }, 'A velvet tine, freely given. The dark stands a little further off.');

// ------------------------------------------------------------------ wicks (lantern passive)
const wick = (id: string, name: string, icon: string, rarity: number, price: number, mods: Partial<Mods>, desc: string, note: string): ItemDef =>
  item({ id, name, icon: 'icon/' + icon, desc, note, kind: 'wick', rarity, price, mods });
wick('wick_steady', 'Steady Wick', 'wick_steady', 0, 60, { flask: 1, hp: 10 }, 'Burns even and slow. The first wick every apprentice trims.', '+1 flask draught, +10 health.');
wick('wick_hungry', 'Hungry Wick', 'wick_hungry', 2, 260, { hp: -15 }, 'It eats. Feed it kills and it gives the Flame back.', 'Every kill restores 1 Flame. -15 health.');
wick('wick_cold', 'Cold Wick', 'wick_cold', 2, 260, { atk: 0.12, light: -1.6 }, 'A blue, mean little flame that throws almost no light.', '+12% damage, but your lantern reaches 1.6 tiles less.');
wick('wick_twin', 'Twin Wick', 'wick_twin', 1, 200, { stamina: 15, flame: 1 }, 'Two threads braided. One always keeps the other lit.', '+15 breath and +1 Flame pip.');
wick('wick_choir', 'Choir Wick', 'wick_steady', 3, 0, { art: 0.2 }, 'Braided from bell-rope. It sings back when struck.', 'Arts are 20% stronger; every parry restores 1 Flame.');

// ------------------------------------------------------------------ lenses (lantern arts)
registerArt({ id: 'ward', name: 'Ward', icon: 'icon/warded', cost: 2, cooldown: 14, cast: 0.2, recovery: 0.3, effect: 'ward', sfx: 'art_ward', params: { radius: 3.2, dur: 8, heal: 0.02 }, desc: 'Set a halo of lamplight on the ground for 8 s. Wicks inside mend; Gloam is driven out; all else is slowed.' });
registerArt({ id: 'wickstep', name: 'Wickstep', icon: 'icon/flame_pip', cost: 1, cooldown: 5, cast: 0.05, recovery: 0.16, effect: 'wickstep', sfx: 'art_step', params: { range: 5, damage: 16 }, desc: 'Gutter here, kindle there: blink five tiles toward your aim, untouchable, scorching what you pass through.' });
registerArt({ id: 'requiem', name: 'Requiem', icon: 'icon/sun', cost: 4, cooldown: 20, cast: 0.8, recovery: 0.5, effect: 'requiem', sfx: 'bell', params: { radius: 6.5, damage: 70 }, desc: 'A held note of pure light. After a long breath, everything near you learns what dawn is.' });
const lens = (id: string, art: string, icon: string, rarity: number, price: number, desc: string): ItemDef =>
  item({ id, name: G.defs?.arts?.[art]?.name ? G.defs.arts[art].name + ' Lens' : id, icon: 'icon/' + icon, desc, kind: 'lens', rarity, price, art });
const LENS = (id: string, art: string, name: string, icon: string, rarity: number, price: number, desc: string): ItemDef => { const d = lens(id, art, icon, rarity, price, desc); d.name = name; return d; };
LENS('lens_flare', 'flare', 'Flare Lens', 'lantern', 0, 80, 'The first lens: throw the shutter wide and let the light do the shouting.');
LENS('lens_bolt', 'bolt', 'Cinder Lens', 'flame_pip', 0, 80, 'Focuses a coal of lamp-fire into something you can throw.');
LENS('lens_ward', 'ward', 'Ward Lens', 'warded', 2, 0, "Ground in the chapel's glass. It makes a small, stubborn daylight.");
LENS('lens_wickstep', 'wickstep', 'Wickstep Lens', 'glass', 2, 280, 'Finch swears it is safe. Finch has never used it.');
LENS('lens_requiem', 'requiem', 'Requiem Lens', 'sun', 3, 0, 'The Beacon in miniature. It asks for everything the lantern has.');

// ------------------------------------------------------------------ provisions + throwables
const INFO: DamageInfo = { amount: 0, type: 'fire', src: null, x: 0, y: 0, dirX: 0, dirY: 0 };
function heal(e: Ent, n: number): boolean {
  if (e.hp >= e.maxHp) return false;
  e.hp = Math.min(e.maxHp, e.hp + n);
  G.fx.burst('heart', e.x, e.y, 1.2, 4, { speed: 0.6, up: 1.4 }); G.audio.play('eat', { x: e.x, y: e.y });
  return true;
}
function clearFog(x: number, y: number, r: number, keep = 0.1): void {
  const a = G.area; if (!a) return;
  const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(a.w - 1, Math.floor(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(a.h - 1, Math.floor(y + r));
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (Math.hypot(tx + 0.5 - x, ty + 0.5 - y) <= r) a.fog[ty * a.w + tx] *= keep;
}
const aimOf = (e: Ent): number => (e.ctl ? e.ctl.aim : e.facing);
const use = (id: string, name: string, icon: string, kind: ItemKind, rarity: number, price: number, desc: string, note: string, fn: (e: Ent) => boolean): ItemDef =>
  item({ id, name, icon: 'icon/' + icon, desc, note, kind, rarity, price, use: fn });
use('bandage', 'Linen Bandage', 'bandage', 'use', 0, 18, 'Boiled linen and a firm knot. Not a cure; a postponement.', 'Mends 35 health.', e => heal(e, 35));
use('bread', 'Heel of Bread', 'bread', 'use', 0, 8, "Sabine's, a day old. Still better than courage on an empty stomach.", 'Mends 18 health.', e => heal(e, 18));
use('stew', 'Marsh Stew', 'stew', 'use', 1, 30, 'Eel, saltwort, and something Sabine will not name.', 'Mends 50 health and steadies your breath.', e => { const ok = heal(e, 50); if (e.player) e.player.stamina = e.player.maxStamina; return ok || true; });
use('tonic', 'Bitter Tonic', 'tonic', 'use', 1, 36, 'Tastes of pennies and thunder. Your hands stop shaking, then start again faster.', 'Kindled for 10 s (+30% crit) and breath refilled.', e => {
  if (e.player) e.player.stamina = e.player.maxStamina;
  applyStatus(e, 'kindled', 10, e); G.audio.play('flask', { x: e.x, y: e.y }); return true;
});
use('lamp_oil', 'Lamp Oil', 'oilpot', 'use', 0, 26, 'Clean rendered tallow oil. The lantern drinks it like a horse.', 'Restores 2 Flame pips.', e => {
  const p = e.player; if (!p || p.flame >= p.maxFlame) return false;
  addFlame(e, 2); G.audio.play('kindle', { x: e.x, y: e.y, vol: 0.5 }); return true;
});
use('honeythistle', 'Honeythistle', 'honeythistle', 'use', 1, 14, 'Sweet at the root, barbed at the crown. Harts and mothlings both love it.', 'Mends 10 health. Beasts calm to its scent.', e => heal(e, 10));
use('oilpot', 'Oil Pot', 'oilpot', 'throw', 0, 22, 'A clay pot of the cheap stuff. What it soaks, fire loves.', 'Thrown: soaks the target in oil (+50% fire damage taken).', e => {
  const a = aimOf(e); spawnProjectile('thrown_oil', e, e.x + Math.cos(a) * 0.5, e.y + Math.sin(a) * 0.5, a, 4, { knock: 1 });
  G.audio.play('swing_light', { x: e.x, y: e.y }); return true;
});
use('saltbomb', 'Salt Bomb', 'saltbomb', 'throw', 1, 34, 'Blessed salt packed round a squib. Shades come apart like wet paper.', 'Thrown 3 tiles: a burst of light damage, brutal to Gloam.', e => {
  const a = aimOf(e), x = e.x + Math.cos(a) * 3, y = e.y + Math.sin(a) * 3;
  explode(x, y, 2.6, 38 * hooks.artPow(e), 'light', e, e.team, e); clearFog(x, y, 3);
  G.fx.burst('light', x, y, 0.6, 24, { speed: 4 }); G.audio.play('explode', { x, y }); return true;
});
use('signal_flare', 'Signal Flare', 'flare', 'throw', 0, 20, 'Guild red. Burns for a breath and scares the dark for longer.', 'Burns the fog off 7 tiles around you; light-fearing things flee.', e => {
  clearFog(e.x, e.y, 7, 0); G.fx.screenFlash(0xffb0a0, 0.18, 0.4); G.fx.burst('ember', e.x, e.y, 1.4, 30, { speed: 3, up: 3 });
  const buf: Entity[] = []; const n = G.sim.query(e.x, e.y, 7, buf);
  for (let i = 0; i < n; i++) { const m = buf[i].mob; if (m && m.def.flags && m.def.flags.fearsLight) m.fear = Math.max(m.fear, 4); }
  G.audio.play('fire_start', { x: e.x, y: e.y }); return true;
});

// ------------------------------------------------------------------ keepsakes (permanent, counted from the stash)
const plain = (id: string, name: string, icon: string, kind: ItemKind, rarity: number, price: number, desc: string, note?: string): ItemDef =>
  item({ id, name, icon: 'icon/' + icon, desc, note, kind, rarity, price });
plain('dew_vial', 'Dew Vial', 'flask', 'upgrade', 2, 220, 'Dawn-dew caught off a lit lamp. Poured into the flask, it never quite runs out.', 'Permanent: +1 flask draught for the whole party (up to 3).');
plain('whetstone', 'Guild Whetstone', 'stone', 'upgrade', 1, 150, 'Slate from under the Beacon. Every edge it touches remembers.', 'Permanent: +5% weapon damage for the whole party (up to 5).');
// materials: sold to Finch for wax — the vale pays for what you clear out of it
plain('hide', 'Thornwolf Hide', 'hide', 'mat', 0, 20, 'Coarse, and it bites back for a while yet.');
plain('fang', 'Fang', 'fang', 'mat', 0, 16, 'Finch buys them for buttons. He says.');
plain('bone', 'Old Bone', 'bone', 'mat', 0, 10, 'Grave-clean. Best not to ask whose.');
plain('tusk', 'Tusker Ivory', 'tusk', 'mat', 1, 45, 'Heavy, yellow, and fairly won.');
plain('feather', 'Night Feather', 'feather', 'mat', 0, 12, 'Fletchers want them; the bow-poachers had plenty.');
plain('ore', 'Lamp-iron Ore', 'ore', 'mat', 0, 24, 'The husks were still mining it. Habit outlives the miner.');
plain('cloth', 'Mourning Cloth', 'cloth', 'mat', 0, 14, 'Black crepe, damp with something that is not water.');
plain('gloamheart', 'Gloamheart', 'gloamheart', 'mat', 2, 90, 'A knot of cold that does not thaw. The Guild pays well and asks nothing.');
// key items the story hands out / asks for
plain('sunstone', 'Sunstone', 'sunstone', 'key', 3, 0, 'A shard that kept a noon inside it. The Beacon lens was ground from its like.');
plain('lens_shards', 'Lens Shards', 'glass', 'key', 2, 0, "Splinters of the Beacon's great lens. Marta can fuse them, with heat enough.");
plain('glimmer_fat', 'Glimmer Fat', 'tallow', 'key', 2, 0, 'Tallow that glows faintly on its own. It would burn for a year.');
plain('barricade_kit', 'Barricade Kit', 'wall', 'key', 0, 0, 'Stakes, rope, and optimism. Set at a marked spot before a siege.');
plain('lamp_post_kit', 'Lamp-post Kit', 'lamp', 'key', 1, 0, 'A folded iron post and a trimmed wick. Wherever it stands, the fog will not.');
plain('deed_fallow_rise', 'Deed to Fallow Rise', 'letter', 'key', 2, 0, 'A homestead nobody else wanted. It is yours, weeds and all.');
plain('card_lamplighter', 'Card: The Lamplighter', 'card', 'key', 1, 0, "A Vesper card with your Guild's sigil. Somebody in the inn will want a game.");
plain('firstflame', 'Ember of the First Flame', 'firstflame', 'key', 3, 0, 'It was burning before the vale had a name.');
plain('key', 'Iron Key', 'key', 'key', 0, 0, 'It opens something. Things usually do.');

// ------------------------------------------------------------------ extra lantern arts
interface WardInst { x: number; y: number; area: string; t: number; tick: number; r: number; heal: number; team: number; src: number }
const wards: WardInst[] = [];
const buf: Entity[] = [];
registerArtEffect('ward', (e, art) => {
  const P = art.params;
  wards.push({ x: e.x, y: e.y, area: G.area.id, t: P.dur || 8, tick: 0, r: P.radius || 3.2, heal: (P.heal || 0.02) * hooks.artPow(e), team: e.team, src: e.id });
  G.fx.burst('light', e.x, e.y, 0.4, 30, { speed: 3 }); G.fx.screenFlash(0xffe2a6, 0.1, 0.25);
  clearFog(e.x, e.y, (P.radius || 3.2) + 1, 0);
});
/** Advance ward halos. Called by src/progress with sim-time dt. */
export function updateItemFx(dt: number): void {
  for (let i = wards.length - 1; i >= 0; i--) {
    const w = wards[i];
    w.t -= dt; w.tick -= dt;
    if (w.t <= 0 || !G.area || G.area.id !== w.area) { wards.splice(i, 1); continue; }
    if (w.tick > 0) continue;
    w.tick = 0.5;
    G.fx.telegraph('ring', w.x, w.y, { r: w.r, r2: w.r - 0.25, color: 0xffd98a }, 0.5);
    G.fx.burst('light', w.x, w.y, 0.2, 5, { speed: w.r * 1.2, up: 0.8 });
    clearFog(w.x, w.y, w.r + 0.5, 0.2);
    const n = G.sim.query(w.x, w.y, w.r, buf);
    for (let j = 0; j < n; j++) {
      const t = buf[j] as Ent;
      if (t.dead) continue;
      if (t.kind === 'player') { if (t.player && !t.player.downed && t.hp < t.maxHp) { t.hp = Math.min(t.maxHp, t.hp + t.maxHp * w.heal); G.fx.burst('heart', t.x, t.y, 1.2, 1, { speed: 0.3, up: 1 }); } continue; }
      if (!t.mob || !canHit(w.team, t)) continue;
      if (t.team === TEAM_GLOAM && !(t.mob.def.flags && t.mob.def.flags.boss)) {
        const dx = t.x - w.x, dy = t.y - w.y, d = Math.hypot(dx, dy) || 0.01;
        t.kx = (t.kx || 0) + (dx / d) * 9; t.ky = (t.ky || 0) + (dy / d) * 9;
        t.mob.fear = Math.max(t.mob.fear, 0.8);
      } else applyStatus(t, 'ward_slow', 0.7, null);
    }
  }
}
export function clearItemFx(): void { wards.length = 0; }

registerArtEffect('wickstep', (e, art, ang) => {
  const P = art.params, cs = Math.cos(ang), sn = Math.sin(ang), x0 = e.x, y0 = e.y;
  let d = 0;
  for (let s = 0.25; s <= (P.range || 5) + 1e-6; s += 0.25) { if (!G.sim.walkable(x0 + cs * s, y0 + sn * s, e.radius)) break; d = s; }
  G.fx.burst('smoke', x0, y0, 0.8, 8, { speed: 1 }); G.fx.burst('ember', x0, y0, 0.8, 10, { speed: 2, dirX: cs, dirY: sn, spread: 0.6 });
  const n = G.sim.query(x0 + cs * d * 0.5, y0 + sn * d * 0.5, d * 0.5 + 1.2, buf);
  for (let i = 0; i < n; i++) {
    const t = buf[i] as Ent;
    if (t === e || t.dead || !t.mob || !canHit(e.team, t)) continue;
    const along = Math.max(0, Math.min(d, (t.x - x0) * cs + (t.y - y0) * sn));
    if (Math.hypot(t.x - (x0 + cs * along), t.y - (y0 + sn * along)) > t.radius + 0.7) continue;
    INFO.amount = (P.damage || 16) * hooks.artPow(e); INFO.type = 'fire'; INFO.src = e; INFO.x = t.x; INFO.y = t.y; INFO.dirX = cs; INFO.dirY = sn;
    INFO.poise = 16; INFO.knock = 2; INFO.heavy = false; INFO.crit = false; INFO.blocked = false; INFO.parried = false; INFO.killed = false; INFO.backstab = false;
    G.sim.damage(t, INFO);
    if (!t.dead) applyStatus(t, 'burning', 3, e);
  }
  for (let s = 0.5; s < d; s += 0.7) { igniteTile(G.area, Math.floor(x0 + cs * s), Math.floor(y0 + sn * s)); G.fx.burst('ember', x0 + cs * s, y0 + sn * s, 0.3, 2, { speed: 0.6, up: 1.2 }); }
  e.x = x0 + cs * d; e.y = y0 + sn * d; e.vx = e.vy = 0;
  e.iframes = Math.max(e.iframes || 0, 0.4);
  G.fx.burst('light', e.x, e.y, 0.8, 14, { speed: 2.4 }); G.fx.shake(0.12, cs, sn);
});

registerArtEffect('requiem', (e, art) => {
  const P = art.params, r = P.radius || 6.5;
  explode(e.x, e.y, r, (P.damage || 70) * hooks.artPow(e), 'light', e, e.team, e);
  clearFog(e.x, e.y, r + 2, 0);
  G.fx.screenFlash(0xfff2c8, 0.5, 0.6); G.fx.shake(0.6);
  G.fx.burst('light', e.x, e.y, 1, 60, { speed: r * 2.2, life: 0.6 }); G.fx.burst('star', e.x, e.y, 1.4, 16, { speed: 3, up: 3 });
  G.fx.telegraph('ring', e.x, e.y, { r, r2: r - 0.4, color: 0xfff2c8 }, 0.35);
  const n = G.sim.query(e.x, e.y, r, buf);
  for (let i = 0; i < n; i++) {
    const t = buf[i] as Ent, k = t.interact && t.interact.kind;
    if (k === 'lamp_post' || k === 'brazier' || k === 'campfire' || k === 'candles') setLit(t, true, e);
  }
});
