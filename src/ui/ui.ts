// DOM user interface: HUD, prompts, banners, and every menu. Works with mouse, touch, keyboard and gamepad.
import type { World } from '../sim/world';
import { DAY_LEN, daylight } from '../sim/world';
import { Ent, K, PS, AS, type Ev } from '../sim/ent';
import type { View } from '../render/view';
import type { Device, Nav } from '../input/input';
import { type Item, RARITY, affText, weaponDmg, WEAPONS, UNIQUE, KNACK, SKILL, SKILLS, MATS, MEALS, xpFor, itemPower, sellValue, upgradeCost, type Char } from '../sim/items';
import * as A from '../sim/actions';
import { chooseKnack } from '../sim/player';
import { projX, projY, clamp } from '../sim/util';
import { POI, T } from '../sim/map';
import { spriteEl, spriteCanvas } from '../render/icons';
import { skillIcon } from './skillicons';

type Child = Node | string | null | undefined | false;
export function h(sel: string, props: Record<string, any> | null = null, ...kids: Child[]): HTMLElement {
  const [tag, ...cls] = sel.split('.'); const e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  if (props) for (const k of Object.keys(props)) { const v = props[k]; if (k === 'style') e.setAttribute('style', v); else if (k.startsWith('on')) (e as any)[k] = v; else if (k === 'html') e.innerHTML = v; else if (v !== undefined && v !== false) e.setAttribute(k, v); }
  for (const c of kids) if (c) e.append(c);
  return e;
}
const ICON: Record<string, string> = { gaff: 'GAFF', cutlass: 'CUT', maul: 'ANCH', gun: 'GUN', coat: 'COAT', hat: 'HAT', charm: 'CHRM' };

export interface Local { dev: Device; ent: Ent; slot: number }
export interface GameApi {
  world: World; view: View; locals: Local[]; settings: Record<string, number>; online: { role: string; code: string; peers: number; status: string };
  newGame(): void; continueGame(): void; hasSave(): boolean; saveNow(): void; exitToTitle(): void; exitSite(): void; applySettings(): void; toggleFullscreen(): void;
  hostOnline(): void; joinOnline(code: string): void; leaveOnline(): void; act(name: string, slot: number, ...args: any[]): any; playSfx(n: string): void; explored: Uint8Array; playtime: number; openCards(slot: number): void;
}
const glyphs = (d: Device | undefined) => d && d.type === 'pad' && (d as any).brand === 'ps'
  ? { atk: '□', heavy: '△', dodge: '✕', use: '○', block: 'L1', s: ['R1', 'R2', 'L2'], flask: '▲', pet: '▼', menu: 'OPTIONS', ok: '✕', back: '○', alt: '□', tab: 'L1/R1' }
  : d && d.type === 'pad' && (d as any).brand === 'nin'
  ? { atk: 'Y', heavy: 'X', dodge: 'B', use: 'A', block: 'L', s: ['R', 'ZR', 'ZL'], flask: '▲', pet: '▼', menu: '+', ok: 'B', back: 'A', alt: 'Y', tab: 'L/R' }
  : d && d.type === 'pad'
  ? { atk: 'X', heavy: 'Y', dodge: 'A', use: 'B', block: 'LB', s: ['RB', 'RT', 'LT'], flask: '▲', pet: '▼', menu: '≡', ok: 'A', back: 'B', alt: 'X', tab: 'LB/RB' }
  : d && (d.type === 'touch' || (d.type as string) === 'bot') ? { atk: '', heavy: '', dodge: '', use: '', block: '', s: ['1', '2', '3'], flask: '', pet: '', menu: '', ok: '', back: '', alt: '', tab: '' }
  : { atk: 'LMB', heavy: 'RMB', dodge: 'SPACE', use: 'E', block: 'SHIFT', s: ['1', '2', '3'], flask: 'Q', pet: 'G', menu: 'TAB', ok: 'ENTER', back: 'ESC', alt: 'X', tab: 'Q/E' };

interface HudEls { root: HTMLElement; nm: HTMLElement; hp: HTMLElement; hpLag: HTMLElement; hpT: HTMLElement; st: HTMLElement; xp: HTMLElement; pips: HTMLElement; sk: HTMLElement[]; skCd: HTMLElement[]; badge: HTMLElement; prompt: HTMLElement; promptT: HTMLElement; hold: HTMLElement; key: string }

export class UI {
  root: HTMLElement; hudLayer: HTMLElement; world2d: HTMLElement; overlay: HTMLElement; modalHost: HTMLElement; fadeEl: HTMLElement;
  huds: (HudEls | null)[] = [null, null, null, null];
  top!: HTMLElement; tideT!: HTMLElement; dialN!: HTMLElement; bossEl!: HTMLElement; bossNm!: HTMLElement; bossBar!: HTMLElement; objEl!: HTMLElement; arrow!: HTMLElement; toasts!: HTMLElement; fps!: HTMLElement;
  barks = new Map<number, { el: HTMLElement; t: number; ent: number }>();
  /** Open menus by player slot. In couch co-op each sailor can have a side panel of their own; everything written against `this.menu` works on the current one (set by whoever is navigating or clicking). */
  menus = new Map<number, { name: string; slot: number; tab: number; arg: any; el: HTMLElement; focus: number; sel: any }>(); curSlot = -1;
  get menu(): { name: string; slot: number; tab: number; arg: any; el: HTMLElement; focus: number; sel: any } | null { return this.menus.get(this.curSlot) ?? (this.menus.size ? this.menus.values().next().value! : null); }
  set menu(v: { name: string; slot: number; tab: number; arg: any; el: HTMLElement; focus: number; sel: any } | null) { if (v) { this.menus.set(v.slot, v); this.curSlot = v.slot; } else { const m = this.menu; if (m) this.menus.delete(m.slot); } }
  menuFor(slot: number) { return this.menus.get(slot) ?? null; }
  /** a menu that holds the whole world (pause, settings, any menu when playing alone) */
  blockingMenu() { for (const m of this.menus.values()) if (m.name !== 'fish' && !this.isSide(m.name)) return m; return null; }
  closeSlot(slot: number, silent = false) { if (!this.menus.has(slot)) return; this.curSlot = slot; this.close(silent); }
  tick = 0; hintQ: string[] = []; hintT = 0; curHint = ''; hintsSeen: Record<string, number> = {};
  tmp = { x: 0, y: 0 };
  titleOpen = false;
  constructor(public g: GameApi) {
    this.root = document.getElementById('ui')!;
    this.world2d = h('div', { style: 'position:absolute;inset:0' }); this.hudLayer = h('div', { style: 'position:absolute;inset:0' }); this.overlay = h('div', { style: 'position:absolute;inset:0' }); this.modalHost = h('div', { style: 'position:absolute;inset:0' }); this.fadeEl = h('div.fade');
    this.root.append(this.world2d, this.hudLayer, this.overlay, this.fadeEl, this.modalHost);
    this.buildTop(); this.resize(); addEventListener('resize', () => this.resize());
    addEventListener('pointerdown', () => { if (this.cineOn && this.sceneActive && !this.menu) this.sceneAdvance(); }); // a staged scene: tap or click anywhere for the next line
  }
  resize() { const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches; const u = Math.max(1, Math.min(innerHeight / (coarse && innerHeight < 520 ? 232 : 270), innerWidth / 440)); const inset = Math.max(0, Math.round((innerWidth - innerHeight * 2.05) / 2)); if (this.hudLayer) { this.hudLayer.style.left = inset + 'px'; this.hudLayer.style.right = inset + 'px'; } document.documentElement.style.setProperty('--u', u.toFixed(3) + 'px'); }
  private buildTop() {
    this.top = h('div.topc'); this.tideT = h('span'); this.dialN = h('i'); const dial = h('div.dial', null, this.dialN);
    this.bossNm = h('div.nm2'); this.bossBar = h('i'); this.bossEl = h('div.boss', { style: 'display:none' }, this.bossNm, h('div.bar', null, this.bossBar));
    this.top.append(h('div.tide', null, dial, this.tideT), this.bossEl);
    this.objEl = h('div.obj'); this.arrow = h('div.arrow', { style: 'display:none' }); this.toasts = h('div.toasts'); this.fps = h('div.fps');
    this.hudLayer.append(this.top, this.objEl, this.arrow, this.toasts, this.fps);
  }
  private buildHud(l: Local): HudEls {
    const gl = glyphs(l.dev);
    const nm = h('div.nm'); const hp = h('i'), hpLag = h('i.lag'), hpT = h('span'); const st = h('i'), xp = h('i'); const pips = h('div.pips');
    const sk: HTMLElement[] = [], skCd: HTMLElement[] = [];
    const skills = h('div.skills'); for (let i = 0; i < 3; i++) { const cd = h('div.cd'); const s = h('div.sk', null, cd, h('span.key', null, gl.s[i])); const lab = h('span'); s.append(lab); (s as any).lab = lab; sk.push(s); skCd.push(cd); skills.append(s); }
    const badge = h('div.badge', { style: 'display:none' });
    const root = h('div.hud.p' + this.g.locals.indexOf(l), null, badge, nm, h('div.bar', null, hpLag, hp, hpT), h('div.bar.st', null, st), pips, skills, h('div.bar.xp', null, xp));
    const hold = h('div.hold'); const promptT = h('span'); const prompt = h('div.prompt', { style: 'display:none' }, promptT, hold);
    this.hudLayer.append(root); this.world2d.append(prompt);
    return { root, nm, hp, hpLag, hpT, st, xp, pips, sk, skCd, badge, prompt, promptT, hold, key: l.dev.id };
  }

