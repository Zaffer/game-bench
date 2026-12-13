// Chapter One ending cinematic and transition to the endgame.
import { G } from './state.js';
import { ui, $ } from './ui.js';
import { story } from './story.js';
import { rifts } from './rift.js';
import { playMusic, sfx } from './audio.js';
import { esc } from './util.js';

const PAGES = [
  { who: 'Sera', text: 'Apprentice...? You came all this way. Into the cold.' },
  { who: 'Sera', text: 'I thought if I gave it the Hearts, it would be warm, and it would stop reaching for us. But a fire you give away just goes out.' },
  { who: 'You', text: '(You lift your lantern. Its small flame leans toward her like a flower toward the sun.)' },
  { who: 'Sera', text: 'Still burning. You kept it burning. ...Will you light mine?' },
  { who: '', text: 'Two lanterns burn in the heart of the Gloam. The dark around them does not flee — it settles, like a cat by a hearth.' },
  { who: '', text: 'And far away, in Hearthmere, the Great Lantern flares so bright that for one night there are no shadows on the isle at all.' },
];
export function playEnding() {
  G.paused = true;
  playMusic('victory');
  sfx('heart');
  let i = 0;
  const s = $('#screen');
  s.classList.remove('hidden');
  const L = ui.pushLayer(s, { onBack: () => {} });
  const show = () => {
    const p = PAGES[i];
    s.innerHTML = `<div class="crawl">${p.who ? `<div class="gold" style="margin-bottom:6px">${esc(p.who)}</div>` : ''}${esc(p.text)}</div><button class="btn primary" style="margin-top:16px" data-nav data-default="1" data-n>Continue</button>`;
    ui.autoFocus(L);
  };
  s.onclick = (e) => {
    if (!e.target.closest('[data-n]')) return;
    sfx('ui'); i++;
    if (i < PAGES.length) show(); else credits();
  };
  const credits = () => {
    const st = G.save.stats;
    s.innerHTML = `<div class="title-logo" style="font-size:calc(var(--u)*28)">Chapter One Complete</div><div class="title-sub">Lanternfall</div>
      <div class="box dark" style="min-width:min(90vw,calc(var(--u)*200))">
      <div class="stat"><span class="dim">Time</span><b>${Math.floor(st.time / 60)} min</b></div><div class="stat"><span class="dim">Level</span><b>${G.players[0].hero.level}</b></div>
      <div class="stat"><span class="dim">Monsters slain</span><b>${st.kills}</b></div><div class="stat"><span class="dim">Reactions</span><b>${st.reactions}</b></div><div class="stat"><span class="dim">Perfect dodges</span><b>${st.perfect}</b></div><div class="stat"><span class="dim">Deaths</span><b>${st.deaths}</b></div></div>
      <div class="crawl" style="margin-top:10px">Sera has come home. But beneath the isle, the Deep Rifts stir — the Gloam remembers warmth now, and it will keep reaching.\n\n<span class="gold">Endgame unlocked:</span> Deep Rifts (endless tiers), Gloam Nights, the Lantern Lanes championship, the pet arena, and Ember Tier (new game+).</div>
      <button class="btn primary" style="margin-top:12px" data-nav data-default="1" data-done>Return to Hearthmere</button>`;
    ui.autoFocus(L);
    s.onclick = (e) => {
      if (!e.target.closest('[data-done]')) return;
      ui.popLayer(L);
      s.classList.add('hidden'); s.innerHTML = '';
      story.onFinalWon();
      G.paused = false;
      if (G.rift) G.rift.returnPos = [101.5, 105.5];
      rifts.exit(true);
      setTimeout(() => { story.spawnSera(); ui.areaBanner('Epilogue', 'The Deep Rifts stir'); }, 900);
    };
  };
  show();
}
