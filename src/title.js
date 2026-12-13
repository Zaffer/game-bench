// Title screen, character creation, intro crawl.
import { G } from './state.js';
import { ui, $, el } from './ui.js';
import { input } from './input.js';
import { camera, gfx, makeCanvas } from './gfx.js';
import { actorFrame } from './actors.js';
import { CALLINGS } from './skills.js';
import { game } from './game.js';
import { generateOverworld } from './overworld.js';
import { newProfile, loadProfile, hasSave, deleteProfile, saveSettings } from './save.js';
import { playMusic, sfx, resumeAudio } from './audio.js';
import { esc } from './util.js';
import { toggleFullscreen } from './menus.js';
import { prebake } from './render.js';

export const title = {
  show() {
    G.mode = 'title';
    if (!G.overworld) G.overworld = generateOverworld();
    G.level = G.overworld; G.entities = []; G.players = [];
    G.save = G.save || newProfile('x', 'vanguard');
    G.dayTime = 0.9;
    camera.x = 100; camera.y = 108;
    prebake(G.level, 100, 104, 2);
    game.populateOverworld();
    this.t = 0;
    const s = $('#screen');
    s.classList.remove('hidden');
    const save = loadProfile();
    s.innerHTML = `<div class="title-logo">LANTERNFALL</div><div class="title-sub">The last light of Hearthmere is guttering.</div>
      <div class="menu-list">${save ? `<button class="btn primary" data-nav data-a="continue" data-default="1">Continue <span class="dim">— ${esc(save.hero.name)}, Lv ${save.hero.level} ${CALLINGS[save.hero.calling].name}</span></button>` : ''}
      <button class="btn ${save ? '' : 'primary'}" data-nav data-a="new" ${save ? '' : 'data-default="1"'}>New Game</button>
      <button class="btn" data-nav data-a="online">Online Multiplayer</button>
      <button class="btn" data-nav data-a="settings">Settings</button>
      <button class="btn" data-nav data-a="credits">Credits</button>
      <button class="btn danger" data-nav data-a="exit">Exit</button></div>
      <div class="title-foot">Keyboard + mouse • gamepad • touch • v1.0</div>`;
    const L = ui.pushLayer(s, { onBack: () => {} });
    this.layer = L;
    s.onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      resumeAudio(); playMusic('title');
      if (a === 'continue') this.begin(save);
      else if (a === 'new') { if (save) ui.confirm('Start a new game? Your current hero will be lost.', () => this.create()); else this.create(); }
      else if (a === 'settings') { ui.open('settingsOnly'); }
      else if (a === 'fs') toggleFullscreen();
      else if (a === 'online') ui.open('online', { fromTitle: true });
      else if (a === 'credits') ui.dialog([{ who: 'Lanternfall', text: 'Design, code, pixel art, music & sound: generated procedurally, made with care.\nFont: "Lantern" pixel font (original).\nNetworking: Trystero (MIT) by Dan Motzenbecker.\n\nThank you for playing.' }]);
      else if (a === 'exit') location.href = '/';
    };
  },
  update(dt) {
    this.t += dt;
    camera.x = 100 + Math.sin(this.t * 0.05) * 6; camera.y = 106 + Math.cos(this.t * 0.04) * 4;
    G.time += dt;
    camera.update(dt);
  },
  create() {
    const s = $('#screen');
    ui.popLayer(this.layer);
    let calling = 'vanguard', diff = G.settings.difficulty || 'normal';
    s.innerHTML = `<div class="box" style="max-width:96vw;max-height:96vh;overflow:auto"><div class="hdr" style="text-align:center">Choose your Calling</div><div class="callings"></div>
      <div class="sep"></div><div class="row wrap" style="justify-content:center"><span>Name</span><input class="name" maxlength="14" value="${esc(G.settings.name || 'Ash')}" data-nav>
      <span style="margin-left:8px">Difficulty</span>${['story', 'normal', 'hard'].map((d) => `<button class="btn ${d === diff ? 'primary' : ''}" data-nav data-d="${d}">${d[0].toUpperCase() + d.slice(1)}</button>`).join('')}</div>
      <div class="dim diffdesc" style="text-align:center;margin-top:4px"></div>
      <div class="row" style="justify-content:center;margin-top:8px"><button class="btn" data-nav data-back>Back</button><button class="btn primary" data-nav data-go>Begin the Journey</button></div></div>`;
    const wrap = $('.callings', s);
    for (const k of ['vanguard', 'ranger', 'arcanist']) {
      const C = CALLINGS[k];
      const b = el('button', 'box calling' + (k === calling ? ' sel' : ''));
      b.dataset.nav = ''; b.dataset.c = k; if (k === calling) b.dataset.default = 1;
      const cv = makeCanvas(24, 32); b.appendChild(cv);
      b.insertAdjacentHTML('beforeend', `<div class="gold">${C.name}</div><div style="margin:3px 0">${C.role}</div><div class="dim">${C.lore}</div>`);
      wrap.appendChild(b);
    }
    const anim = () => {
      if (!s.querySelector('.callings')) return;
      s.querySelectorAll('.calling').forEach((b) => {
        const cv = b.querySelector('canvas'), x = cv.getContext('2d');
        const k = b.dataset.c, sel = k === calling;
        const t = performance.now() / 1000;
        const pose = sel ? (Math.floor(t * 1.2) % 3 === 2 ? 'atk' : 'walk') : 'idle';
        const fr = actorFrame(k, pose, pose === 'atk' ? Math.floor(t * 8) % 3 : Math.floor(t * (pose === 'walk' ? 8 : 2)) % (pose === 'walk' ? 4 : 2), false, false);
        x.clearRect(0, 0, 24, 32); x.drawImage(fr.c, 12 - fr.ax, 30 - fr.ay);
      });
      requestAnimationFrame(anim);
    };
    anim();
    const descs = { story: 'Story: forgiving combat, slower enemy attacks. For enjoying the tale.', normal: 'Normal: the intended balance of action and strategy.', hard: 'Hard: tougher, faster enemies. Telegraphs are shorter. For veterans.' };
    const upd = () => { s.querySelectorAll('[data-d]').forEach((b) => b.classList.toggle('primary', b.dataset.d === diff)); s.querySelectorAll('.calling').forEach((b) => b.classList.toggle('sel', b.dataset.c === calling)); $('.diffdesc', s).textContent = descs[diff]; };
    upd();
    const inp = $('input.name', s);
    inp.onfocus = () => (input.textFocus = true); inp.onblur = () => (input.textFocus = false);
    inp.onclick = () => inp.focus();
    const L = ui.pushLayer(s, { onBack: () => { ui.popLayer(L); this.show(); } });
    s.onclick = (e) => {
      const c = e.target.closest('[data-c]'); if (c) { calling = c.dataset.c; sfx('ui'); upd(); return; }
      const d = e.target.closest('[data-d]'); if (d) { diff = d.dataset.d; sfx('ui'); upd(); return; }
      if (e.target.closest('[data-back]')) { ui.popLayer(L); this.show(); return; }
      if (e.target.closest('[data-go]')) {
        const name = (inp.value || 'Ash').trim().slice(0, 14) || 'Ash';
        G.settings.name = name; G.settings.difficulty = diff; saveSettings(G.settings);
        deleteProfile();
        ui.popLayer(L);
        this.intro(newProfile(name, calling));
      }
    };
  },
  intro(profile) {
    const s = $('#screen');
    const pages = [
      'For three hundred years, the Great Lantern of Hearthmere has burned at the heart of our isle.\n\nIts light holds back the Gloam — the living dark that waits between the stars.',
      'Three nights ago, Sera, the last Warden, walked out of the village and into the dark.\n\nShe took the three Ember Hearts that fed the Lantern’s flame.',
      'Now the Lantern gutters.\nThe Gloam creeps closer every night.\n\nAnd you — Sera’s last apprentice — carry the only other ember-lantern left in the world.',
    ];
    let i = 0;
    const show = () => {
      s.innerHTML = `<div class="crawl">${esc(pages[i])}</div><button class="btn primary" style="margin-top:16px" data-nav data-default="1" data-n>${i < pages.length - 1 ? 'Continue' : 'Awaken'}</button><button class="btn" style="margin-top:6px" data-nav data-skip>Skip</button>`;
      ui.autoFocus(L);
    };
    const L = ui.pushLayer(s, { onBack: () => { i = pages.length; go(); } });
    const go = () => { ui.popLayer(L); this.begin(profile, true); };
    s.onclick = (e) => {
      if (e.target.closest('[data-skip]')) return go();
      if (e.target.closest('[data-n]')) { sfx('ui'); i++; if (i >= pages.length) go(); else show(); }
    };
    show();
  },
  begin(profile, fresh) {
    if (this.beginning) return;
    this.beginning = true;
    if (this.layer) ui.popLayer(this.layer);
    ui.layers.length = 0;
    G.paused = false;
    const s = $('#screen');
    ui.fade(() => {
      s.classList.add('hidden'); s.innerHTML = '';
      game.start(profile);
      ui.buildHud();
      if (input.lastDevice === 'touch' || ('ontouchstart' in window && navigator.maxTouchPoints > 0 && !matchMedia('(pointer:fine)').matches)) ui.enableTouch();
      if (fresh) { G.save.world.flags.fresh = 1; }
      game.save();
      G.paused = false;
      this.beginning = false;
    });
  },
};

ui.register('settingsOnly', () => {
  import('./menus.js').then(({ tabRenderers }) => {
    const L = ui.panel(`<div class="tabs"><span class="hdr grow">Settings</span><button class="btn x" data-nav data-close>×</button></div><div class="pbody"></div>`, {});
    const body = $('.pbody', L.root);
    const r = () => { body.innerHTML = ''; tabRenderers.settings(body, {}, L, r); ui.refocus(L); };
    r();
  });
});