  // ------------------------------------------------------------------ per-frame
  autoCloseAt = 0; hintHold = 0;
  update(dt: number, fpsText: string) {
    if (this.autoCloseAt && performance.now() > this.autoCloseAt) { this.autoCloseAt = 0; for (const m of [...this.menus.values()]) if (m.name === 'rack') this.closeSlot(m.slot, true); } else if (this.autoCloseAt && !this.menus.size) this.autoCloseAt = 0;
    const g = this.g, w = g.world; this.tick++;
    for (let s = 0; s < 4; s++) { const l = g.locals.find((x) => x.slot === s); let hd = this.huds[s]; if (!l) { if (hd) { hd.root.remove(); hd.prompt.remove(); this.huds[s] = null; } continue; } if (hd && hd.key !== l.dev.id) { hd.root.remove(); hd.prompt.remove(); hd = null; } if (!hd) hd = this.huds[s] = this.buildHud(l); this.updHud(hd, l); }
    this.root.classList.toggle('many', g.locals.length >= 3);
    this.sceneUpd(dt);
    if (this.menu?.name === 'fish') { const lf = this.local(this.menu.slot)?.ent.pl!.fish; if (lf && lf.st === 'reel') { const a1 = document.getElementById('fprog'), a2 = document.getElementById('ftens'); if (a1) a1.style.width = clamp(lf.prog, 0, 1) * 100 + '%'; if (a2) { a2.style.width = clamp(lf.tens, 0, 1) * 100 + '%'; a2.style.background = lf.tens > 0.75 ? 'var(--red)' : lf.tens > 0.5 ? 'var(--gold)' : 'var(--green)'; } } }
    { const mo = (!!this.menu && this.menu.name !== 'fish') || this.epiOpen || !!(g as any).cardsOpen; if (mo !== this.menuOpenCls) { this.menuOpenCls = mo; document.body.classList.toggle('menuopen', mo); } if (this.sceneEl) this.sceneEl.style.visibility = this.menu || this.titleOpen || this.epiOpen || (g as any).cardsOpen ? 'hidden' : ''; }
    if ((this.tick % 60) === 0 && !this.titleOpen && !w.zone.interior) { if (w.rain > 0.5 && !this.hintsSeen.rain) { this.hintsSeen.rain = 1; this.hint('Rain. Everything out here is soaked — <span class="teal">shock bites harder</span>, fire gutters out.'); } if (w.fog > 0.5 && !this.hintsSeen.fog) { this.hintsSeen.fog = 1; this.hint('Fog. Nothing sees far in it — not them, and not you.'); } }
    const hide = this.titleOpen || this.introOpen; this.hudLayer.style.display = hide ? 'none' : ''; this.world2d.style.display = hide ? 'none' : '';
    if ((this.tick & 3) === 0) this.updTop(fpsText);
    // barks follow their speakers
    const bannerUp = !!this.overlay.querySelector('.banner');
    for (const [id, b] of this.barks) { b.t -= dt; const e = w.get(b.ent); if (b.t <= 0 || !e) { b.el.remove(); this.barks.delete(id); continue; } const p = g.view.toScreen(e.x, e.y, e.h + 0.7, this.tmp); b.el.style.left = p.x + 'px'; b.el.style.top = p.y + 'px'; b.el.style.opacity = bannerUp && p.y < innerHeight * 0.34 && Math.abs(p.x - innerWidth / 2) < innerWidth * 0.3 ? '0' : ''; }
    // hints queue
    if (this.hintT > 0) this.hintT -= dt; else if (this.hintQ.length && !this.menu && !this.sceneQ.length && !this.epiOpen) {
      // one lesson at a time, and not while someone is in the thick of it (unless it has waited long enough)
      if (g.locals.some((l) => l.ent.pl!.combatT < 2.2) && (this.hintHold += dt) < 9) return; this.hintHold = 0;
      const t = this.hintQ.shift()!; if (t.startsWith('You are hurt') && !g.locals.some((l) => l.ent.hp < l.ent.maxHp * 0.6)) { this.hintsSeen.flask = 0; return; } this.curHint = t; this.overlay.append(this.autoRemove(h('div.hintbox', { html: t }), 6500)); this.hintT = 15; setTimeout(() => { if (this.curHint === t) this.curHint = ''; }, 6400); }
    // auto-open knack drafts when things are calm
    if (this.knackHold > 0) this.knackHold -= dt;
    // a pad is plugged in but nobody is holding it: say how to drop in
    if ((this.tick % 45) === 0) { const free = !this.titleOpen && g.locals.length < 4 && (g as any).net.role !== 'client' && (g as any).input.devices().some((d2: Device) => d2.type === 'pad' && !g.locals.some((l) => l.dev === d2)); const pads = (g as any).input.devices().filter((d2: Device) => d2.type === 'pad').length; if (pads !== this.joinPads) { this.joinPads = pads; this.joinShown = 0; } if (free && !this.joinEl && this.joinShown < 20) { this.joinEl = h('div.joinhint', null, 'Controller found — press any button to wash ashore'); this.hudLayer.append(this.joinEl); } else if (this.joinEl && (!free || this.joinShown >= 20)) { this.joinEl.remove(); this.joinEl = null; } if (this.joinEl) this.joinShown += 0.75; }
    if (w.cine > 0 || this.sceneQ.length) this.knackHold = Math.max(this.knackHold, 7);
    // someone else in the crew moved the scene on: do not sit in letterbox while the world runs
    if (this.cineOn && this.sceneQ.length) { this.sceneAge += dt; if (this.sceneAge > 1.2 && !(w.cine > 0)) { this.sceneQ.length = 0; this.sceneId = ''; if (this.sceneEl) { this.sceneEl.remove(); this.sceneEl = null; } this.setCine(false); } } else this.sceneAge = 0;
    if (!this.menu && !this.titleOpen && !this.epiOpen && this.knackHold <= 0 && !(g as any).bot?.active && !(g as any).bot?.agentMode && (this.tick % 30) === 0) for (const l of g.locals) { const pl = l.ent.pl!; if ((l.dev.type as string) !== 'bot' && pl.char.offer && pl.combatT > 6 && pl.ps === PS.Free && ((l as any).stillT = Math.hypot(l.ent.vx, l.ent.vy) < 0.2 ? ((l as any).stillT ?? 0) + 0.5 : 0) >= 2 && !w.flags.surge && !w.bossActive() && !(g as any).cardsOpen && !w.flags.duel && !w.ents.some((o) => o.data?.spar || (o.def === 'duelist' && o.alive)) && !w.near(l.ent.x, l.ent.y, 15).some((o) => o.k === K.Enemy && o.alive && o.team !== 0 && !!o.ai && o.ai.st !== AS.Hidden)) { this.open('knack', l.slot); break; } }
  }
  private autoRemove(el: HTMLElement, ms: number) { setTimeout(() => el.remove(), ms); return el; }
  private updHud(hd: HudEls, l: Local) {
    const e = l.ent, pl = e.pl!, c = pl.char, st = pl.stats; const gl = glyphs(l.dev);
    const hpf = clamp(e.hp / e.maxHp, 0, 1) * 100;
    hd.hp.style.width = hpf + '%'; hd.hpLag.style.width = hpf + '%'; hd.st.style.width = clamp(pl.stam / st.stamMax, 0, 1) * 100 + '%';
    if ((this.tick & 7) === l.slot) {
      hd.hpT.textContent = Math.ceil(e.hp) + ' / ' + e.maxHp; hd.xp.style.width = clamp(c.xp / xpFor(c.level), 0, 1) * 100 + '%';
      hd.nm.innerHTML = `<span>${c.name} · SALT ${c.level}</span><span class="gold">${c.brass}◈</span>`;
      let p = ''; for (let i = 0; i < st.flaskMax; i++) p += `<div class="pip${i < pl.flask ? '' : ' off'}"></div>`;
      if (gl.flask) p += `<span class="dim">${gl.flask}</span>`;
      p += '<span style="width:calc(var(--u)*3)"></span>'; for (let i = 0; i < st.haulMax; i++) p += `<div class="crate${i < c.haul.length ? '' : ' off'}"></div>`;
      if (c.gear.weapon.wc === 'gun') p += `<span class="teal">${pl.reloadT > 0 ? 'RELOAD' : '▮'.repeat(pl.ammo)}</span>`;
      if (c.meal) p += `<span class="green" title="${MEALS[c.meal].name}">fed</span>`;
      if (c.pet) p += `<span class="${pl.petCd <= 0 ? 'teal' : 'dim'}">${gl.pet ? `<span class="k">${gl.pet}</span>` : ''}${c.pet.name}</span>`;
      hd.pips.innerHTML = p;
      for (let i = 0; i < 3; i++) { const id = c.slots[i]; const s = hd.sk[i]; s.classList.toggle('empty', !id); if ((s as any)._id !== id) { (s as any)._id = id; (s as any).lab.textContent = ''; s.style.backgroundImage = id ? `url(${skillIcon(id)})` : ''; } s.classList.toggle('ready', !!id && pl.cds[i] <= 0); }
      hd.badge.style.display = c.offer ? '' : 'none'; if (c.offer) hd.badge.innerHTML = `KNACK READY ${gl.menu ? '· ' + gl.menu : ''}`;
    }
    for (let i = 0; i < 3; i++) { const id = c.slots[i]; hd.skCd[i].style.height = id && pl.cds[i] > 0 ? clamp(pl.cds[i] / SKILL[id].cd, 0, 1) * 100 + '%' : '0'; }
    // interaction prompt
    const show = !!pl.prompt && !this.menu && pl.ps !== PS.Down;
    if (show || pl.ps === PS.Channel || pl.ps === PS.Charge) {
      const p = this.g.view.toScreen(e.x, e.y, e.h + 0.9, this.tmp); hd.prompt.style.display = ''; let px = p.x, py = p.y; if (this.pTick !== this.tick) { this.pTick = this.tick; this.pPos.length = 0; } { const ph = (hd.prompt.offsetHeight || 22) + 3, pw = hd.prompt.offsetWidth || 120; for (const q of this.pPos) if (Math.abs(q.x - px) < (pw + q.w) / 2 && Math.abs(q.y - py) < ph) { px = q.x; py = q.y - ph; } this.pPos.push({ x: px, y: py, w: pw }); } hd.prompt.style.left = px + 'px'; hd.prompt.style.top = py + 'px'; // two sailors at one thing: their prompts stack instead of covering each other
      if (pl.ps === PS.Charge) { hd.promptT.textContent = pl.charge >= 1 ? 'RELEASE!' : 'charging'; hd.hold.style.width = pl.charge * 100 + '%'; }
      else { const txt = (gl.use ? `<span class="k">${gl.use}</span>` : '') + pl.prompt; if ((hd.promptT as any)._t !== txt) { hd.promptT.innerHTML = txt; (hd.promptT as any)._t = txt; } hd.hold.style.width = pl.ps === PS.Channel ? clamp(pl.channelT / pl.channelNeed, 0, 1) * 100 + '%' : '0'; }
    } else hd.prompt.style.display = 'none';
  }
  private updTop(fpsText: string) {
    const g = this.g, w = g.world; const p = w.phase();
    this.dialN.style.transform = `rotate(${(p - 0.25) * 360 + 90}deg)`;
    let t = '';
    if (w.zone.interior) t = w.zone.name.toUpperCase();
    else if (w.flags.long_ebb && !w.flags.ending) t = 'THE LONG EBB';
    else if (w.flags.surge) t = 'SURGE' + (w.story.surge ? ` · WAVE ${Math.max(1, w.story.surge.i + 1)}/${w.story.surge.waves.length}` : '');
    else if (w.timeFrozen) t = 'EBB';
    else { const left = (x: number) => { const s = Math.max(0, (x - p) * DAY_LEN); return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; }; t = p < 0.5 ? 'EBB · turns in ' + left(0.5) : p < 0.62 ? 'TIDE RISING' : p < 0.9 ? 'FLOOD · ebbs in ' + left(0.9) : 'TIDE FALLING'; }
    if (this.tideT.textContent !== t) this.tideT.textContent = t;
    (this.tideT as HTMLElement).style.color = p > 0.45 && p < 0.62 && !w.timeFrozen ? 'var(--red)' : '';
    const b = w.get(w.bossId);
    if (b && b.alive && b.ai && b.ai.alert > 0 && b.ai.st !== AS.Hidden && b.ai.st !== AS.Idle && b.ai.st !== AS.Wander) { this.bossEl.style.display = ''; this.bossNm.textContent = (b.data?.title ?? '') || this.bossName(b); this.bossBar.style.width = clamp(b.hp / b.maxHp, 0, 1) * 100 + '%'; } else this.bossEl.style.display = 'none';
    // objective + arrow
    const o = g.settings.guide ? w.story.objective() : []; const me = g.locals[0]?.ent;
    if (o.length && me) {
      const txt = [...new Set(o.map((x) => x.text))].map((t) => `<b>◆</b> ${t}`).join('<br>'); if ((this.objEl as any)._t !== txt) { this.objEl.innerHTML = txt; (this.objEl as any)._t = txt; }
      // arrow to the nearest objective in this zone
      let best: { x: number; y: number } | null = null, bd = 1e9; for (const q of o) { if (q.zone !== w.zone.id) continue; const d = Math.hypot(q.x - me.x, q.y - me.y); if (d < bd) { bd = d; best = q; } }
      if (best && bd > 9) { const sx = projX(best.x, best.y) - projX(me.x, me.y), sy = projY(best.x, best.y, 0) - projY(me.x, me.y, 0); const an = Math.atan2(sy, sx); const R = Math.min(innerWidth, innerHeight) * 0.3; const pp = g.view.toScreen(me.x, me.y, 1, this.tmp); this.arrow.style.display = ''; this.arrow.style.left = pp.x + Math.cos(an) * R + 'px'; this.arrow.style.top = pp.y + Math.sin(an) * R * 0.7 + 'px'; this.arrow.style.transform = `translate(-50%,-50%) rotate(${an + Math.PI / 2}rad)`; this.arrow.style.opacity = String(0.55 + 0.3 * Math.sin(this.tick * 0.08)); }
      else this.arrow.style.display = 'none';
    } else { this.objEl.innerHTML = ''; (this.objEl as any)._t = ''; this.arrow.style.display = 'none'; }
    this.fps.textContent = g.settings.fps ? fpsText : '';
  }
  private bossName(b: Ent) { return ({ captain: 'THE CAPTAIN', matron: 'THE MATRON', oldglim: 'OLD GLIM', undertow: 'THE UNDERTOW', duelist: 'DUELLIST' } as any)[b.def] ?? b.def.toUpperCase(); }

