// Campfire cooking: three things in the pot, tags decide the dish. Pure data + resolution (headless-testable).
// A dish is shared by everyone at the fire: a heal now and one modest meal buff (only one meal buff at a time).
import { CATCHES } from './fishing';

/** ingredient id -> cooking tags. Fish come from the catch table; the rest are item ids other modules may hand out. */
export const INGREDIENTS: Record<string, { name: string; icon: string; tags: string[] }> = {
  berries: { name: 'Berries', icon: 'icon/berries', tags: ['sweet'] },
  honey: { name: 'Honey', icon: 'icon/honey', tags: ['sweet'] },
  mushroom: { name: 'Mushroom', icon: 'icon/mushroom', tags: ['hearty'] },
  glimmercap: { name: 'Glimmercap', icon: 'icon/glimmercap', tags: ['hearty', 'glow'] },
  egg: { name: 'Egg', icon: 'icon/egg', tags: ['hearty'] },
  meat: { name: 'Meat', icon: 'icon/meat', tags: ['hearty'] },
  bread: { name: 'Bread', icon: 'icon/bread', tags: ['hearty'] },
  squash: { name: 'Squash', icon: 'icon/squash', tags: ['hearty', 'sweet'] },
  herb: { name: 'Herbs', icon: 'icon/herb', tags: ['herb'] },
  tallowroot: { name: 'Tallowroot', icon: 'icon/tallowroot', tags: ['herb', 'oily'] },
  honeythistle: { name: 'Honeythistle', icon: 'icon/honeythistle', tags: ['herb', 'sweet'] },
};
for (const c of CATCHES) if (c.tags.length) INGREDIENTS[c.id] = { name: c.name, icon: c.icon, tags: c.tags };

export interface DishDef {
  id: string; name: string; icon: string; desc: string;
  /** fraction of max HP restored */
  heal: number;
  /** meal status id ('' = none) and its duration in seconds */
  status: string; dur: number;
  /** what the buff does, for the UI */
  effect: string;
  /** returns true when the pot's tag counts make this dish (checked in order; first match wins) */
  needs(t: Record<string, number>, n: number): boolean;
}
const g = (t: Record<string, number>, k: string): number => t[k] || 0;
export const DISHES: DishDef[] = [
  { id: 'lampfish_broth', name: 'Lamp-Fish Broth', icon: 'icon/stew', heal: 0.5, status: 'meal_glow', dur: 240, effect: 'You glow softly; the Gloam bites less.',
    desc: 'It lights the bowl from inside. You feel faintly visible.', needs: (t, n) => n >= 2 && g(t, 'glow') >= 1 },
  { id: 'eel_pie', name: 'Tallow-Eel Pie', icon: 'icon/pie', heal: 0.6, status: 'meal_stout', dur: 210, effect: 'Blows land softer.',
    desc: 'Rich enough to count as armour.', needs: t => g(t, 'oily') >= 1 && g(t, 'hearty') >= 1 },
  { id: 'strand_chowder', name: 'Strand Chowder', icon: 'icon/stew', heal: 0.6, status: 'meal_stout', dur: 180, effect: 'Blows land softer.',
    desc: 'Crab, fish, and an argument about whether to add milk.', needs: t => g(t, 'shell') >= 1 && g(t, 'fish') >= 1 },
  { id: 'fishers_stew', name: "Fisher's Stew", icon: 'icon/stew', heal: 0.55, status: 'meal_swift', dur: 210, effect: 'Light on your feet.',
    desc: 'Two fish and something green. The road feels shorter after.', needs: t => g(t, 'fish') >= 2 && g(t, 'herb') >= 1 },
  { id: 'sweet_porridge', name: 'Honeyed Porridge', icon: 'icon/bread', heal: 0.45, status: 'meal_swift', dur: 180, effect: 'Light on your feet.',
    desc: 'Breakfast, whatever the hour.', needs: t => g(t, 'sweet') >= 1 && g(t, 'hearty') >= 1 },
  { id: 'hearth_roast', name: 'Hearth Roast', icon: 'icon/roast', heal: 0.6, status: 'meal_stout', dur: 150, effect: 'Blows land softer.',
    desc: 'Plain, hot, and exactly enough.', needs: t => g(t, 'hearty') >= 2 },
  { id: 'herb_tea', name: 'Marsh Tea', icon: 'icon/tea', heal: 0.25, status: 'meal_keen', dur: 180, effect: 'A keener eye for the telling blow.',
    desc: 'Bitter, briny, bracing. Clears the head like cold wind.', needs: (t, n) => g(t, 'herb') >= 1 && g(t, 'herb') + g(t, 'sweet') >= n && g(t, 'fish') === 0 },
  { id: 'grilled_fish', name: 'Grilled Fish', icon: 'icon/roast', heal: 0.4, status: 'meal_keen', dur: 120, effect: 'A keener eye for the telling blow.',
    desc: 'On a stick, over the fire, the way it has always been done.', needs: t => g(t, 'fish') >= 1 || g(t, 'shell') >= 1 },
  { id: 'pot_luck', name: 'Pot Luck', icon: 'icon/stew', heal: 0.25, status: '', dur: 0, effect: 'Warm, at least.',
    desc: 'Nobody asks what is in it. Nobody wants to know.', needs: () => true },
];
export const DISH_BY_ID: Record<string, DishDef> = {};
for (const d of DISHES) DISH_BY_ID[d.id] = d;
export const MEAL_STATUSES = ['meal_glow', 'meal_stout', 'meal_swift', 'meal_keen'];
export const POT_SLOTS = 3;

export function potTags(ids: string[]): Record<string, number> {
  const t: Record<string, number> = {};
  for (const id of ids) { const ing = INGREDIENTS[id]; if (ing) for (const k of ing.tags) t[k] = (t[k] || 0) + 1; }
  return t;
}
/** What do these (1..3) ingredients make? null for an empty pot. */
export function resolveDish(ids: string[]): DishDef | null {
  const pot = ids.filter(id => !!INGREDIENTS[id]).slice(0, POT_SLOTS);
  if (!pot.length) return null;
  const t = potTags(pot);
  for (const d of DISHES) if (d.needs(t, pot.length)) return d;
  return DISH_BY_ID.pot_luck;
}
