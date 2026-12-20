// Fishing: pure data + state machine (no engine imports, so it runs headless under bun).
// Flow: cast (hold to wind, release) -> wait (ripples, a nibble or two) -> bite (press!) -> reel (keep the line taut,
// not tight: hold to pull, release to give) -> done.

export type FishRegion = 'pond' | 'marsh' | 'beach';
export type Phase = 'dawn' | 'day' | 'dusk' | 'night';
export type CatchKind = 'fish' | 'forage' | 'junk' | 'treasure';

export interface CatchDef {
  id: string; name: string; icon: string; desc: string; kind: CatchKind;
  regions: FishRegion[]; when?: Phase[];
  /** relative weight in the loot table */
  weight: number;
  /** 0..1: how hard it fights (narrower, faster zone; longer reel) */
  fight: number;
  /** cooking tags */
  tags: string[];
  /** wax Sabine pays for one */
  price: number;
  glow?: boolean;
}

export const CATCHES: CatchDef[] = [
  { id: 'pond_roach', name: 'Pond Roach', icon: 'icon/fish', kind: 'fish', regions: ['pond'], weight: 10, fight: 0.1, tags: ['fish'], price: 3,
    desc: 'Small, silver, and convinced every shadow is a heron.' },
  { id: 'mill_carp', name: 'Mill Carp', icon: 'icon/fish', kind: 'fish', regions: ['pond'], when: ['dawn', 'day'], weight: 6, fight: 0.4, tags: ['fish', 'hearty'], price: 6,
    desc: 'Fat on spilled grain. The miller calls them his other tenants.' },
  { id: 'tallow_eel', name: 'Tallow Eel', icon: 'icon/fish', kind: 'fish', regions: ['pond', 'marsh'], when: ['dusk', 'night'], weight: 6, fight: 0.55, tags: ['fish', 'oily'], price: 8,
    desc: 'Greasy enough to burn. Chandlers used to render them in lean years.' },
  { id: 'mud_loach', name: 'Mud Loach', icon: 'icon/fish', kind: 'fish', regions: ['marsh'], weight: 10, fight: 0.15, tags: ['fish'], price: 3,
    desc: 'Tastes of the marsh, which is a warning and a recommendation.' },
  { id: 'salt_pike', name: 'Salt-Pike', icon: 'icon/fish', kind: 'fish', regions: ['marsh'], weight: 5, fight: 0.75, tags: ['fish', 'hearty'], price: 10,
    desc: 'All teeth and grievance. Fights like it has somewhere to be.' },
  { id: 'sea_bream', name: 'Sea Bream', icon: 'icon/fish', kind: 'fish', regions: ['beach'], weight: 10, fight: 0.3, tags: ['fish'], price: 5,
    desc: 'Bright as a new coin. Best eaten the hour it is caught.' },
  { id: 'strand_crab', name: 'Strand Crab', icon: 'icon/scale', kind: 'fish', regions: ['beach'], weight: 6, fight: 0.2, tags: ['shell'], price: 5,
    desc: 'Lets go of the hook only when it is good and ready.' },
  { id: 'wrecker_cod', name: "Wrecker's Cod", icon: 'icon/fish', kind: 'fish', regions: ['beach'], when: ['dusk', 'night', 'dawn'], weight: 4, fight: 0.7, tags: ['fish', 'hearty'], price: 11,
    desc: 'Grows old and heavy under the wrecks, where nobody rows.' },
  { id: 'lamp_fish', name: 'Lamp-Fish', icon: 'icon/fish', kind: 'fish', regions: ['pond', 'marsh', 'beach'], when: ['dusk', 'night'], weight: 1.6, fight: 0.9, tags: ['fish', 'glow'], price: 24, glow: true,
    desc: 'It carries its own small light under the water. Nobody knows who lit it.' },
  { id: 'saltwort', name: 'Saltwort', icon: 'icon/saltwort', kind: 'forage', regions: ['marsh', 'beach'], weight: 4, fight: 0, tags: ['herb'], price: 2,
    desc: 'A briny green tangle. Not a fish, but the pot will not mind.' },
  { id: 'old_boot', name: 'Old Boot', icon: 'icon/boots', kind: 'junk', regions: ['pond', 'marsh', 'beach'], weight: 2, fight: 0.05, tags: [], price: 1,
    desc: 'Left foot. Somebody walked home lopsided.' },
  { id: 'drowned_locket', name: 'Drowned Locket', icon: 'icon/ring_brass', kind: 'treasure', regions: ['pond', 'marsh', 'beach'], weight: 0.7, fight: 0.35, tags: [], price: 40,
    desc: 'Brass gone green. Inside, a curl of hair and a name worn smooth. Greaves might know it.' },
];
export const CATCH_BY_ID: Record<string, CatchDef> = {};
for (const c of CATCHES) CATCH_BY_ID[c.id] = c;
export const FISH_IDS = CATCHES.filter(c => c.kind === 'fish').map(c => c.id);