  // ------------------------------------------------------------------ events
  onEvent(ev: Ev) {
    const g = this.g, w = g.world;
    switch (ev.t) {
      case 'banner': this.knackHold = Math.max(this.knackHold, 6); this.banner(ev.s!, ev.s2 ?? ''); if (ev.s === 'BEACON LIT' && g.world.flags.town_intro && !this.hintsSeen.hand && g.locals.length === 1 && (g as any).net.role === '') { this.hintsSeen.hand = 1; this.hint('Sailing alone? <span class="gold">Pause → Crew: take on a hand</span> signs on an AI crewmate who fights at your side and hauls you up if you fall. A second controller can still join at any time.'); } if (ev.s === 'THE TIDE IS TURNING' && !this.hintsSeen.tide) { this.hintsSeen.tide = 1; this.hint('The flood comes in fast. Get to a lit beacon or Lowmark — deep water will sweep you away and you drop your salvage.'); } if (ev.s === 'BEACON LIT' && !this.hintsSeen.beacon) { this.hintsSeen.beacon = 1; this.hint('Lit beacons are safe ground. You wash up at the last one you rested at — and can rest there to skip the flood.'); } break;
      case 'toast': this.toast(ev.s!); break;
      case 'cine': for (const m of [...this.menus.values()]) if (this.isSide(m.name)) this.closeSlot(m.slot, true); this.setCine(true); (g as any).view.cineFocus = ev.id ?? 0; clearTimeout(this.cineTimer); this.cineTimer = setTimeout(() => { if (!this.sceneQ.length) this.setCine(false); }, (ev.a ?? 1.7) * 1000 + 150) as any; break;
      case 'tandem': if (!this.hintsSeen.tandem) { this.hintsSeen.tandem = 1; this.hint('<span class="gold">TANDEM!</span> One opened it up, another cashed in. Bonus damage, stamina back, skills sooner.'); } break;
      case 'scene': for (const m of [...this.menus.values()]) if (this.isSide(m.name)) this.closeSlot(m.slot, true); if (this.sceneEl) { this.sceneEl.remove(); this.sceneEl = null; } this.sceneQ = (ev.o as any[]).slice(); this.sceneId = ev.s ?? ''; this.sceneT = 0; this.sceneN = -1; this.setCine(!!ev.b); { const hb = this.overlay.querySelector('.hintbox'); if (hb && this.curHint) { hb.remove(); this.hintQ.unshift(this.curHint); this.curHint = ''; this.hintT = 0; } } break;
      case 'loot': this.toast(`<span class="c${ev.a}">${ev.s}</span>`); break;
      case 'mat': this.toast(`+${ev.a} ${ev.s}`); break;
      case 'journal': this.toast(`<span class="teal">Journal:</span> ${ev.s}`); break;
      case 'learn': this.banner(ev.s!.toUpperCase(), ev.s2 ?? ''); if (!this.hintsSeen.skill && g.locals.some((l) => l.slot === ev.slot)) { this.hintsSeen.skill = 1; const gl = glyphs(g.locals[0]?.dev); this.hint(`New skill! Use it with ${k(gl.s[0])} ${k(gl.s[1])} ${k(gl.s[2])}. Swap skills in the sea-bag ${k(gl.menu)}.`); } break;
      case 'knack': this.toast(`<span class="gold">Knack:</span> ${ev.s}`); break;
      case 'levelup': if (this.curHint && this.curHint.startsWith('You are hurt') && !g.locals.some((l) => l.ent.hp < l.ent.maxHp * 0.6)) { for (const o of Array.from(this.overlay.querySelectorAll('.hintbox'))) o.remove(); this.curHint = ''; this.hintsSeen.flask = 0; this.hintT = Math.min(this.hintT, 2); } this.toast(`<span class="gold">SALT ${ev.a}</span> — ` + ((ev.a ?? 0) % 2 === 0 ? 'a knack is ready' : 'tougher, harder to drown')); break;
      case 'card': this.toast(`<span class="teal">Card:</span> ${ev.s2}`); break;
      case 'flaskup': this.toast('<span class="green">Flask refilled</span>'); break;
      case 'bark': { const e = w.get(ev.id!); if (!e) break; let b = this.barks.get(e.id); if (!b) { b = { el: h('div.bark'), t: 0, ent: e.id }; this.world2d.append(b.el); this.barks.set(e.id, b); } b.el.textContent = ev.s!; b.t = 1.6 + ev.s!.length * 0.07; break; }
      case 'hint': this.hint(ev.s!); break;
      case 'bossmsg': for (const o of Array.from(this.overlay.querySelectorAll('.bossmsg'))) o.remove(); this.overlay.append(this.autoRemove(h('div.bossmsg', null, ev.s!), 4000)); break;
      case 'boss': this.banner(ev.s!, ev.s2 ?? ''); break;
      case 'fade': this.fadeEl.style.transition = 'opacity .25s'; this.fadeEl.style.opacity = '1'; setTimeout(() => { this.fadeEl.style.transition = 'opacity .6s'; this.fadeEl.style.opacity = '0'; }, (ev.a ?? 0.4) * 1000 + 250); break;
      case 'ui': { if ((g as any).bot?.active || !g.locals.some((l) => l.slot === (ev.slot ?? 0))) break; const lj = g.locals.find((l) => l.slot === (ev.slot ?? 0)); if (ev.a === 1 && lj && (lj.dev.type as string) === 'bot') break; this.open(ev.s!, ev.slot ?? 0, ev.id); this.autoCloseAt = ev.a === 1 ? performance.now() + 14000 : 0; break; } // a newcomer's rack pick never holds the tide for long: unanswered, it closes and Tally keeps the offer open
      case 'ending': this.epilogue(ev.s!, ev.o as string[]); break;
      case 'zone': for (const [, b] of this.barks) b.el.remove(); this.barks.clear(); if (!this.cineOn && this.sceneQ.length) { this.sceneQ.length = 0; this.sceneId = ''; if (this.sceneEl) { this.sceneEl.remove(); this.sceneEl = null; } } if (w.zone.interior) this.banner(w.zone.name.toUpperCase(), ''); break;
      case 'deny': g.playSfx('ui_error'); break;
      case 'dodged': if (!this.hintsSeen.counter && g.locals.some((l) => l.slot === ev.slot && (l.dev.type as string) !== 'bot')) { this.hintsSeen.counter = 1; this.hint('<span class="gold">SLIPPED.</span> You rolled through a blow as it came: your next strike inside two seconds is a <span class="gold">COUNTER</span> — double damage, and it breaks their footing.'); } break;
      case 'tell': if (!this.hintsSeen.dodge && w.story.stage !== 'end' && this.nearLocal(ev, 7)) { const gl = glyphs(g.locals[0]?.dev); this.hintsSeen.dodge = 1; const txt = `A red flash means a blow is coming. Roll ${k(gl.dodge)} through it — or block ${k(gl.block)} at the last instant to parry.`; if ((g as any).net.role === '' && !(g as any).bot?.active && !(g as any).bot?.agentMode) { for (const o of Array.from(this.overlay.querySelectorAll('.hintbox'))) o.remove(); this.hintQ.unshift(txt); this.hintT = 0; this.hintHold = 9; (g as any).slowT = 2.6; } else this.hint(txt); } break;
      case 'clank': if (!this.hintsSeen.shell && this.nearLocal(ev, 5)) { const gl = glyphs(g.locals[0]?.dev); this.hintsSeen.shell = 1; this.hint(`Shells turn blades. Strike from behind — or hold ${k(gl.heavy)} for a heavy blow that flips them.`); } break;
      case 'hurt': { const l = g.locals.find((x) => x.slot === ev.slot); if (l && this.menus.has(l.slot) && this.isSide(this.menus.get(l.slot)!.name) && this.menus.get(l.slot)!.name !== 'knack') this.closeSlot(l.slot, true); if (l && !this.hintsSeen.flask && l.ent.hp < l.ent.maxHp * 0.5 && l.ent.pl!.flask > 0) { this.hintsSeen.flask = 1; const gl = glyphs(l.dev); this.hint(`You are hurt. Drink from your flask ${k(gl.flask || 'FLASK')} — it refills when you rest.`); } break; }
      case 'stagger': if (!this.hintsSeen.stag && this.nearLocal(ev, 6)) { this.hintsSeen.stag = 1; this.hint('Staggered! A yellow, reeling foe takes half again as much damage. Heavy blows and parries break their guard.'); } break;
      case 'down': if (g.locals.length > 1) this.hint('A friend is down! Stand over them and hold the interact button.'); break;
    }
  }
  // ---- staged dialogue: a strip at the bottom of the screen, typed out line by line; the world keeps running
  pTick = -1; pPos: { x: number; y: number; w: number }[] = [];
  joinEl: HTMLElement | null = null; joinPads = 0; joinShown = 0; knackHold = 0; sceneAge = 0; menuOpenCls = false; sceneId = ''; sceneQ: { who: string; text: string; id: number; model: string }[] = []; sceneEl: HTMLElement | null = null; sceneT = 0; sceneN = -1; sceneTxt: HTMLElement | null = null;
  get sceneActive() { return this.sceneQ.length > 0 && this.sceneT > 0.3; }
  sceneAdvance() { const ln = this.sceneQ[0]; if (!ln) return; const shown = Math.floor(this.sceneT * 55); if (shown < ln.text.length) this.sceneT = ln.text.length / 55 + 0.01; else this.sceneNext(); }
  cineOn = false; cineTimer = 0;
  setCine(on: boolean) { if (on !== this.cineOn) { this.cineOn = on; document.body.classList.toggle('cine', on); } if (!on) (this.g as any).view.cineFocus = 0; }
  private sceneNext() { this.sceneQ.shift(); this.sceneT = 0; this.sceneN = -1; if (!this.sceneQ.length) this.setCine(false); if (!this.sceneQ.length && this.sceneId) { const l0 = this.g.locals[0]; if (l0) this.g.act('sceneDone', l0.slot, this.sceneId); this.sceneId = ''; } if (!this.sceneQ.length && this.sceneEl) { const el = this.sceneEl; this.sceneEl = null; el.classList.add('out'); setTimeout(() => el.remove(), 350); } else if (this.sceneEl) { this.sceneEl.remove(); this.sceneEl = null; } }
  private sceneUpd(dt: number) {
    const ln = this.sceneQ[0]; if (!ln) return; const g = this.g;
    if (this.menu || this.titleOpen || this.epiOpen || (g as any).cardsOpen) return;
    if (!this.sceneEl) {
      const me = g.locals[0]?.ent; const you = !ln.who; const model = you ? me?.model ?? 'pl_gaff' : ln.model; const variant = you ? me?.pal ?? 0 : (g.world.get(ln.id)?.pal ?? 0);
      const port = h('div.port'); const pm = !model ? '' : model.startsWith('pl_') ? 'port_pl' : model.startsWith('npc_') ? 'port_' + model.slice(4) : 'port_' + model; const big = pm ? spriteCanvas(pm, 'idle', 0, 0, variant) : null;
      if (big && big.width > 8) { const c = document.createElement('canvas'); const sz = Math.min(big.width, big.height); c.width = sz; c.height = sz; c.getContext('2d')!.drawImage(big, Math.floor((big.width - sz) / 2), 0, sz, sz, 0, 0, sz, sz); port.append(c); }
      else if (model) { const src = spriteCanvas(model, 'idle', 1, 0, variant); if (src.width > 1) { const c = document.createElement('canvas'); const sz = Math.min(src.width, 18); c.width = sz; c.height = sz; const hy = Math.max(0, Math.floor(src.height * 0.06)); c.getContext('2d')!.drawImage(src, Math.floor((src.width - sz) / 2), hy, sz, sz, 0, 0, sz, sz); port.append(c); } }
      this.sceneTxt = h('div.tx' + (you ? '.you' : '')); if (this.cineOn) (g as any).view.cineFocus = you ? me?.id ?? 0 : ln.id || (me?.id ?? 0);
      const gl = glyphs(g.locals[0]?.dev);
      this.sceneEl = h('div.scene', null, port, h('div.col', { style: 'flex:1;gap:calc(var(--u)*1)' }, h('div.nm', null, you ? (me?.pl?.char.name ?? 'You') : ln.who), this.sceneTxt), h('div.adv', { html: gl.use ? k(gl.use) : 'tap ▸' }));
      this.sceneEl.style.pointerEvents = 'auto'; this.sceneEl.addEventListener('pointerdown', (ev2) => { ev2.preventDefault(); if (!this.cineOn) this.sceneAdvance(); }); this.overlay.append(this.sceneEl);
      g.playSfx('ui_move');
    }
    this.sceneT += dt; const n = Math.min(ln.text.length, Math.floor(this.sceneT * 55));
    if (n !== this.sceneN) { this.sceneN = n; this.sceneTxt!.textContent = ln.text.slice(0, n); this.sceneEl.classList.toggle('done', n >= ln.text.length); }
    if (this.sceneT > ln.text.length / 55 + 1.5 + ln.text.length * 0.032) this.sceneNext();
  }
  private nearLocal(ev: Ev, r: number) { if (ev.x === undefined || ev.y === undefined) return true; return this.g.locals.some((l) => Math.hypot(l.ent.x - ev.x!, l.ent.y - ev.y!) < r); }
  banner(a: string, b: string) { if (this.epiOpen && !this.introEnd) return; const el = h('div.banner', null, h('div.b1', null, a), h('div.b2', null, b)); for (const o of Array.from(this.overlay.querySelectorAll('.banner,.bossmsg'))) o.remove(); this.overlay.append(this.autoRemove(el, 3600)); }
  toast(html: string) { const el = h('div.toast', { html }); this.toasts.append(this.autoRemove(el, 3200)); while (this.toasts.children.length > 6) this.toasts.firstChild!.remove(); }
  hint(html: string) { if (this.hintQ.length < 4) this.hintQ.push(html); }

