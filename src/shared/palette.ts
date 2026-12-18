// Master palette shared by the bake tool and the runtime.
// Every ramp has 6 shades: [outline, dark2, dark1, mid, light1, light2].
// Palette index = 1 + ramp*6 + shade. Index 0 = transparent.

export const SHADES = 6;

function hsl(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

/** Hue-shifted ramp: shadows drift toward `shadowHue` (cool), highlights toward warm. */
function ramp(h: number, s: number, lLo: number, lHi: number, opts: { hs?: number; sat2?: number; hl?: number } = {}) {
  const out: [number, number, number][] = [];
  const hs = opts.hs ?? 24; // total hue shift across ramp
  const hl = opts.hl ?? 12;
  // outline: very dark, cool, saturated
  out.push(hsl(h - hs * 1.2 + (h > 60 && h < 250 ? 20 : -20), Math.min(1, s * 0.9 + 0.1), Math.max(0.05, lLo * 0.42)));
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const l = lLo + (lHi - lLo) * Math.pow(t, 0.92);
    const sat = s * (1 - 0.35 * Math.pow(t, 2.2)) * (0.85 + 0.15 * Math.sin(t * Math.PI)) * (opts.sat2 ?? 1);
    const hue = h - hs * (1 - t) * (h > 50 && h < 250 ? -0.6 : 0.6) + hl * t * (h > 50 && h < 200 ? -1 : 1) * 0.5;
    out.push(hsl(hue, sat, l));
  }
  return out;
}

export interface RampDef { name: string; colors: [number, number, number][] }

const R: RampDef[] = [];
function def(name: string, colors: [number, number, number][]) { R.push({ name, colors }); }

// --- people ---
def('skin', ramp(24, 0.52, 0.34, 0.80, { hs: 30 }));
def('skinDark', ramp(20, 0.45, 0.20, 0.55, { hs: 30 }));
def('oilskin', ramp(46, 0.92, 0.30, 0.70, { hs: 40 }));       // yellow raincoat (P1)
def('oilRed', ramp(6, 0.72, 0.26, 0.62, { hs: 26 }));
def('oilTeal', ramp(172, 0.62, 0.22, 0.60, { hs: 30 }));
def('oilWhite', ramp(210, 0.16, 0.42, 0.92, { hs: 30 }));
def('cloth', ramp(215, 0.30, 0.20, 0.56, { hs: 20 }));        // navy wool
def('clothBrown', ramp(26, 0.36, 0.20, 0.52, { hs: 22 }));
def('leather', ramp(18, 0.46, 0.15, 0.44, { hs: 20 }));
def('hair', ramp(22, 0.40, 0.10, 0.36, { hs: 20 }));
def('hairGrey', ramp(215, 0.10, 0.36, 0.80, { hs: 16 }));
// --- materials ---
def('wood', ramp(26, 0.42, 0.19, 0.55, { hs: 26 }));
def('woodWet', ramp(200, 0.22, 0.14, 0.42, { hs: 22 }));
def('woodPale', ramp(34, 0.30, 0.34, 0.72, { hs: 26 }));
def('iron', ramp(210, 0.14, 0.24, 0.84, { hs: 24 }));
def('brass', ramp(40, 0.70, 0.22, 0.72, { hs: 36 }));
def('rust', ramp(14, 0.62, 0.18, 0.54, { hs: 26 }));
def('rope', ramp(40, 0.40, 0.30, 0.70, { hs: 22 }));
def('sail', ramp(42, 0.22, 0.44, 0.88, { hs: 26 }));
def('stone', ramp(225, 0.12, 0.22, 0.64, { hs: 30 }));
def('stoneWarm', ramp(32, 0.16, 0.26, 0.66, { hs: 30 }));
def('slate', ramp(232, 0.20, 0.13, 0.42, { hs: 24 }));
def('bone', ramp(44, 0.26, 0.40, 0.90, { hs: 30 }));
def('glass', ramp(186, 0.50, 0.26, 0.86, { hs: 24 }));
// --- nature ---
def('kelp', ramp(98, 0.50, 0.13, 0.48, { hs: 40 }));
def('seagrass', ramp(140, 0.44, 0.16, 0.52, { hs: 36 }));
def('coralPink', ramp(348, 0.62, 0.28, 0.76, { hs: 26 }));
def('coralOrange', ramp(18, 0.80, 0.28, 0.70, { hs: 26 }));
def('coralPurple', ramp(276, 0.42, 0.20, 0.66, { hs: 26 }));
def('shellRed', ramp(8, 0.66, 0.20, 0.60, { hs: 30 }));        // crab
def('shellBlue', ramp(205, 0.52, 0.18, 0.60, { hs: 26 }));
def('shellGold', ramp(44, 0.80, 0.24, 0.72, { hs: 36 }));      // elite
def('flesh', ramp(336, 0.40, 0.24, 0.70, { hs: 26 }));         // bloom / anemone
def('bloom', ramp(168, 0.70, 0.16, 0.66, { hs: 46 }));         // bioluminescent teal
def('bloomDeep', ramp(262, 0.52, 0.12, 0.52, { hs: 36 }));     // deep violet
def('feather', ramp(210, 0.08, 0.46, 0.96, { hs: 20 }));
def('fur', ramp(24, 0.44, 0.16, 0.50, { hs: 22 }));            // otter
def('furPale', ramp(34, 0.36, 0.46, 0.86, { hs: 22 }));
def('eel', ramp(150, 0.36, 0.10, 0.44, { hs: 40 }));
// --- light / fx ---
def('flame', [[70, 16, 20], [150, 40, 18], [222, 92, 20], [250, 160, 40], [255, 222, 110], [255, 250, 220]]);
def('glim', [[10, 40, 60], [18, 92, 110], [30, 160, 160], [90, 226, 200], [180, 250, 226], [240, 255, 250]]);
def('ink', [[8, 8, 14], [14, 14, 24], [22, 22, 38], [34, 32, 56], [52, 48, 80], [80, 74, 112]]);

