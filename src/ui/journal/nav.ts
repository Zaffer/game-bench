// Objective bearing shared by the HUD arrow, the journal map line and the agent API (observe().objectiveMarker).
// Everything is derived from the lead player's CURRENT position and expressed in screen space (what the player sees).
import { G } from '../../core/game';
import { worldDirToScreen } from '../../core/types';

export interface NavMarker {
  /** world-tile offset from the lead player (same frame as observe() entities) */
  dx: number; dy: number; dist: number;
  /** unit screen-space direction (x right, y down) and its angle in radians */
  sx: number; sy: number; angle: number;
  name: string; poi: string;
}
const OPENING: [RegExp, string][] = [
  [/roadside waylamp/i, 'road_waylamp'], [/Tallow Road to Gloamwick/i, 'village_gate'], [/Guttered Candle/i, 'inn'],
];
/** where another area is entered from, seen from the vale */
const DOORS: Record<string, string> = { chapel: 'drowned_chapel', beacon: 'beacon_tower', undertow: 'hollow' };
const v = { x: 0, y: 0 };
const SCREEN_WORDS = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];

/** poi id the objective line is about ('' when unknown) */
export function objectivePoi(text: string): string {
  if (!text) return '';
  for (const [re, id] of OPENING) if (re.test(text)) return id;
  try {
    const leads = G.story ? G.story.leads() : [];
    let best = '', len = 0;
    for (const l of leads) {
      if (!l.active || !l.objective || !l.hint || !l.hint.poi) continue;
      if (text.startsWith(l.objective) && l.objective.length > len) { best = l.hint.poi; len = l.objective.length; }
    }
    return best;
  } catch { return ''; }
}

/** marker toward a poi from the lead player, or null when the place is unknown / not reachable from this area */
export function markerTo(poiId: string): NavMarker | null {
  const me = G.players && G.players[0], w = G.world, area = G.area;
  if (!poiId || !me || !w || !area) return null;
  try {
    let p = w.pois(area.id).find(q => q.id === poiId) || null;
    if (!p && area.id === 'vale') {
      for (const a in DOORS) if (w.pois(a).some(q => q.id === poiId)) { p = w.pois('vale').find(q => q.id === DOORS[a]) || null; break; }
    }
    if (!p) return null;
    const dx = p.x - me.x, dy = p.y - me.y, dist = Math.hypot(dx, dy);
    worldDirToScreen(dx, dy, v);
    return { dx, dy, dist, sx: v.x, sy: v.y, angle: Math.atan2(v.y, v.x), name: p.name, poi: p.id };
  } catch { return null; }
}
export function objectiveMarker(text: string): NavMarker | null { return markerTo(objectivePoi(text)); }

/** "up-left" etc: where it lies on the SCREEN as the player sees the world */
export function screenWord(m: NavMarker): string { return SCREEN_WORDS[((Math.round(m.angle / (Math.PI / 4)) % 8) + 8) % 8]; }
export function paces(dist: number): string {
  if (dist > 150) return 'far';
  return (dist < 20 ? Math.round(dist) : Math.round(dist / 5) * 5) + ' paces';
}
/** the objective line as shown on the HUD plate */
export function shownObjective(): string {
  const t = typeof document !== 'undefined' ? document.querySelector('.gw-objective-text') : null;
  return (t && t.textContent) || '';
}