  // ------------------------------------------------------------------ menu framework
  isOpen() { return !!this.menu || this.titleOpen; }
  /** Couch co-op: one sailor's bag, shop or level-up opens as a smaller panel on their side of the screen and the tide keeps running for the rest of the crew. System menus (pause, settings, online) still hold everything. */
  isSide(name: string) { return this.g.locals.filter((x) => (x.dev.type as string) !== 'bot').length > 1 && (this.g as any).net.role === '' && !this.titleOpen && !['pause', 'settings', 'controls', 'online', 'confirmnew', 'title-sub', 'epilogue', 'fish'].includes(name); }
  open(name: string, slot = 0, arg: any = null) {
    const co = (nm: string) => nm === 'fish' || this.isSide(nm); // panels that can sit beside another sailor's
    for (const m of [...this.menus.values()]) if (m.slot === slot || (!(co(name) && co(m.name)) && !(name === 'pause' && co(m.name)))) this.closeSlot(m.slot, true); // a pause holds the tide but leaves a crewmate's panel (a newcomer's weapon rack, say) where it was
    const el = h('div.modal' + (name === 'fish' ? '.clear' : '')); this.modalHost.append(el); if (this.isSide(name)) el.classList.add('side', slot & 1 ? 'sr' : 'sl');
    for (const evn of ['pointerdown', 'pointermove']) el.addEventListener(evn, () => { if (this.menus.has(slot)) this.curSlot = slot; }, true);
    this.menu = { name, slot, tab: 0, arg, el, focus: 0, sel: null };
    this.g.playSfx('ui_ok'); this.render();
    { const fs = this.focusables(); if (fs.length && fs[0].classList.contains('dis')) { const i = fs.findIndex((e) => !e.classList.contains('dis')); if (i > 0) this.setFocus(i, false); } }
  }
  close(silent = false) { if (!this.menu) return; const m = this.menu; m.el.remove(); this.menu = null; this.knackHold = Math.max(this.knackHold, 8); (this.g as any).input?.clearEdges(); (this.g as any).swallowT = m.name === 'rack' ? 0.9 : 0.18; if (!silent) this.g.playSfx('ui_back'); if (m.name === 'fish') { const l = this.local(m.slot); if (l) this.g.act('fishStopP', l.slot); } this.g.saveNow(); }
  local(slot: number) { return this.g.locals.find((l) => l.slot === slot) ?? this.g.locals[0]; }
  private focusables(): HTMLElement[] { return this.menu ? (Array.from(this.menu.el.querySelectorAll('.f')) as HTMLElement[]).filter((e) => e.offsetParent !== null) : []; }
  private setFocus(i: number, scroll = true) { const fs = this.focusables(); if (!fs.length || !this.menu) return; i = clamp(i, 0, fs.length - 1); fs.forEach((e, j) => e.classList.toggle('focus', j === i)); this.menu.focus = i; if (scroll) fs[i].scrollIntoView({ block: 'nearest' }); const hov = (fs[i] as any).onfocusItem; if (hov) hov(); }
  /** Returns true when the UI consumed the navigation (a menu is open). */
  nav(d: Device, n: Nav): boolean {
    const g = this.g; const lcl = g.locals.find((x) => x.dev === d); const own = lcl ? this.menus.get(lcl.slot) ?? null : null; const bm = this.blockingMenu();
    const m = own ?? bm ?? (lcl && !this.titleOpen ? null : this.menu); if (m) this.curSlot = m.slot;
    if (!m) {
      const l = g.locals.find((x) => x.dev === d); if (!l || this.titleOpen) return this.titleOpen;
      if (n.menu) { this.open('main', l.slot); return true; }
      if (n.map) { this.open('main', l.slot); this.menu!.tab = 4; this.render(); return true; }
      if (n.back && d.type !== 'pad') { this.open('pause', l.slot); return true; }
      return false;
    }
    if (m.name === 'fish') { if (n.back || n.menu) this.close(); return true; }
    const fs = this.focusables();
    { const ks = m.el.querySelector('.kscroll') as HTMLElement | null; if (ks && (n.up || n.down)) { ks.scrollTop += (n.down ? 1 : -1) * ks.clientHeight * 0.4; return true; } }
    const move = (dx: number, dy: number) => {
      if (!fs.length) return; const cur = fs[clamp(m.focus, 0, fs.length - 1)].getBoundingClientRect(); const cx = cur.left + cur.width / 2, cy = cur.top + cur.height / 2; let best = -1, bs = 1e9;
      fs.forEach((e, i) => { if (i === m.focus) return; const r = e.getBoundingClientRect(); const ex = r.left + r.width / 2, ey = r.top + r.height / 2; const ox = ex - cx, oy = ey - cy; const along = ox * dx + oy * dy; if (along < 4) return; const across = Math.abs(ox * dy) + Math.abs(oy * dx); const s = along + across * 2.4; if (s < bs) { bs = s; best = i; } });
      if (best >= 0) { this.setFocus(best); g.playSfx('ui_move'); } else if (dy) { const sc = m.el.querySelector('.scroll') as HTMLElement | null; if (sc) sc.scrollTop += dy * sc.clientHeight * 0.4; }
    };
    { const cur = fs[clamp(m.focus, 0, Math.max(0, fs.length - 1))] as any; if (cur && cur.onlr && (n.left || n.right)) { cur.onlr(n.right ? 1 : -1); return true; } }
    if (n.up) move(0, -1); if (n.down) move(0, 1); if (n.left) move(-1, 0); if (n.right) move(1, 0);
    if (n.ok && fs.length) { fs[clamp(m.focus, 0, fs.length - 1)].click(); }
    if (n.alt && fs.length) { const a = (fs[clamp(m.focus, 0, fs.length - 1)] as any).onalt; if (a) a(); }
    if (n.tabL || n.tabR) { const tabs = TABS[m.name]; if (tabs) { m.tab = (m.tab + (n.tabR ? 1 : tabs.length - 1)) % tabs.length; m.focus = 0; m.sel = null; g.playSfx('ui_move'); this.render(); } }
    if (n.back || n.menu) { if (m.name === 'petpick' && this.local(m.slot)?.ent.pl!.char.pet) this.close(); else if (m.name === 'rack' && !this.local(m.slot)?.ent.pl!.char.gear.weapon.name.includes('Oar')) this.close(); else if (m.name === 'knack' || m.name === 'petpick' || m.name === 'rack' || m.name === 'epilogue') { /* must choose */ } else if (m.name === 'title-sub') { this.close(true); } else this.close(); }
    return true;
  }
  /** Re-render the open menu, preserving focus. */
  render() {
    const m = this.menu; if (!m) return; const l = this.local(m.slot); if (!l && m.name !== 'settings' && m.name !== 'online' && m.name !== 'controls' && m.name !== 'confirmnew') { this.close(true); return; }
    const sc = m.el.querySelector('.scroll'); const st = sc ? sc.scrollTop : 0;
    m.el.innerHTML = ''; const body = this.build(m.name, l); m.el.append(body);
    if (l && this.g.locals.length > 1 && m.name !== 'fish' && !this.titleOpen && !this.isSide(m.name)) m.el.append(h('div.pausedby', null, `The tide holds while ${l.ent.pl!.char.name} is busy`)); // couch co-op: say why the world stopped
    const fs = this.focusables(); fs.forEach((e, i) => { e.addEventListener('pointerenter', () => { if (this.menu && this.menu.focus !== i) this.setFocus(i, false); }); });
    this.setFocus(m.focus, false); const sc2 = m.el.querySelector('.scroll'); if (sc2) sc2.scrollTop = st;
  }
  private btn(label: string | Node, fn: () => void, o: { dis?: boolean; cls?: string; alt?: () => void } = {}) { const b = h('div.btn.f' + (o.cls ?? '') + (o.dis ? '.dis' : ''), { onclick: () => { if (o.dis) { this.g.playSfx('ui_error'); return; } fn(); } }); if (typeof label === 'string') b.innerHTML = label; else b.append(label); if (o.alt) (b as any).onalt = o.alt; return b; }
  private hintbar(l: Local | undefined, extra = '') { const touch = document.body.classList.contains('touch') && (!l || l.dev.type === 'touch'); const gl = glyphs(l?.dev); const must = this.menu && (this.menu.name === 'knack' || this.menu.name === 'rack' || (this.menu.name === 'petpick' && !l?.ent.pl!.char.pet)); return h('div.hintbar', { html: touch || !gl.ok ? '' : `${k(gl.ok)} select &nbsp; ${must ? '' : `${k(gl.back)} back`} ${extra}` }); }
  private frame(title: string, l: Local | undefined, name: string, ...kids: Child[]) {
    const tabs = TABS[name]; const m = this.menu!;
    const head = h('div.row', null, h('div.title', null, title), h('div.grow'), tabs ? h('div.tabs', null, ...tabs.map((t, i) => h('div.tab.pe' + (i === m.tab ? '.on' : ''), { onclick: () => { m.tab = i; m.focus = 0; m.sel = null; this.render(); } }, t))) : null, h('div.btn.small.pe', { onclick: () => this.close() }, '✕'));
    return h('div.panel', { style: 'min-width:min(96vw, calc(var(--u)*300))' + (name === 'main' ? ';min-height:min(88vh, calc(var(--u)*212))' : '') }, head, ...kids, this.hintbar(l, tabs ? `&nbsp; ${k(glyphs(l?.dev).tab)} tabs` : ''));
  }

