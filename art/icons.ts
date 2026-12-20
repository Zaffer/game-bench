// 16x16 item / status / UI icons: `icon/<id>`, 1px INK outline, anchor (8,8), never trimmed (fixed-size UI cells).
import type { BakeSource, Frame } from '../tools/bake/api';
import { finishIcon, type IconDef } from './px/icon';
import { WEAPONS, GEAR, LANTERN, CONSUMABLES } from './px/icons_gear';
import { FOOD, MATERIALS } from './px/icons_goods';
import { STATUSES, UI, BUILD } from './px/icons_ui';

export const ICON_GROUPS: Record<string, IconDef[]> = {
  weapons: WEAPONS, gear: GEAR, lantern: LANTERN, consumables: CONSUMABLES, food: FOOD, materials: MATERIALS,
  statuses: STATUSES, ui: UI, build: BUILD,
};
export const ICON_DEFS: IconDef[] = Object.values(ICON_GROUPS).flat();
export const ICON_IDS: string[] = ICON_DEFS.map(d => d.id);
/** extra names other modules already use -> an existing icon */
export const ICON_ALIASES: Record<string, string> = {
  gloamwax: 'wax', candle: 'tallow', moth: 'charm_moth', pip: 'paw', gloam: 'gloamheart', low_fog: 'hidden',
  sword: 'blade', hp: 'heart', gold: 'coin',
  // the sim registers statuses as `icon/st_<id>`
  ...Object.fromEntries(STATUSES.map(d => ['st_' + d.id, d.id])),
  kindled_mark: 'dazzled', st_kindled_mark: 'dazzled', ward_slow: 'warded', st_ward_slow: 'warded', st_shielded: 'warded', st_regen: 'fed',
  card_wick: 'flame_pip', card_pip: 'paw', card_shrine_moth: 'charm_moth', card_hollow_maw: 'skull', card_choir_shade: 'cursed', card_poacher: 'sword_crossed',
};

export const source: BakeSource = {
  name: 'icons',
  frames: () => {
    const out: Frame[] = [];
    const seen = new Map<string, Frame>();
    for (const d of ICON_DEFS) {
      if (seen.has(d.id)) continue;
      const f = finishIcon(d).frame(`icon/${d.id}`, 8, 8, { noTrim: true });
      seen.set(d.id, f); out.push(f);
    }
    for (const [alias, id] of Object.entries(ICON_ALIASES)) {
      const src = seen.get(id);
      if (!src || seen.has(alias)) continue;
      out.push({ ...src, name: `icon/${alias}`, data: src.data.slice() });
    }
    return out;
  },
};
