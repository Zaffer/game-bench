// Couch co-op session prompts: announces players 2-4 joining (leaving is on the journal's Party tab).
// The base HUD already draws each player's bars.
import { G } from '../core/game';
let started = false;

export function initCoopHud(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  const inp = G.input;
  if (inp) {
    // chain behind the sim's own join handler (it adds the player); we only announce it
    const prev = inp.onJoinRequest;
    inp.onJoinRequest = (slot, device) => {
      const before = G.players ? G.players.length : 0;
      if (prev) prev(slot, device);
      else if (G.sim && G.sim.started && !G.ui.blocking) G.sim.addPlayer(slot);
      const after = G.players ? G.players.length : 0;
      if (after > before) {
        const e = G.players[after - 1];
        const n = (e.player ? e.player.slot : after - 1) + 1;
        G.audio?.play('kindle');
        G.fx?.burst('light', e.x, e.y, 0.6, 14, { speed: 2.2, up: 1.5 });
        G.ui.toast(`Player ${n} joined the vigil. Leave any time from the journal's Party page.`, { kind: 'good', ms: 5200 });
      }
    };
  }
}