  // ------------------------------------------------------------------ menu bodies
  private build(name: string, l: Local): HTMLElement {
    const g = this.g, w = g.world, m = this.menu!;
    const p = l?.ent, c = p?.pl!.char as Char;
    const done = () => this.render();
    switch (name) {
      case 'main': return this.frame(c.name, l, name, [() => this.gearTab(l), () => this.knackTab(l), () => this.skillTab(l), () => this.journalTab(), () => this.chartTab(l), () => this.settingsTab(l)][m.tab]());
      case 'pause': return h('div.panel', { style: 'width:calc(var(--u)*120)' }, h('div.title', null, 'PAUSED'), this.btn('Resume', () => this.close()), this.btn('Gear & journal', () => { this.open('main', l.slot); }), g.online.role !== 'client' ? this.btn(g.online.role === 'host' ? `Crossing <span class="gold">${g.online.code}</span> · ${g.online.peers + 1} aboard` : 'Crew up online (host this voyage)', () => { this.open('online', l.slot); }) : h('div.sub', null, `Aboard crossing ${g.online.code}`), this.btn('Settings', () => { this.open('main', l.slot); this.menu!.tab = 5; this.render(); }), (g as any).net.role !== 'client' && g.online.role !== 'host' && g.locals.filter((x) => (x.dev.type as string) !== 'bot').length === 1 ? (g.locals.some((x) => (x.dev as any).hand) ? this.btn('Crew: send the hired hand ashore', () => { this.close(true); (g as any).dismissHand(); this.toast('The hand goes back to the tavern'); }) : g.locals.length < 4 ? this.btn('Crew: take on a hand <span class="dim">(an AI crewmate)</span>', () => { this.close(true); if ((g as any).hireHand()) this.toast('<span class="gold">A hand signs on.</span> They keep to your side and haul you up if you fall.'); }) : null) : null, g.locals.filter((x) => (x.dev.type as string) !== 'bot').length > 1 && (g as any).net.role !== 'client' ? this.btn(`${l.ent.pl!.char.name}: leave the crew (drop out)`, () => { this.close(true); (g as any).removeLocal(l); this.toast(`${l.ent.pl!.char.name} goes back to the tavern`); }) : null, this.btn('Save & quit to title', () => { this.close(true); g.exitToTitle(); }), this.btn('Exit game', () => g.exitSite()), this.hintbar(l));
      case 'knack': {
        const offer = c.offer ?? [];
        return h('div.panel', null, h('div.title', null, `SALT ${c.level} — CHOOSE A KNACK`), h('div.sub', null, `${c.name}: what did the sea teach you?` + (c.pendingKnacks > 1 ? ` (${c.pendingKnacks} to choose)` : '')),
          h('div.row.wrap', { style: 'justify-content:center' }, ...offer.map((id, i) => { const kd = KNACK[id]; const el = h('div.card.f', { onclick: () => { g.act('chooseKnack', l.slot, i); g.playSfx('levelup'); if (c.offer) { m.focus = 0; this.render(); } else this.close(true); } }, h('div.tag', null, kd.tag.toUpperCase()), h('div.title', { style: 'font-size:calc(var(--u)*8)' }, kd.name), h('div', null, kd.text)); return el; })), this.hintbar(l));
      }
      case 'rack': return h('div.panel', null, h('div.title', null, "TALLY'S RACK"), h('div.sub', null, 'Salvaged, sharpened, yours. Each fights differently — you can change later.'),
        h('div.row.wrap', { style: 'justify-content:center' }, ...(['cutlass', 'gaff', 'maul', 'hatchet', 'gun'] as const).map((wc) => h('div.card.f', { style: 'width:calc(var(--u)*62)', onclick: () => { this.g.act('pickRack', l.slot, wc); this.close(true); this.banner(WEAPONS[wc].name.toUpperCase(), WEAPONS[wc].desc); } }, h('div', { style: 'height:calc(var(--u)*26);display:flex;align-items:center;justify-content:center' }, spriteEl('icon_' + wc, 'idle', 0, 0, 0, wc === 'hatchet' ? 1.7 : 0.9)), h('div.title', { style: 'font-size:calc(var(--u)*8)' }, WEAPONS[wc].name), h('div', null, WEAPONS[wc].desc)))), this.hintbar(l));
      case 'shop': return this.frame('TALLY — SALVAGE', l, name, [() => this.crateTab(l), () => this.buyTab(l), () => this.sellTab(l)][m.tab]());
      case 'smith': {
        const items = [c.gear.weapon, c.gear.coat, c.gear.hat, ...c.bag.filter((x) => x.slot !== 'charm')].filter(Boolean) as Item[];
        const sel: Item = m.sel && items.includes(m.sel) ? m.sel : items[0]; const cost = upgradeCost(sel);
        return this.frame('BRANNOCK — FORGE', l, name, h('div.row', { style: 'align-items:stretch' },
          h('div.scroll.grow', { style: 'max-height:calc(var(--u)*150)' }, h('div.grid', { style: 'grid-template-columns:repeat(5, auto)' }, ...items.map((it) => { const el = this.itemCell(it, () => { m.sel = it; done(); }, null, it === c.gear.weapon || it === c.gear.coat || it === c.gear.hat); if (it === sel) el.classList.add('sel'); return el; }))),
          h('div.detail', { id: 'det' }, ...this.itemLines(sel), h('div.sep'), h('div', null, sel.ups >= 5 ? 'Fully tempered.' : `Temper to +${sel.ups + 1}: `, sel.ups < 5 ? h('span.gold', null, `${cost.brass}◈ ` + Object.keys(cost.mats).map((k2) => `${cost.mats[k2]} ${MATS[k2]}`).join(', ')) : null), this.btn('Temper', () => { m.sel = sel; if (!g.act('upgradeId', l.slot, sel.id)) g.playSfx('ui_error'); done(); }, { dis: sel.ups >= 5 || !A.canAfford(c, cost) }), h('div.sub', null, 'Choose a piece on the left, then temper it.'), A.hasBell(l.ent) && !w.flags.chapel_bell ? this.btn('Give him the <span class="c3">Marigold\'s Bell</span> for the chapel', () => { if (m.arg !== 'bell') { m.arg = 'bell'; this.toast('You lose the charm. The town gains a bell that rallies the wall in every surge. Press again to give it.'); return; } m.arg = null; g.act('giveBell', l.slot); this.close(true); }) : null)),
          this.matsLine(c));
      }
      case 'cook': return this.frame('THE POT', l, name, h('div.sub.dim', null, 'Fish come off a line at the flood; kale, potatoes and berries from the plots west of the tavern; eel glands, pearls and oil from what the tide brings up.'), h('div.sub', null, (w.flags.odd_buried ? 'A hot meal lasts half an hour, thanks to Odd\'s ladle.' : 'A hot meal lasts fifteen minutes.') + ' One meal at a time: a new one replaces the last.' + (c.meal ? ` Eating now: ${MEALS[c.meal].name}.` : '')), ...Object.keys(MEALS).map((id) => { const ml = MEALS[id]; const ok = Object.keys(ml.need).every((k2) => (c.mats[k2] ?? 0) >= ml.need[k2]); return this.btn(`<span class="gold">${ml.name}</span> — ${ml.text} <span class="dim">(${Object.keys(ml.need).map((k2) => `${ml.need[k2]} ${MATS[k2]}`).join(', ')})</span>`, () => { this.g.act('cook', l.slot, id); done(); }, { dis: !ok }); }), this.matsLine(c));
      case 'petpick': return h('div.panel', null, h('div.title', null, 'PIP\'S STRAYS'), h('div.sub', null, c.pet ? 'Swap, and what yours has learned carries over.' : 'One of them wants to come with you.'), h('div.row.wrap', { style: 'justify-content:center' }, ...Object.keys(A.PETS).map((t) => h('div.card.f', { onclick: () => { this.g.act('pickPet', l.slot, t); this.close(true); this.banner(A.PETS[t].name.toUpperCase(), 'will follow you now.'); const gp = glyphs(l.dev).pet; this.hint(`${A.PETS[t].name} fights beside you and grows. ${gp ? `Whistle ${k(gp)}` : 'Tap PET'} and it does its trick.`); } }, h('div.title', { style: 'font-size:calc(var(--u)*8)' }, A.PETS[t].name), h('div', null, A.PETS[t].text)))), this.hintbar(l));
      case 'pet': { const pet = c.pet!; return this.frame(pet.name.toUpperCase(), l, name, h('div', null, `${A.PETS[pet.type].text}`), h('div.teal', null, `Level ${pet.lvl}` + (pet.lvl < 10 ? ` · ${pet.xp}/${30 + pet.lvl * 25} to grow` : ' · fully grown')), h('div.sub', null, 'It grows by fighting beside you, and by being fed.'), this.btn(`Feed a fish <span class="dim">(${c.mats.fish ?? 0})</span>`, () => { this.g.act('feedPet', l.slot, 'fish'); done(); }, { dis: !(c.mats.fish > 0) || pet.lvl >= 10 }), this.btn(`Feed a lantern-berry <span class="dim">(${c.mats.berry ?? 0})</span>`, () => { this.g.act('feedPet', l.slot, 'berry'); done(); }, { dis: !(c.mats.berry > 0) || pet.lvl >= 10 }), (() => { const tier = Math.min(A.STRAYS.length - 1, (c as any).spar ?? 0); const s = A.STRAYS[tier]; const done3 = ((c as any).spar ?? 0) >= A.STRAYS.length; return h('div.col', null, h('div.sep'), h('div.gold', null, 'PIP\'S SCRAP RING'), h('div.sub', null, done3 ? 'Every stray in the pen has been beaten. They will still scrap for fun.' : '"' + s.line + '"'), this.btn(`Scrap with <span class="gold">${s.name}</span>`, () => { if (this.g.act('petSpar', l.slot) === false) g.playSfx('ui_error'); this.close(true); }, { dis: w.zone.id !== 'overworld' || !!w.flags.surge })); })(), this.btn('Swap for another stray', () => { this.open('petpick', l.slot); })); }
      case 'build': { const o = w.get(m.arg); const sug = o?.data.kind ?? 'ballista', i = o?.data.i ?? 0; return this.frame('BUILD ON THE WALL', l, name, h('div.sub', null, 'Brannock will raise whatever you pay for. It stands until you leave Lowmark for good — and fights in every surge.'), ...Object.keys(A.BUILD).sort((a, b2) => (a === sug ? -1 : b2 === sug ? 1 : 0)).map((kind) => { const b = A.BUILD[kind]; return this.btn(`<span class="gold">${b.name}</span>${kind === sug ? ' <span class="teal">· suits this spot</span>' : ''} — ${b.text} <span class="dim">(${b.cost.brass}◈ ` + Object.keys(b.cost.mats).map((k2) => `${b.cost.mats[k2]} ${MATS[k2]}`).join(', ') + ')</span>', () => { if (this.g.act('build', l.slot, i, kind)) this.close(true); else g.playSfx('ui_error'); }, { dis: !A.canAfford(c, b.cost) }); }), this.matsLine(c)); }
      case 'plot': { const o = w.get(m.arg); const i = o?.data.i ?? 0; const st = A.plotState(w, i);
        return this.frame('GARDEN PLOT', l, name, st ? h('div', null, `${A.CROPS[st.crop].name}: ` + (st.stage >= 3 ? 'ripe.' : `growing (${st.stage}/3). It grows a stage each dawn — two if it rained.`)) : h('div.sub', null, 'Bare soil. Plant something; it grows a stage each dawn.'),
          ...(st ? [this.btn('Harvest', () => { this.g.act('plotAct', l.slot, i); this.close(true); }, { dis: st.stage < 3 })] : Object.keys(A.CROPS).map((cr) => this.btn(`Plant ${A.CROPS[cr].name}`, () => { this.g.act('plotAct', l.slot, i, cr); this.close(true); })))); }
      case 'ferry': { const names: Record<string, string> = { beacon0: 'Lowmark', beacon1: 'Strand Cairn', beacon2: 'Gull Rock', beacon3: 'Widow\'s Tooth', beacon4: 'Last Shelf', beacon5: 'The Candle' }; const high = w.tide > 0.55;
        return this.frame('FERRYMAN', l, name, h('div.sub', null, high ? '"Where to? I row to any fire I can see."' : '"Skiff\'s on the sand till the flood. Walk."'), ...Object.keys(names).filter((k2) => w.story.beacons[k2] && k2 !== 'beacon0').map((k2) => this.btn(names[k2], () => { this.g.act('ferryTo', l.slot, k2); this.close(true); }, { dis: !high }))); }
      case 'bounty': return this.frame('NOTICES', l, name, h('div.scroll', { style: 'max-height:calc(var(--u)*175)' }, h('div.col', null, ...this.bountyBody(l), ...this.deedsBody(l))));
      case 'stormbell': { const best = w.flags.surgeBest ?? 0; return this.frame('THE STORM BELL', l, name, h('div.sub', null, 'Ring it and the sea answers. Harder surges give better salvage.'), ...Array.from({ length: Math.min(8, best + 1) }, (_, i) => this.btn(`Surge ${i + 1}` + (i < best ? ' <span class="dim">(beaten)</span>' : ''), () => { this.close(true); g.act('stormBell', l.slot, i + 1); }))); }
      case 'ring': { const best = c.duel ?? 0; return this.frame('THE RING', l, name, h('div.sub', null, 'Lowmark settles things on the sand. First to fall loses.'), ...['Mab the Gaffer', 'Old Tar', 'Quick Sal', 'The Reeve', 'Hale\'s Champion'].map((n2, i) => this.btn(`${n2}` + (i < best ? ' <span class="dim">(beaten)</span>' : ''), () => { this.close(true); g.act('startDuelP', l.slot, i); }, { dis: i > best })), w.players.length < 2 ? this.btn('Crew bout: fight each other <span class="dim">(needs a second player — press a button on another controller, or crew up online)</span>', () => { /* nobody to fight */ }, { dis: true }) : this.btn(w.flags.duel ? 'End the bout between you' : g.locals.some((x) => (x.dev as any).hand) && w.players.length === 2 ? 'Crew bout: spar with your hired hand' : 'Crew bout: fight each other', () => { const on = !w.flags.duel; g.act('setDuel', l.slot, on ? 1 : 0); this.close(true); this.banner(on ? 'BOUT!' : 'BOUT OVER', on ? 'Blows land on friends until someone falls.' : ''); })); }
      case 'cards': { this.close(true); g.openCards(l.slot); return h('div'); }
      case 'fish': return this.fishBody(l);
      case 'online': return this.onlineBody();
      case 'settings': return this.frame('SETTINGS', l, name, this.settingsTab(l));
      case 'confirmnew': return h('div.panel', { style: 'width:calc(var(--u)*170)' }, h('div.title', null, 'A NEW VOYAGE?'), h('div', null, 'This sinks your saved voyage — your crew, their gear, everything Lowmark knows of you.'), this.btn('Keep my voyage', () => this.close()), this.btn('<span class="red">Sink it and start again</span>', () => { this.close(true); this.hideTitle(); g.newGame(); }));
      case 'controls': { const pd = (g as any).input.devices().find((d2: Device) => d2.type === 'pad'); const pg = glyphs(pd ?? ({ type: 'pad' } as any)); const rows: [string, string, string][] = [['Move', 'W A S D', 'Left stick'], ['Aim', 'Mouse', 'Right stick'], ['Strike (combo)', 'Left click / J', pg.atk], ['Heavy (hold to charge)', 'Right click / K', pg.heavy], ['Roll', 'Space / L', pg.dodge], ['Block · tap late to parry', 'Shift', pg.block], ['Skills', '1 2 3 (or R F C)', pg.s.join(' · ')], ['Flask', 'Q', 'D-pad up'], ['Whistle your pet (its trick)', 'G', 'D-pad down'], ['Interact · hold to revive', 'E', pg.use], ['Sneak', 'Ctrl + move', 'Tilt gently'], ['Sea-bag / chart', 'Tab / M', 'Start / Back'], ['Pause', 'Esc', 'Start']];
        return h('div.panel', { style: 'min-width:calc(var(--u)*260)' }, h('div.title', null, 'CONTROLS'), h('div.statgrid', { style: 'grid-template-columns:auto auto auto;font-size:calc(var(--u)*7);gap:calc(var(--u)*1.5) calc(var(--u)*8)' }, h('span.dim', null, ''), h('span.gold', null, 'KEYBOARD + MOUSE'), h('span.gold', null, 'CONTROLLER'), ...rows.flatMap(([a, b, c2]) => [h('span.dim', null, a), h('span', null, b), h('span', null, c2)])), h('div.sub', null, 'Touch: left thumb moves, buttons on the right. Any controller can join by pressing a button — up to four on one screen.'), this.btn('Back', () => { if (this.titleOpen) this.open('settings', 0); else { this.open('main', l?.slot ?? 0); this.menu!.tab = 5; this.render(); } })); }
    }
    return h('div.panel', null, 'Unknown menu ' + name, this.btn('Close', () => this.close()));
  }
  private matsLine(c: Char) { return h('div.sub', { style: 'font-size:calc(var(--u)*6.5)' }, `${c.brass}◈  ` + Object.keys(MATS).filter((k2) => c.mats[k2] > 0).map((k2) => `${MATS[k2]} ${c.mats[k2]}`).join(' · ')); }
  private itemCell(it: Item | null, onclick: () => void, onfocus: (() => void) | null, equipped = false, alt?: () => void) {
    const el = h('div.cell.f' + (it ? '.r' + it.rar : ''), { onclick });
    if (it) { const ic = spriteEl('icon_' + it.base, 'idle', 0, 0, 0, it.wc === 'hatchet' ? 1.1 : it.wc ? 0.62 : 0.5); if (it.slot === 'charm') { const hue = it.uniq ? 40 + ([...it.uniq].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 8) * 40 : it.aff?.[0] ? ({ dmg: 140, aspd: 185, crit: 60, critm: 95, hp: 260, stam: 320 } as Record<string, number>)[it.aff[0].k] : 0; if (hue) ic.style.filter = `hue-rotate(${hue}deg) saturate(1.5)`; }
      else if ((it.slot === 'coat' || it.slot === 'hat') && it.rar >= 2 && (it.uniq || it.aff?.[0])) { const key = it.uniq ?? it.aff![0].k; const hue = ([...key].reduce((a, ch) => a + ch.charCodeAt(0) * 7, 0) % 7) * 45 + 30; ic.style.filter = `hue-rotate(${hue}deg)`; } if (ic.width > 1) el.append(ic); else el.append(h('span.c' + it.rar, null, ICON[it.base] ?? '?')); if (it.isNew) el.append(h('span.new', null, '!')); if (it.ups) el.append(h('span.up', null, '+' + it.ups)); el.append(h('span.tierb', null, equipped ? 'E' : String(it.tier))); }
    if (onfocus) (el as any).onfocusItem = onfocus; if (alt) (el as any).onalt = alt; return el;
  }
  private itemLines(it: Item | null, cmp?: Item | null): Child[] {
    if (!it) return [h('div.sub', null, 'Nothing here.')];
    const out: Child[] = [h('div.c' + it.rar, { style: 'font-family:Silk;font-size:calc(var(--u)*7)' }, it.name + (it.ups ? ' +' + it.ups : '')), h('div.sub', null, `${RARITY[it.rar]} ${it.wc ? WEAPONS[it.wc].name : it.slot} · tier ${it.tier}`)];
    if (it.wc) { out.push(h('div', null, `Damage ${Math.round(weaponDmg(it))}`)); out.push(h('div.sub', null, WEAPONS[it.wc].desc)); }
    for (const a of it.aff) out.push(h('div.teal', null, affText(a)));
    if (it.uniq) { out.push(h('div.c3', null, UNIQUE[it.uniq].text)); out.push(h('div.sub', { style: 'font-style:italic' }, '"' + UNIQUE[it.uniq].lore + '"')); }
    if (cmp && cmp !== it) { const d = Math.round(itemPower(it) - itemPower(cmp)); out.push(h('div.' + (d >= 0 ? 'green' : 'red'), null, (d >= 0 ? '▲ ' : '▼ ') + Math.abs(d) + ' vs equipped')); }
    out.push(h('div.sub', null, `Worth ${sellValue(it)}◈`));
    return out;
  }
  private updDetail(it: Item | null, cmp: Item | null, extra: Child[] = []) { const d = this.menu?.el.querySelector('#det'); if (!d) return; d.innerHTML = ''; d.append(...(this.itemLines(it, cmp).filter(Boolean) as Node[]), ...(extra.filter(Boolean) as Node[])); }
  private updDetailUp(it: Item) { void it; }
  private gearTab(l: Local) {
    const p = l.ent, c = p.pl!.char, w = this.g.world, st = p.pl!.stats; const m = this.menu!; const gl = glyphs(l.dev);
    const eq: [string, Item | null][] = [['weapon', c.gear.weapon], ['coat', c.gear.coat], ['hat', c.gear.hat], ['charm1', c.gear.charm1], ['charm2', c.gear.charm2]];
    const cmpFor = (it: Item) => (it.slot === 'charm' ? c.gear.charm1 : (c.gear as any)[it.slot]) as Item | null;
    const bag = c.bag.slice().sort((a, b) => (a.slot === b.slot ? b.rar - a.rar || b.tier - a.tier : a.slot.localeCompare(b.slot)));
    const cells: HTMLElement[] = [];
    for (let i = 0; i < 30; i++) { const it = bag[i] ?? null; cells.push(this.itemCell(it, () => { if (it) { this.g.act('equip', l.slot, it.id); this.render(); } }, () => this.updDetail(it, it ? cmpFor(it) : null, it ? [h('div.sub', null, `${gl.ok ? gl.ok + ': ' : 'Tap: '}equip${gl.alt ? ' · ' + gl.alt + ': discard' : ''}`)] : []), false, () => { if (!it) return; if (it.rar >= 2 && m.arg !== it.id) { m.arg = it.id; this.toast(`Press again to throw <span class="c${it.rar}">${it.name}</span> overboard`); this.g.playSfx('ui_error'); return; } m.arg = null; this.g.act('discard', l.slot, it.id); this.render(); })); }
    const stats = h('div.statgrid', null, ...[['Health', st.maxHp], ['Damage', Math.round(st.dmg * st.dmgMul)], ['Attack speed', Math.round(st.aspd * 100) + '%'], ['Crit', Math.round(st.crit * 100) + '%'], ['Speed', Math.round(st.speed * 100) + '%'], ['Armour', Math.round(st.armor * 100) + '%'], ['Stamina', st.stamMax], ['Skill haste', Math.round(st.cdr * 100) + '%']].flatMap(([a, b]) => [h('span.dim', null, String(a)), h('span', null, String(b))]));
    void m;
    return h('div.row', { style: 'align-items:stretch;min-height:0' },
      h('div.col', null, h('div.sub', null, 'WORN'), ...eq.map(([key, it]) => h('div.row', null, this.itemCell(it, () => { if (it && key !== 'weapon') { this.g.act('unequip', l.slot, key as any); this.render(); } }, () => this.updDetail(it, null), true), h('span.sub', { style: 'font-size:calc(var(--u)*6)' }, key.replace(/\d/, '').toUpperCase())))),
      h('div.col.grow', { style: 'min-height:0' }, h('div.sub', null, `SEA-BAG ${c.bag.length}/30`), h('div.scroll', null, h('div.grid', { style: 'grid-template-columns:repeat(6, auto);justify-content:start' }, ...cells)), this.matsLine(c)),
      h('div.col', null, h('div.detail', { id: 'det' }), stats));
  }
  private knackTab(l: Local) {
    const c = l.ent.pl!.char;
    return h('div.col', null, c.offer ? this.btn(`<span class="gold">A knack is waiting — choose now</span>`, () => this.open('knack', l.slot)) : null,
      h('div.sub', null, `Salt ${c.level} · ${c.xp}/${xpFor(c.level)} to the next. Every second level, the sea teaches you one knack.`),
      h('div.scroll', { style: 'max-height:calc(var(--u)*150)' }, c.knacks.length ? h('div.col', null, ...c.knacks.map((id) => h('div', null, h('span.gold', null, KNACK[id].name + ' '), h('span.dim', null, '· ' + KNACK[id].tag + ' · '), KNACK[id].text))) : h('div.sub', null, 'None yet.')));
  }
  private skillTab(l: Local) {
    const p = l.ent, c = p.pl!.char, m = this.menu!, w = this.g.world; const gl = glyphs(l.dev);
    const slotBtns = h('div.row', null, ...[0, 1, 2].map((i) => { const id = c.slots[i]; return this.btn(`<span class="gold">${gl.s[i]}</span> ${id ? `<img class="ski" src="${skillIcon(id)}">` + SKILL[id].name : '—'}`, () => { if (m.sel) { this.g.act('setSkillSlot', l.slot, i, m.sel); m.sel = null; this.render(); } else if (id) { this.g.act('setSkillSlot', l.slot, i, null); this.render(); } }, { cls: m.sel ? '.r2' : '' }); }));
    return h('div.col', null, h('div.sub', null, m.sel ? `Choose a slot for ${SKILL[m.sel].name}.` : 'Pick a skill, then a slot. Skills are tools and tricks, learned from people and places.'), slotBtns,
      h('div.scroll', { style: 'max-height:calc(var(--u)*120)' }, h('div.col', null, ...SKILLS.map((s) => { const has = c.skills.includes(s.id); return this.btn(has ? `<img class="ski" src="${skillIcon(s.id)}"><span class="${c.slots.includes(s.id) ? 'teal' : 'gold'}">${s.name}</span> <span class="dim">${s.cd}s</span> — ${s.text}` : `<span class="dim">??? — ${s.from}</span>`, () => { m.sel = s.id; m.focus = 0; this.render(); }, { dis: !has }); }))));
  }
  private journalTab() {
    const j = this.g.world.story.journal; const c = this.g.locals[0].ent.pl!.char;
    const B: [string, string, string, string][] = [['scuttler', 'scuttler', 'Scuttler', 'Armoured in front. Flank it, or hook it onto its back.'], ['gull', 'gull', 'Wreck-gull', 'Swoops, and thieves loose pickings. Strike as it dives.'], ['spitter', 'spitter', 'Spitter', 'Shuts tight when you come near. Reach, bolts or fire.'], ['urchin', 'urchin', 'Roller', 'Charges in a straight line. Let it hit a wall.'], ['eel', 'eel', 'Lash-eel', 'Waits under any water. Its lunge leaves it stranded.'], ['jelly', 'jelly', 'Drifter', 'Bursts into poison. Bat it into its friends.'], ['wearer', 'w_deck', 'Wearer', 'The Bloom in a drowned sailor. Blocks light blows. Chases any light.'], ['harpooner', 'w_harp', 'Drowned Harpooner', 'Keeps its distance. A red line means roll.'], ['brute', 'w_brute', 'Anchor-bearer', 'Slow, crushing. Punish the long recovery.'], ['lampbearer', 'w_lamp', 'Lamp-bearer', 'Emboldens the rest. Look away from its flash. Kill it first.'], ['angler', 'angler', 'False Light', 'That glint in the sand is not salvage.'], ['hullback', 'hullback', 'Hullback', 'Hunkers under its hull. Strike after its slam, or from behind.'], ['captain', 'captain', 'The Captain', 'She steered for the light.'], ['matron', 'matron', 'The Matron', 'When the water hums, stand on dry rock.'], ['undertow', 'ut_maw', 'The Undertow', 'Thirty years fed. It strikes at the lamp.']];
    const seen = B.filter((b) => c.cards.includes(b[0]));
    return h('div.scroll.kscroll', { style: 'max-height:calc(var(--u)*170);max-width:calc(var(--u)*330)' }, h('div.col', null, ...j.map((e) => h('div', null, h('div.' + (e.done ? 'dim' : 'gold'), { style: 'font-family:Silk;font-size:calc(var(--u)*6.5)' }, (e.done ? '✓ ' : '◆ ') + e.title), ...e.lines.map((ln) => h('div', { style: 'padding-left:calc(var(--u)*5)' }, ln)))), h('div.sep'),
      h('div.gold', { style: 'font-family:Silk;font-size:calc(var(--u)*6.5)' }, `WHAT COMES UP WITH THE TIDE · ${seen.length}/${B.length}`),
      ...seen.map((b) => { const src = spriteCanvas(b[1], 'idle', 1, 0); const ic = spriteEl(b[1], 'idle', 1, 0, 0, Math.min(0.7, 16 / Math.max(src.height, src.width * 0.7, 8))); return h('div.row', { style: 'align-items:center' }, h('div', { style: 'width:calc(var(--u)*30);display:flex;justify-content:center' }, ic), h('div.grow', null, h('span.teal', null, b[2] + ' '), h('span.dim', null, '— ' + b[3]))); }),
      seen.length < B.length ? h('div.sub', null, 'The first of each kind you bring down is sketched here.') : null,
      h('div.sep'), h('div.gold', { style: 'font-family:Silk;font-size:calc(var(--u)*6.5)' }, `THE CATCH · ${Object.keys((c as any).catches ?? {}).length}/${A.FISH.length}`),
      ...A.FISH.map((s) => { const lb = ((c as any).catches ?? {})[s.id]; return h('div.row', null, h('span.' + (lb ? 'teal' : 'dim'), { style: 'width:calc(var(--u)*120)' }, lb ? s.name : '· · ·'), h('span.dim', { style: 'width:calc(var(--u)*90)' }, lb ? `best ${lb} lb` : ''), h('span.dim', null, s.when)); }),
      h('div.sub', null, 'Gilded ones are old and cursed: embers mean it bursts when it dies, sparks call lightning, red ones rush, green ones feed on you.'), h('div.sep'),
      h('div.sub', null, `Foes felled ${c.kills} · Fish landed ${c.fish} · Day ${this.g.world.day} · ${Math.floor(this.g.playtime / 60)} min played`)));
  }
  private chartTab(l: Local) {
    const g = this.g, w = g.world; const z = w.zone; const S = 2; const cv = document.createElement('canvas'); const N = z.w; cv.width = N * S * 2; cv.height = N * S; const ctx = cv.getContext('2d')!;
    // parchment sea-chart
    ctx.fillStyle = '#c9b587'; ctx.fillRect(0, 0, cv.width, cv.height);
    for (let i = 0; i < 2600; i++) { const x = (i * 7919) % cv.width, y = (i * 104729) % cv.height; ctx.fillStyle = i % 3 ? 'rgba(90,64,30,0.06)' : 'rgba(255,240,200,0.08)'; ctx.fillRect(x, y, 2 + (i % 3), 1); }
    // iso-oriented chart: x' = (x - y), y' = (x + y)/2
    const px = (x: number, y: number) => [(x - y) * S + N * S, (x + y) * S * 0.5] as [number, number];
    const col: Record<number, string> = { 1: '#e6d6a8', 3: '#cdb988', 4: '#aca08a', 5: '#d4c8a4', 6: '#b3bf86', 7: '#a3b276', 8: '#8a6a44', 9: '#9c9484', 10: '#c4ad7e', 11: '#d0b0a0', 12: '#7f8a94', 13: '#7a6850', 14: '#8a8478', 15: '#8a6c4c' };
    const ow = z.id === 'overworld'; let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
    for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
      if (ow && !g.explored[(y >> 2) * 64 + (x >> 2)]) continue;
      const t = z.type[y * N + x]; if (!t) continue; const e = z.elev[y * N + x]; const [X, Y] = px(x, y);
      if (X < bx0) bx0 = X; if (X > bx1) bx1 = X; if (Y < by0) by0 = Y; if (Y > by1) by1 = Y;
      const wet = !z.interior && e < w.tide; const edge = wet && Math.abs(w.tide - e) < 0.06;
      ctx.fillStyle = edge ? '#f4ead0' : wet ? (w.tide - e > 0.5 ? '#6f9fb4' : '#9cc4c8') : col[t] ?? '#b8a678'; ctx.fillRect(X - S, Y, S * 2, S);
    }
    const mark = (x: number, y: number, c2: string, r = 4, label = '') => { const [X, Y] = px(x, y); ctx.fillStyle = '#3a2814'; ctx.fillRect(X - r - 1, Y - r - 1, r * 2 + 2, r * 2 + 2); ctx.fillStyle = c2; ctx.fillRect(X - r, Y - r, r * 2, r * 2); if (label) { ctx.font = '16px Silk, monospace'; ctx.fillStyle = 'rgba(240,228,190,0.85)'; ctx.fillText(label.toUpperCase(), X + r + 11, Y + 7); ctx.fillText(label.toUpperCase(), X + r + 9, Y + 5); ctx.fillStyle = '#3a2814'; ctx.fillText(label.toUpperCase(), X + r + 10, Y + 6); } };
    if (ow) {
      const seen = (x: number, y: number) => g.explored[(Math.floor(y) >> 2) * 64 + (Math.floor(x) >> 2)];
      mark(POI.town[0], POI.town[1], '#c8402c', 5, 'LOWMARK');
      const names: Record<string, string> = { beacon1: 'Strand Cairn', beacon2: 'Gull Rock', beacon3: 'Widow\'s Tooth', beacon4: 'Last Shelf', beacon5: 'The Candle' };
      for (const k2 of Object.keys(names)) { const mk = z.markers[k2]; if (mk && seen(mk.x, mk.y)) mark(mk.x, mk.y, w.story.beacons[k2] ? '#ff8a20' : '#8a8478', 4, names[k2]); }
      if (seen(POI.stern[0], POI.stern[1])) mark(POI.stern[0], POI.stern[1], '#c9c2b0', 2, 'Stern'); if (seen(POI.wreck[0], POI.wreck[1])) mark(POI.wreck[0], POI.wreck[1], '#c9c2b0', 2, 'Marigold');
      if (seen(POI.sinkhole[0], POI.sinkhole[1])) mark(POI.sinkhole[0], POI.sinkhole[1], '#6fd3c7', 2, 'Sinkhole');
    }
    if (g.settings.guide) for (const o of w.story.objective()) if (o.zone === z.id) mark(o.x, o.y, '#6fd3c7', 3, '◆');
    // the sheet is cut to what you have walked, so the known coast fills the page
    for (const q of w.players) { const [X, Y] = px(q.x, q.y); if (X < bx0) bx0 = X; if (X > bx1) bx1 = X; if (Y < by0) by0 = Y; if (Y > by1) by1 = Y; }
    let bw = Math.max(bx1 - bx0 + 90, 360), bh = Math.max(by1 - by0 + 60, 180); if (bw < bh * 2) bw = bh * 2; else bh = bw / 2;
    bw = Math.min(bw, cv.width); bh = Math.min(bh, cv.height);
    const ox = Math.round(clamp((bx0 + bx1) / 2 - bw / 2, 0, cv.width - bw)), oy = Math.round(clamp((by0 + by1) / 2 - bh / 2, 0, cv.height - bh));
    const out = document.createElement('canvas'); out.width = Math.round(bw); out.height = Math.round(bh); const c2 = out.getContext('2d')!; c2.imageSmoothingEnabled = false; c2.drawImage(cv, ox, oy, out.width, out.height, 0, 0, out.width, out.height);
    c2.strokeStyle = 'rgba(70,48,22,0.55)'; c2.lineWidth = 3; c2.strokeRect(5, 5, out.width - 10, out.height - 10);
    // compass (screen-up is north-west on this coast)
    c2.fillStyle = '#4a3418'; c2.font = '14px Silk, monospace'; c2.fillText('N', out.width - 62, 30); c2.beginPath(); c2.moveTo(out.width - 30, 60); c2.lineTo(out.width - 54, 36); c2.lineTo(out.width - 44, 34); c2.lineTo(out.width - 52, 44); c2.fill();
    out.style.cssText = 'width:100%;image-rendering:pixelated;display:block';
    const wrap = h('div.chartwrap', { style: 'position:relative;width:min(100%, calc((100vh - var(--u) * 100) * 2));border:calc(var(--u)) solid var(--line2)' }, out);
    for (const q of w.players) { const [X, Y] = px(q.x, q.y); const me = q === l.ent; wrap.append(h('div.chartme' + (me ? '.me' : ''), { style: `left:${((X - ox) / out.width * 100).toFixed(2)}%;top:${((Y - oy) / out.height * 100).toFixed(2)}%;background:${['#f2c14e', '#e0574f', '#6fd3c7', '#ffffff'][q.pl!.char.look]}` }, me ? null : h('span', null, q.pl!.char.name.toUpperCase()))); }
    return h('div.col', null, wrap, h('div.sub', null, z.name + (ow ? ' — the chart fills in as you walk. Blue is water as it lies this minute; the tide will move it. The pulsing mark is you; orange squares are lit beacons; ◆ is where the story points.' : '')));
  }
  private settingsTab(l: Local | undefined) {
    const g = this.g, s = g.settings; const rng = (key: string, label: string, step = 0.1) => { const set = (v: number) => { s[key] = Math.max(0, Math.min(1, Math.round(v * 100) / 100)); g.applySettings(); this.render(); }; const row = h('div.range.f', { onclick: (ev2: MouseEvent) => { const r = (ev2.currentTarget as HTMLElement).getBoundingClientRect(); if (ev2.clientX > 0 && ev2.clientX < r.left + r.width * 0.5) set(s[key] - step); else set(s[key] >= 1 && !(ev2.clientX > 0) ? 0 : s[key] + step); } },  h('span', { style: 'width:calc(var(--u)*70)' }, label), h('div.trk', null, h('i', { style: `width:${s[key] * 100}%` })), h('span', null, Math.round(s[key] * 100) + '%')); (row as any).onlr = (d: number) => set(s[key] + d * step); return row; };
    const tog = (key: string, label: string) => this.btn(`${label}: <span class="gold">${s[key] ? 'ON' : 'OFF'}</span>`, () => { s[key] = s[key] ? 0 : 1; g.applySettings(); this.render(); });
    const inGame = !this.titleOpen;
    return h('div.scroll', { style: 'max-height:calc(var(--u)*170)' }, h('div.col', null, rng('master', 'Master volume'), rng('music', 'Music'), rng('sfx', 'Sound effects'), rng('shake', 'Screen shake', 0.25), rng('flash', 'Screen flashes', 0.25),
      this.btn(`Difficulty: <span class="gold">${['Gentle — for a relaxed evening', 'Standard', 'Harsh — for old salts'][s.diff ?? 1]}</span>`, () => { s.diff = ((s.diff ?? 1) + 1) % 3; g.applySettings(); this.render(); }),
      tog('guide', 'Guidance (objective + arrow)'), tog('rumble', 'Controller rumble'), tog('swap', 'Twin-stick triggers (RT attack, RB heavy)'), tog('fps', 'Show frame rate'),
      this.btn(`Zoom: <span class="gold">${['far', 'normal', 'near'][s.zoom + 1]}</span>`, () => { s.zoom = s.zoom >= 1 ? -1 : s.zoom + 1; g.applySettings(); this.render(); }), this.btn('Toggle fullscreen', () => g.toggleFullscreen()),
      this.btn('Controls', () => { this.open('controls', l?.slot ?? 0); }), inGame && l && g.locals.filter((x) => (x.dev.type as string) !== 'bot').length > 1 && (g as any).net.role !== 'client' ? this.btn(`${l.ent.pl!.char.name}: leave the crew (drop out)`, () => { this.close(true); (g as any).removeLocal(l); this.toast(`${l.ent.pl!.char.name} goes back to the tavern`); }) : null, inGame ? this.btn('Save & quit to title', () => { this.close(true); g.exitToTitle(); }) : null, this.btn('Exit game', () => g.exitSite())));
  }
  controlsText(l: Local | undefined) { const gl = glyphs(l?.dev); return `${k(gl.atk)} strike · ${k(gl.heavy)} hold: heavy · ${k(gl.dodge)} roll · ${k(gl.block)} block/parry · ${k(gl.s.join(' '))} skills · ${k(gl.flask)} flask · ${k(gl.use)} interact · ${k(gl.menu)} sea-bag`; }
  private crateTab(l: Local) {
    const p = l.ent, c = p.pl!.char, w = this.g.world, m = this.menu!;
    const res = m.arg && m.arg.items ? m.arg as ReturnType<typeof A.openCrates> : null;
    return h('div.col', null, h('div.sub', null, '"Bring me what the sea left. I crack it, you keep it. That\'s the arrangement."'), h('div', null, `You are carrying ${c.haul.length} crate${c.haul.length === 1 ? '' : 's'}.`),
      this.btn(`Crack them open`, () => { m.arg = this.g.act('openCrates', l.slot) ?? { items: [], brass: 0, mats: [] }; this.render(); }, { dis: !c.haul.length }),
      res ? h('div.col', null, h('div.gold', null, `+${res.brass}◈` + res.mats.map(([a, n]) => ` · +${n} ${MATS[a]}`).join('')), h('div.grid', { style: 'grid-template-columns:repeat(6, auto);justify-content:start' }, ...res.items.map((it) => this.itemCell(it, () => { this.g.act('equip', l.slot, it.id); this.render(); }, () => this.updDetail(it, (it.slot === 'charm' ? c.gear.charm1 : (c.gear as any)[it.slot])))))) : null, h('div.detail', { id: 'det', style: 'min-height:calc(var(--u)*50);width:auto' }));
  }
  private buyTab(l: Local) {
    const p = l.ent, c = p.pl!.char, w = this.g.world; const stock = A.shopStock(w);
    return h('div.row', { style: 'align-items:stretch' }, h('div.col.grow', null, h('div.sub', null, `New stock each tide. You have ${c.brass}◈.`), ...stock.map((s) => { const b = this.btn(`<span class="c${s.item.rar}">${s.item.name}</span><span class="dim" style="font-size:.8em">${s.item.slot === 'weapon' ? 'weapon' : s.item.slot} · tier ${s.item.tier}</span><span class="gold" style="margin-left:auto">${s.price}◈</span>`, () => { if (!this.g.act('buy', l.slot, s.item.id)) this.g.playSfx('ui_error'); this.render(); }, { dis: c.brass < s.price }); b.style.display = 'flex'; b.style.alignItems = 'center'; b.style.gap = 'calc(var(--u)*3)'; b.style.textAlign = 'left'; { const ic = spriteEl('icon_' + s.item.base, 'idle', 0, 0, 0, s.item.wc === 'hatchet' ? 0.9 : s.item.wc ? 0.5 : 0.42); if (ic.width > 1) { const box = h('span', { style: 'width:calc(var(--u)*14);height:calc(var(--u)*11);display:flex;align-items:center;justify-content:center;flex:none;overflow:hidden' }, ic); b.prepend(box); } } (b as any).onfocusItem = () => this.updDetail(s.item, (s.item.slot === 'charm' ? c.gear.charm1 : (c.gear as any)[s.item.slot])); return b; }), stock.length ? null : h('div.sub', null, 'Sold out till the next tide.')), h('div.detail', { id: 'det' }));
  }
  private sellTab(l: Local) {
    const p = l.ent, c = p.pl!.char, w = this.g.world;
    return h('div.row', { style: 'align-items:stretch' }, h('div.col.grow', null, this.btn('Sell all common gear', () => { this.g.act('sellJunk', l.slot); this.render(); }, { dis: !c.bag.some((x) => x.rar === 0) }), h('div.scroll', { style: 'max-height:calc(var(--u)*120)' }, h('div.grid', { style: 'grid-template-columns:repeat(6, auto);justify-content:start' }, ...c.bag.map((it) => this.itemCell(it, () => { this.g.act('sell', l.slot, it.id); this.render(); }, () => this.updDetail(it, null))))), this.matsLine(c)), h('div.detail', { id: 'det' }));
  }
  private deedsBody(l: Local): Child[] {
    const w = this.g.world; if (!w.flags.town_intro) return [];
    const ds = A.deedState(w); const n = ds.filter((d) => d.done).length;
    return [h('div.sep'), h('div.gold', { style: 'font-family:Silk;font-size:calc(var(--u)*6.5)' }, `DEEDS · ${n}/${ds.length}`), h('div.sub', null, 'What Lowmark will remember you for. Each pays once.'),
      ...ds.map((d) => d.done && !d.paid ? this.btn(`<span class="gold">✓ ${d.text}</span> — collect ${d.brass}◈${d.relic ? ' and a relic' : ''}`, () => { this.g.act('claimDeed', l.slot, d.id); this.render(); }) : h('div.' + (d.paid ? 'dim' : ''), null, `${d.paid ? '✓' : '◇'} ${d.text} `, h('span.dim', null, d.paid ? 'paid' : `${d.brass}◈${d.relic ? ' + relic' : ''}`)))];
  }
  private bountyBody(l: Local): Child[] {
    const w = this.g.world; void l;
    if (!w.story.complete) return [h('div', null, '"SALVAGE RIGHTS belong to the Harbour. All finds to Tally. — H."'), h('div', null, '"LOST: one diver, last seen south-east, by the kelp. If found, tell Pip gently."'), h('div', null, '"The Candle is CLOSED to all but the keeper. — H."'), h('div.sub', null, 'Bounties will be posted here when Lowmark trusts you.')];
    const f = w.flags; return [h('div.sub', null, 'The tide is yours now. What Lowmark needs done:'),
      h('div', null, (() => { const bo = w.story.bounty(); return bo ? `◆ BOUNTY: ${bo.name}, seen in ${bo.where}. ` : '◆ Today\'s bounty is taken. A new one is posted each tide. '; })(), h('span.dim', null, `Taken so far: ${f.bounties ?? 0}.`)), h('div', null, `◆ The Deeps — best fathom reached: ${f.deepsBest ?? 0}. `, h('span.dim', null, 'Climb down the chain at Last Shelf, far east.')), h('div', null, `◆ Storm surges beaten: ${f.surgeBest ?? 0}. `, h('span.dim', null, 'Ring the bell by the gate.')), h('div', null, `◆ The Ring — bouts won: ${this.g.locals[0].ent.pl!.char.duel ?? 0} of 5.`),
      h('div', null, `◆ Tide rank ${f.rank ?? 0}. `, h('span.dim', null, 'A higher rank brings fiercer creatures and finer salvage.')), this.btn(`Raise the tide rank to ${(f.rank ?? 0) + 1}`, () => { if (this.menu!.arg !== 'rank') { this.menu!.arg = 'rank'; this.toast('Fiercer creatures everywhere, finer salvage. Press again to raise the tide.'); return; } this.menu!.arg = null; this.g.act('setRank', l.slot, (f.rank ?? 0) + 1); this.render(); this.banner('TIDE RANK ' + (f.rank ?? 0), 'The sea remembers you.'); }, { dis: (f.rank ?? 0) >= 6 }), (f.rank ?? 0) > 0 ? this.btn('Lower the tide rank', () => { this.g.act('setRank', l.slot, f.rank - 1); this.render(); }) : null];
  }
  fishState = '';
  private fishBody(l: Local) {
    const f = l.ent.pl!.fish; const gl = glyphs(l.dev); const st = f?.st ?? 'wait'; const touch = l.dev.type === 'touch';
    const msg = st === 'wait' ? 'The float sits still…' : st === 'bite' ? 'A BITE!' : st === 'reel' ? (f.run ? 'IT RUNS — ease off!' : 'Reel it in!') : st === 'got' ? f.got : f?.got || 'It got away.';
    const hold = (on: number) => (ev2: Event) => { ev2.preventDefault(); this.g.act('fishHold', l.slot, on); if (on) this.g.act('fishPress', l.slot); };
    const bars = st === 'reel' ? h('div.col', { style: 'gap:calc(var(--u)*1.5);margin-top:calc(var(--u)*2)' },
      h('div.row', { style: 'align-items:center' }, h('span.dim', { style: 'width:calc(var(--u)*26);text-align:right' }, 'catch'), h('div.bar', { style: 'flex:1;height:calc(var(--u)*5)' }, h('i', { id: 'fprog', style: 'background:var(--teal);transition:none' }))),
      h('div.row', { style: 'align-items:center' }, h('span.dim', { style: 'width:calc(var(--u)*26);text-align:right' }, 'line'), h('div.bar', { style: 'flex:1;height:calc(var(--u)*5)' }, h('i', { id: 'ftens', style: 'transition:none' })))) : null;
    const sub = st === 'bite' ? `Strike! ${k(gl.use || 'TAP')}` : st === 'reel' ? `${touch ? 'Hold here' : 'Hold ' + k(gl.use)} to reel. Let go when it runs, or the line parts.` : `Wait for the bite, then ${gl.use ? k(gl.use) : 'tap'}. ${gl.back ? k(gl.back) + ' to stop.' : ''}`;
    return h('div.panel.pe', { style: 'position:absolute;left:50%;bottom:calc(var(--u)*40);transform:translateX(-50%);text-align:center;min-width:calc(var(--u)*130);touch-action:none', onpointerdown: hold(1), onpointerup: hold(0), onpointerleave: hold(0), onpointercancel: hold(0) }, h('div.title', { style: st === 'bite' || (st === 'reel' && f.run) ? 'color:var(--red)' : '' }, msg), h('div.sub', { html: sub }), bars, h('div.btn.small.pe', { style: 'margin:calc(var(--u)*2) auto 0', onpointerdown: (e: Event) => e.stopPropagation(), onclick: (e: Event) => { e.stopPropagation(); this.close(); } }, 'Reel in and leave'));
  }
  private onlineBody() {
    const g = this.g, o = g.online; const inp = h('input.txt.f', { maxlength: '5', placeholder: 'CODE', onclick: () => inp.focus() }) as HTMLInputElement;
    inp.value = this.joinCode; inp.addEventListener('input', () => { this.joinCode = inp.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5); });
    const keys = h('div.grid', { style: 'grid-template-columns:repeat(9, auto);gap:calc(var(--u)*1)' }, ...'ABCDEFGHJKLMNPQRSTUVWXYZ'.split('').map((ch) => { const b = this.btn(ch, () => { this.joinCode = (this.joinCode + ch).slice(0, 5); this.onlineMsg = ''; this.render(); }, { cls: '.small' }); b.style.fontFamily = 'Silk'; b.style.textAlign = 'center'; return b; }), this.btn('⌫', () => { this.joinCode = this.joinCode.slice(0, -1); this.render(); }, { cls: '.small' }));
    const join = () => { const v = inp.value.trim().toUpperCase(); if (v.length >= 4) { g.joinOnline(v); this.render(); } else { g.playSfx('ui_error'); this.onlineMsg = 'Type the five-letter code your host can see.'; this.render(); setTimeout(() => { const el = this.menu?.el.querySelector('input.txt') as HTMLInputElement | null; if (el && !document.body.classList.contains('touch')) el.focus(); }, 30); } };
    inp.addEventListener('keydown', (ev2) => { if (ev2.key !== 'ArrowDown' && ev2.key !== 'ArrowUp' && ev2.key !== 'Tab') ev2.stopPropagation(); if (ev2.key === 'Enter') { ev2.preventDefault(); join(); } else if (ev2.key === 'Escape') { ev2.preventDefault(); inp.blur(); } });
    inp.addEventListener('keydown', (ev2) => { if (ev2.key === 'ArrowDown' || ev2.key === 'ArrowUp' || ev2.key === 'Tab') inp.blur(); }, true);
    if (o.role === '' && (g as any).state !== 'play' && !document.body.classList.contains('touch') && !this.joinCode) setTimeout(() => { if (this.menu?.name === 'online' && document.activeElement !== inp) inp.focus(); }, 60);
    const inGame = (g as any).state === 'play';
    return h('div.panel', { style: 'width:calc(var(--u)*170)' }, h('div.title', null, 'CREW UP ONLINE'),
      o.role === 'host' ? h('div.col', null, h('div', null, 'Your crossing code:'), h('div.title', { style: 'font-size:calc(var(--u)*18);text-align:center;letter-spacing:calc(var(--u)*3)' }, o.code), h('div.sub', null, `${o.peers ? 'Crew aboard: ' + (o.peers + 1) : 'Waiting for crew'}. Friends choose "Join a crossing" on the title screen and type this code.`), this.btn('Copy an invite link', () => { const url = location.origin + location.pathname + '?join=' + o.code; try { navigator.clipboard.writeText(url).then(() => this.toast('Invite link copied'), () => this.toast(url)); } catch { this.toast(url); } }), inGame ? this.btn('Back to the voyage', () => this.close()) : null, this.btn('Close the crossing', () => { g.leaveOnline(); this.render(); }))
        : o.role === 'client' ? h('div.col', null, h('div', null, `Crossing ${o.code}: ${o.status}`), this.btn('Leave', () => { g.leaveOnline(); this.render(); }))
          : h('div.col', null, h('div.sub', null, 'Peer-to-peer over WebRTC. One player hosts their world; up to three friends join with a code.'), this.btn('Host a crossing (your world)', () => { g.hostOnline(); this.render(); }), h('div.sep'), inGame ? null : h('div', null, 'Join a crossing:'), inGame ? null : inp, inGame ? null : keys, inGame ? null : this.btn('Join', join), this.onlineMsg && !inGame ? h('div.red', null, this.onlineMsg) : null),
      o.role === 'host' && inGame ? null : this.btn('Back', () => this.close()));
  }

  onlineMsg = ''; joinCode = '';
  // ------------------------------------------------------------------ title + epilogue
  titleEl: HTMLElement | null = null; titleFocus = 0;
  showTitle() {
    this.titleOpen = true; this.setCine(false); document.body.classList.add('attitle'); this.hintQ.length = 0; this.hintT = 0; this.sceneQ.length = 0; if (this.sceneEl) { this.sceneEl.remove(); this.sceneEl = null; } for (const o of Array.from(this.overlay.querySelectorAll('.hintbox,.banner,.bossmsg'))) o.remove(); if (this.titleEl) this.titleEl.remove(); const g = this.g;
    const items: [string, () => void, boolean?][] = [];
    if (g.hasSave()) items.push(['Continue', () => { this.hideTitle(); g.continueGame(); }]);
    items.push([g.hasSave() ? 'New voyage' : 'Set sail', () => { if (g.hasSave()) this.open('confirmnew', 0); else { this.hideTitle(); g.newGame(); } }]);
    items.push([`Seas: ${['Gentle (a relaxed evening)', 'Standard', 'Harsh (old salts)'][(g as any).settings.diff ?? 1]}`, () => { const s = (g as any).settings; s.diff = ((s.diff ?? 1) + 1) % 3; g.applySettings(); this.showTitle(); }]);
    items.push([`Hired hand (AI mate): ${(g as any).settings.hand ? 'aboard' : 'none'}`, () => { const s = (g as any).settings; s.hand = s.hand ? 0 : 1; g.applySettings(); this.showTitle(); }]);
    items.push(['Join a crossing (online)', () => { this.open('online', 0); }]);
    items.push(['Settings', () => { this.open('settings', 0); }]);
    items.push(['Fullscreen', () => g.toggleFullscreen()]);
    { const ip = (window as any).__wlInstall; if (ip) items.push(['Install as an app', () => { try { ip.prompt(); ip.userChoice?.then(() => { (window as any).__wlInstall = null; if (this.titleOpen) this.showTitle(); }); } catch { /* the browser declined */ } }]); }
    items.push(['Exit', () => g.exitSite()]);
    const menu = h('div.menu', null, ...items.map(([t, fn], i) => { const b = h('div.btn.tf' + (i === this.titleFocus ? '.f.focus' : ''), { onclick: () => { g.playSfx('ui_ok'); fn(); } }, t); b.addEventListener('pointerenter', () => { this.titleFocus = i; this.titleSync(); }); return b; }));
    this.titleEl = h('div.titlescr', null, h('div.logo', null, 'WRECKLIGHT', h('small', null, 'CHAPTER ONE · THE FALSE LIGHT')), menu, h('div.foot', { html: 'A co-op tidal action RPG · 1–4 players · press a button on any controller to join · best with friends' }));
    this.root.insertBefore(this.titleEl, this.modalHost);
  }
  private titleSync() { if (!this.titleEl) return; Array.from(this.titleEl.querySelectorAll('.tf')).forEach((e, i) => { e.classList.toggle('focus', i === this.titleFocus); e.classList.toggle('f', i === this.titleFocus); }); }
  hideTitle() { this.titleOpen = false; document.body.classList.remove('attitle'); if (this.titleEl) { this.titleEl.remove(); this.titleEl = null; } }
  titleNav(n: Nav) { if (!this.titleEl || this.menu) return; const bs = Array.from(this.titleEl.querySelectorAll('.tf')) as HTMLElement[]; if (n.up) { this.titleFocus = (this.titleFocus + bs.length - 1) % bs.length; this.g.playSfx('ui_move'); } if (n.down) { this.titleFocus = (this.titleFocus + 1) % bs.length; this.g.playSfx('ui_move'); } this.titleSync(); if (n.ok) bs[this.titleFocus]?.click(); }
  epilogue(title: string, lines: string[]) {
    if (this.menu) this.close(true); for (const o of Array.from(this.overlay.querySelectorAll('.hintbox,.banner,.bossmsg'))) o.remove(); this.sceneQ.length = 0; if (this.sceneEl) { this.sceneEl.remove(); this.sceneEl = null; }
    const ps = lines.map((t) => h('p', null, t)); const tt = h('div.logo', { style: 'font-size:calc(var(--u)*16);opacity:0;transition:opacity 2s' }, title);
    const fin = h('div.col', { style: 'opacity:0;transition:opacity 1.5s;align-items:center' }, h('div.title', { id: 'chapter-complete' }, 'CHAPTER ONE COMPLETE'), h('div.sub', null, 'The main story is finished. The Deeps, the storm bell, the Ring and a rising tide rank are open.'), this.btn('Go on living here', () => { el.classList.add('black'); setTimeout(() => { if (view) { view.introScene = null; view.camInit = false; } this.introOpen = false; el.remove(); this.epiOpen = false; this.banner('THE TIDE IS YOURS', 'Read the notices by the gate.'); }, 520); }, { cls: '.tf' }));
    // the last picture: the Candle that night, as your choice left it
    const view = (this.g as any).view; const ending = this.g.world.flags.ending | 0; if (view) { view.introScene = { x: POI.candle[0] - 9.5, y: POI.candle[1] - 1, rain: ending === 2 ? 0.8 : 0 }; view.camInit = false; } this.introOpen = true;
    const el = h('div.epi.intro.end', { style: 'transition:background-color .5s' }, tt, ...ps, fin); this.root.insertBefore(el, this.modalHost); this.epiOpen = true; this.epiEl = el;
    const showFin = () => { tt.style.opacity = '1'; ps.forEach((p2) => p2.classList.add('on')); fin.style.opacity = '1'; fin.querySelector('.btn')!.classList.add('focus'); this.epiReveal = null; };
    let pressed = 0; this.epiReveal = () => { if (++pressed >= 1) showFin(); }; el.addEventListener('pointerdown', () => this.epiReveal?.());
    setTimeout(() => (tt.style.opacity = '1'), 600); ps.forEach((p2, i) => setTimeout(() => p2.classList.add('on'), 2200 + i * 2200)); setTimeout(showFin, 2200 + ps.length * 2200 + 300);
  }
  /** Opening cards: three lines over black, skippable, then the beach. */
  intro(done: () => void) {
    const lines = ['The Marigold, nine days out.', 'A light on the headland, where the chart shows none.', 'The captain steered for it.'];
    const ps = lines.map((t) => h('p', null, t)); const skip = h('div.sub', { style: 'position:absolute;bottom:8%;left:0;right:0;text-align:center;opacity:.6' }, 'press any button');
    const el = h('div.epi.intro', { style: 'transition:opacity 1.2s, background-color .5s' }, ...ps, skip); this.root.insertBefore(el, this.modalHost); this.epiOpen = true; this.epiEl = el; this.introOpen = true; let ended = false;
    const view = (this.g as any).view; if (view) { view.introScene = { x: POI.candle[0] - 9.5, y: POI.candle[1] - 1, rain: 0.95 }; view.camInit = false; }
    const end = () => { if (ended) return; ended = true; this.introEnd = null; el.classList.add('black'); setTimeout(() => { if (view) { view.introScene = null; view.camInit = false; } this.introOpen = false; el.style.opacity = '0'; this.epiOpen = false; setTimeout(() => el.remove(), 1200); done(); }, 520); };
    this.introEnd = end; el.onclick = end; this.introAt = performance.now();
    ps.forEach((p2, i) => setTimeout(() => p2.classList.add('on'), 500 + i * 2100)); setTimeout(end, 500 + lines.length * 2100 + 1800);
  }
  introEnd: (() => void) | null = null; introAt = 0;
  epiOpen = false; introOpen = false; epiEl: HTMLElement | null = null;
  epiNav(n: Nav, any = false) { if (!this.epiOpen || !this.epiEl) return false; if (this.introEnd) { if (n.ok || n.back || n.menu || (any && performance.now() - this.introAt > 1200)) this.introEnd(); return true; } if (n.ok || n.back) { const b = this.epiEl.querySelector('.btn') as HTMLElement; if (b && b.classList.contains('focus')) b.click(); else this.epiReveal?.(); } return true; }
  epiReveal: (() => void) | null = null;
}
const TABS: Record<string, string[]> = { main: ['GEAR', 'KNACKS', 'SKILLS', 'JOURNAL', 'CHART', 'SETTINGS'], shop: ['CRATES', 'BUY', 'SELL'] };
function k(s: string) { return s ? `<span class="k">${s}</span>` : ''; }
void T; void daylight;