export interface CastCtx { region: FishRegion; phase: Phase; rain?: boolean; /** ids that can only be caught once and already were */ exclude?: string[] }
type Rand = () => number;

/** how close the cast power was to the sweet band (0.6..0.85): 0..1 */
export function castQuality(power: number): number {
  if (power >= 0.6 && power <= 0.85) return 1;
  const d = power < 0.6 ? 0.6 - power : power - 0.85;
  return Math.max(0, 1 - d / 0.45);
}
/** Weighted table for a spot right now (a good cast leans away from junk and toward the fighters). */
export function catchTable(ctx: CastCtx, quality = 0.5): { def: CatchDef; w: number }[] {
  const out: { def: CatchDef; w: number }[] = [];
  for (const c of CATCHES) {
    if (c.regions.indexOf(ctx.region) < 0) continue;
    if (c.when && c.when.indexOf(ctx.phase) < 0) continue;
    if (ctx.exclude && ctx.exclude.indexOf(c.id) >= 0) continue;
    let w = c.weight;
    if (c.kind === 'junk') w *= 1.6 - quality * 1.2;
    else if (c.kind === 'fish') w *= 1 + quality * c.fight * 0.9;
    if (ctx.rain && c.kind === 'fish') w *= 1.15;
    out.push({ def: c, w });
  }
  return out;
}
export function pickCatch(ctx: CastCtx, quality: number, rand: Rand): CatchDef {
  const t = catchTable(ctx, quality);
  let total = 0; for (const e of t) total += e.w;
  let r = rand() * total;
  for (const e of t) { r -= e.w; if (r <= 0) return e.def; }
  return t[t.length - 1].def;
}
/** seconds until the bite: 2..9, shorter at dawn/dusk, in rain and after a good cast */
export function waitTime(ctx: CastCtx, quality: number, rand: Rand): number {
  let t = 2 + rand() * 7;
  if (ctx.phase === 'dawn' || ctx.phase === 'dusk') t *= 0.6;
  if (ctx.rain) t *= 0.7;
  t *= 1 - 0.25 * quality;
  return Math.max(1.6, t);
}

export type FishPhase = 'cast' | 'wait' | 'bite' | 'reel' | 'done';
export type FishEvent = 'cast' | 'nibble' | 'bite' | 'hooked' | 'early' | 'miss' | 'snap' | 'escape' | 'catch';
export type FishResult = '' | 'catch' | 'early' | 'miss' | 'snap' | 'escape' | 'cancel';

export class FishingSession {
  phase: FishPhase = 'cast';
  result: FishResult = '';
  t = 0;                 // time in the current phase
  power = 0;             // cast wind-up 0..1 (ping-pongs)
  quality = 0;
  fish: CatchDef | null = null;
  waitFor = 0; nibbles: number[] = [];
  biteWindow = 1;
  // reel
  tension = 0.45; zone = 0.5; zoneHalf = 0.16; progress = 0.18; strain = 0; slack = 0; inZone = false;
  private wasHeld = true; private ph1 = 0; private ph2 = 0; private everHeld = false;
  constructor(public ctx: CastCtx, private rand: Rand = Math.random) {}