export const RAMPS = R;
export const RAMP: Record<string, number> = {};
R.forEach((r, i) => (RAMP[r.name] = i));
if (R.length * SHADES + 1 > 256) throw new Error('palette overflow: ' + R.length);

/** Flat RGB array of the base palette (256 entries). */
export function basePalette(): Uint8Array {
  const out = new Uint8Array(256 * 3);
  R.forEach((r, ri) => r.colors.forEach((c, si) => {
    const i = 1 + ri * SHADES + si;
    out[i * 3] = c[0]; out[i * 3 + 1] = c[1]; out[i * 3 + 2] = c[2];
  }));
  return out;
}

/** Palette variants: each row remaps some ramps to others. Row 0 = identity. */
export const VARIANTS: { name: string; map: Record<string, string> }[] = [
  { name: 'base', map: {} },
  { name: 'p2', map: { oilskin: 'oilRed' } },
  { name: 'p3', map: { oilskin: 'oilTeal' } },
  { name: 'p4', map: { oilskin: 'oilWhite' } },
  { name: 'elite', map: { shellRed: 'shellGold', eel: 'shellGold', flesh: 'coralOrange', feather: 'shellGold', bloom: 'flame' } },
  { name: 'blue', map: { shellRed: 'shellBlue', flesh: 'coralPurple', coralPink: 'coralPurple' } },
  { name: 'deep', map: { shellRed: 'bloomDeep', flesh: 'bloomDeep', eel: 'bloomDeep', cloth: 'bloomDeep', feather: 'slate' } },
  { name: 'brown', map: { oilskin: 'clothBrown', cloth: 'clothBrown', hair: 'hairGrey' } },
  { name: 'navy', map: { oilskin: 'cloth', cloth: 'slate' } },
  { name: 'white', map: {} }, // filled with white at runtime (hit flash)
  { name: 'mender', map: { woodWet: 'oilskin', kelp: 'hairGrey' } }, // Pip's father: a Wearer still in his yellow oilskin
  { name: 'deckB', map: { woodWet: 'clothBrown' } }, { name: 'deckC', map: { woodWet: 'rust', slate: 'woodWet' } }, { name: 'stray', map: { fur: 'furPale', shellRed: 'shellBlue', feather: 'slate' } }, { name: 'stray2', map: { fur: 'slate', shellRed: 'shellGold', feather: 'furPale' } }, // drowned crews wore different coats
];
export const VARIANT: Record<string, number> = {};
VARIANTS.forEach((v, i) => (VARIANT[v.name] = i));

export function variantPalettes(): Uint8Array {
  const base = basePalette();
  const out = new Uint8Array(256 * 4 * VARIANTS.length);
  VARIANTS.forEach((v, vi) => {
    for (let i = 0; i < 256; i++) {
      let src = i;
      if (i > 0) {
        const ri = Math.floor((i - 1) / SHADES), si = (i - 1) % SHADES;
        if (ri < R.length) {
          const to = v.map[R[ri].name];
          if (to !== undefined) src = 1 + RAMP[to] * SHADES + si;
        }
      }
      const o = (vi * 256 + i) * 4;
      if (v.name === 'white' && i > 0) { out[o] = 255; out[o + 1] = 250; out[o + 2] = 235; }
      else { out[o] = base[src * 3]; out[o + 1] = base[src * 3 + 1]; out[o + 2] = base[src * 3 + 2]; }
      out[o + 3] = i === 0 ? 0 : 255;
    }
  });
  return out;
}