  private end(r: FishResult): void { this.phase = 'done'; this.result = r; this.t = 0; }
  cancel(): void { if (this.phase !== 'done') this.end('cancel'); }

  /** advance; `held` = Interact is down. Returns what happened this step (usually nothing). */
  step(dt: number, held: boolean): FishEvent | null {
    const pressed = held && !this.wasHeld, released = !held && this.wasHeld;
    this.wasHeld = held;
    this.t += dt;
    switch (this.phase) {
      case 'cast': {
        if (held) this.everHeld = true;
        const u = (this.t * 0.9) % 2; this.power = u < 1 ? u : 2 - u;
        if ((released && this.everHeld) || (!held && this.t > 0.12) || this.t > 4) {
          if (this.t < 0.2) this.power = 0.3;       // a tap: a short, lazy cast
          this.quality = castQuality(this.power);
          this.fish = pickCatch(this.ctx, this.quality, this.rand);
          this.waitFor = waitTime(this.ctx, this.quality, this.rand);
          const n = this.waitFor > 3 ? (this.rand() < 0.5 ? 2 : 1) : this.rand() < 0.5 ? 1 : 0;
          this.nibbles = [];
          for (let i = 0; i < n; i++) this.nibbles.push(0.6 + this.rand() * (this.waitFor - 1.5));
          this.nibbles.sort((a, b) => a - b);
          this.biteWindow = 1.05 - 0.3 * this.fish.fight;
          this.phase = 'wait'; this.t = 0;
          return 'cast';
        }
        return null;
      }
      case 'wait': {
        if (pressed) { this.end('early'); return 'early'; }
        if (this.t >= this.waitFor) { this.phase = 'bite'; this.t = 0; return 'bite'; }
        if (this.nibbles.length && this.t >= this.nibbles[0]) { this.nibbles.shift(); return 'nibble'; }
        return null;
      }
      case 'bite': {
        if (pressed) {
          this.phase = 'reel'; this.t = 0;
          this.ph1 = this.rand() * 6.28; this.ph2 = this.rand() * 6.28;
          this.zoneHalf = 0.17 - 0.07 * this.fish!.fight;
          this.updateZone();
          this.tension = this.zone; this.progress = 0.18; this.strain = 0; this.slack = 0;
          return 'hooked';
        }
        if (this.t >= this.biteWindow) { this.end('miss'); return 'miss'; }
        return null;
      }
      case 'reel': {
        const f = this.fish!.fight;
        this.updateZone();
        this.tension += (held ? 0.85 : -0.7) * dt;
        if (this.tension < 0) this.tension = 0; else if (this.tension > 1) this.tension = 1;
        const d = this.tension - this.zone;
        this.inZone = Math.abs(d) <= this.zoneHalf;
        if (this.inZone) {
          this.progress += dt / (2.6 + 1.8 * f);
          this.strain = Math.max(0, this.strain - dt * 0.8); this.slack = Math.max(0, this.slack - dt * 0.8);
        } else {
          this.progress = Math.max(0, this.progress - dt * 0.22);
          if (d > 0) this.strain += dt * (0.55 + 0.35 * f); else this.slack += dt * (0.5 + 0.3 * f);
        }
        if (this.progress >= 1) { this.end('catch'); return 'catch'; }
        if (this.strain >= 1) { this.end('snap'); return 'snap'; }
        if (this.slack >= 1 || this.t > 16) { this.end('escape'); return 'escape'; }
        return null;
      }
    }
    return null;
  }
  private updateZone(): void {
    const f = this.fish ? this.fish.fight : 0, t = this.t;
    const amp = 0.14 + 0.16 * f, sp = 1.1 + 1.5 * f;
    this.zone = 0.5 + amp * Math.sin(t * sp + this.ph1) + (0.04 + 0.06 * f) * Math.sin(t * sp * 2.3 + this.ph2);
  }
}
