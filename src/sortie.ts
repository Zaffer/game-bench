// Runs one flight: mission script, HUD, score, failure, results.
import { isOdd, boon, BOONS } from './sim/odd';
import type { Game } from './game';
import { World, Ent } from './sim/world';
import type { MDef, Host, Script, Wait } from './sim/missions';
import { MISSIONS } from './sim/missions';
import { compute, STARTER } from './sim/ship';
import { Rng, clamp, hyp, rnd } from './core/math';
import { ENVS } from './gfx/stage';
import { ui, glyph, el, btn, esc } from './ui/ui';
import { S, save } from './core/save';
import { snd } from './core/audio';
import { inp } from './core/input';
import { BARKS, NAMES, RECORDERS } from './story/script';
import { FAVOURS, chosen, favour } from './sim/favour';
import { ABIL, FOES, GRAFT, MODS } from './sim/defs';
import { mealApply } from './base/data';
/** lessons stay up until the next one replaces them */
const HOLD: Record<string, number> = { move: 45, fire: 40, vent: 75, hook: 60, tow: 20 };
export const HINTS: Record<string, () => string> = {
  move: () => `${glyph('move')} to fly, ${glyph('aim')} to point`,
  fire: () => inp.dev === 'touch' ? 'Drag the right side of the screen to aim and fire' : `Hold ${glyph('fire')} to shoot`,
  vent: () => `${glyph('vent')} to vent. Wait until heat passes the <b class="wh">white tick</b> for a white vent`,
  hook: () => inp.dev === 'touch' ? `Hold ${glyph('hook')} and drag from it to aim the line. Let go to throw` : `Hold ${glyph('hook')} to hook and reel. Aim to swing. Let go to throw`,
  tow: () => `Hold ${glyph('hook')} to keep the line on. Let go only if you must`,
  kick: () => `${glyph('kick')} to kick: a short dash that passes through shots`,
  tear: () => `Hook a ship and keep pulling: its <b class="or">guns and shields tear off</b>. Reel them in to wear them`,
  read: () => `<b class="or">The Herald has read you.</b> Fight some other way for a bit, or take the Herald down`,
  plate: () => `<b class="or">Plated.</b> Break it with a thrown rock, a vent, or by tearing a part off`,
  ram: () => `<b class="or">It is going to ram.</b> Stand in front of a big rock, or throw one at its nose`,
  surge: () => `It is bolting. <b class="or">Pull the other way</b>, or ${glyph('kick')} to wrench it loose`,
  chase: () => `${glyph('hook')} the orange box and hold on. Your hook reaches further than you think`,
  adrift: () => `Adrift. ${glyph('hook')} them before the ring runs out, or the Depot has them back`,
  call: () => `${glyph('call')} to call in a favour. <b class="or">One a job.</b> Pick who is on the radio at the chart`,
  hail: () => `<b class="or">Stun</b> one with a vent, a kick or a thrown rock. Then ${glyph('hook')} it and hold until it hears you`,
};
export interface Result { win: boolean; scrap: number; kills: number; time: number; recs: number[]; def: MDef; reward: { scrap: number; cores: number }; allies: number; best: number; cp?: number; note?: string; botched?: boolean; crew?: [string, string][]; reels?: number; fav?: string }
export class Sortie implements Host {
  w: World; gen: Script; wait: Wait = 0; def: MDef; over = 0; objText = ''; objSub = ''; pts?: () => { x: number; y: number }[]; floor = 0; bossE: Ent | null = null; bossN = ''; choice = ''; recs: number[] = []; ended = false; t0 = 0; lastN = 0; fxh: Host['fx']; focusT?: { x: number; y: number; h: number; k: number }; stormK = 0; music_ = 'sill'; hinted = new Set<string>(); reelN = 0; guests = 0; combat = 0; quietT = 0;
  constructor(public g: Game, def: MDef, public opt: { remote?: boolean; from?: number } = {}) { this.from = this.at = opt.from ?? 0;
    this.def = def; const w = (this.w = new World(def.seed)); w.R = def.R; w.names = NAMES.filter(n => n !== 'Dobbs' && !S.crew.some(c => c[1] === n)); const env = ENVS[def.env] ?? ENVS.shallows!; g.st.env = env; w.dust = [...env.dust]; w.dustSeed = env.seed; w.diff = (def.n < 100 ? [0.86, 0.9, 0.94, 0.95, 0.98, 1.12, 1.18, 1.2, 1.34][def.n] ?? 1.1 : w.diff) * (1 - 0.09 * Math.min(4, S.flags['fail_' + def.id] ?? 0)); const r = new Rng(def.seed * 31 + 5); def.build(w, r);
    if (boon('odd_school') && def.n !== 7 && !isOdd(def.n) && !opt.remote) { const s = w.squad(0, w.reel.x + 5, w.reel.y + 3, ['pip'], { alert: true, play: 'escort' }); const t = s.m[0]!; t.ally = 1; t.tint = [0.55, 0.95, 0.6]; t.hp = t.max = t.max * 3; t.name = 'Little Tom'; }
    if (S.crew.length && S.mission >= 6 && def.n !== 7 && !isOdd(def.n) && !opt.remote) { const s = w.squad(0, w.reel.x - 5, w.reel.y + 3, S.crew.map(c => c[0]), { alert: true, play: 'escort' }); s.m.forEach((t, i) => { t.ally = 1; t.tint = [0.55, 0.95, 0.6]; t.hp = t.max = t.max * 2; t.name = S.crew[i]![1]; }); }
    g.view.scatter(def.seed, def.R, 95, def.hulks ?? 7); g.view.props = g.view.props.filter(p => hyp(p.x - w.reel.x, p.y - w.reel.y) > 40 || p.m.startsWith('rock')); g.view.tender = undefined; g.view.zone = undefined; g.view.storm = 0; g.view.reel = w.reel;
    this.fxh = { explode: (x, y, n) => g.fx.explode(x, y, n), shake: v => g.fx.addShake(v) };
    this.fav = opt.remote || def.n === 1 ? '' : chosen(); this.gen = def.run(w, this, r); if (this.fav && !S.seen.h_call) w.after(26, () => this.hint('call'));
  }
  get fx() { return this.fxh; }
  // ─── Host
  radio(sc: string, front = false) { this.g.net?.cast({ t: 'radio', sc, front }); return ui.radio.play(sc, front); }
  obj(t: string, pts?: () => { x: number; y: number }[], sub = '') { if (t !== this.objText) ui.radio.cull(); this.objText = t; this.objSub = sub; this.pts = pts; ui.hud.obj(t, sub); }
  progV = 0; progL = '';
  prog(f: number, l = '') { this.progV = f; this.progL = l; ui.hud.prog(f, l); }
  boss(e: Ent | null, n = '') { this.bossE = e; this.bossN = n; if (!e) ui.hud.boss('', []); else snd.play('boss_horn', { ui: true }); }
  hint(id: string) { if ((S.seen['h_' + id] ?? 0) > 2) { if (HOLD[id]) ui.hud.hint(''); return; } S.seen['h_' + id] = (S.seen['h_' + id] ?? 0) + 1; const h = HINTS[id]; if (h) ui.hud.hint(h(), HOLD[id] ?? 11); this.g.net?.cast({ t: 'hint', id }); }
  music(t: string, floor = 0) { this.music_ = t; this.floor = floor; void snd.music(t); }
  xcore = 0;
  from = 0; at = 0; cp(n: number) { if (n > this.at) { this.at = n; if (n > this.from && !this.opt.remote) ui.hud.toast('Marked', 'If it goes wrong, you start again from here'); } }
  /** one favour a job, from whoever you put on the radio */
  fav = ''; called = false; callIn(p: Ent) { if (!this.fav || this.called || this.opt.remote || this.intro > 0 || this.outro > 0 || this.over > 0 || this.w.freeze || p.pl!.dead) return; this.called = true; this.radio('call_' + this.fav, true); snd.ui('radio_open'); ui.hud.toast(FAVOURS[this.fav]!.n, `${FAVOURS[this.fav]!.who} owed you one`); favour(this.w, this.fav, p); this.abilK = ''; }
  gradeK = 1; note = ''; grade(k: number, note: string) { this.gradeK = k; this.note = note; }
  collect(kind: string, n = 0) { if (kind === 'core') { this.xcore++; ui.hud.toast('A core', 'Yours if you get home'); snd.ui('pickup_core'); } else if (kind === 'rec') { let i = n; if (i === 100) { const left = RECORDERS.map((_, k) => k).filter(k => k !== 3 && k !== 22 && k !== 23 && !S.recs.includes(String(k)) && !this.recs.includes(k)); if (!left.length) { this.bonus += 45; ui.hud.toast('A blank recorder', '+45 scrap'); return; } i = left[(Math.random() * left.length) | 0]!; } if (this.recs.includes(i) || S.recs.includes(String(i))) return; this.recs.push(i); this.g.net?.cast({ t: 'rec', i }); const r = RECORDERS[i]!; ui.hud.named(r.n, r.s); snd.ui('objective_done'); snd.play('pickup_recorder', { ui: true, v: 0.6, p: 0.5 }); } else if (kind.startsWith('scrap')) { const k = +kind.slice(5); this.bonus += k; ui.hud.toast(`+${k} scrap`, 'A bonus'); snd.ui('objective_done'); } else { S.flags[kind] = 1; snd.ui('objective_done'); } }
  bonus = 0;
  choose() { this.choice = ''; this.g.askEnding(c => { this.choice = c; }); return () => this.choice; }
  focus(f?: { x: number; y: number; h: number; k: number }) { this.focusT = f; }
  tender(x: number, y: number, a = 0) { this.g.view.tender = { x, y, a, z: -9 }; }
  slow(k: number) { this.g.slowmo = k; }
  zone(x?: number, y?: number, r = 0) { this.g.view.zone = x === undefined ? undefined : { x, y: y!, r }; }
  storm(k: number) { this.stormK = k; this.g.view.storm = k; }
  // ─── loop
  intro = 1.15; outro = 0;
  step(dt: number) { const w = this.w; if (this.intro > 0 && !this.opt.remote) { this.intro -= dt; const go = this.intro <= 0; for (const p of w.players) { const q = p.pl!; q.inv = 1; p.vx = 0; p.vy = go ? 30 : 0; q.inp = { ...q.inp, mx: 0, my: 0, fire: false, hook: false, kick: false, vent: false, q: false, e: false }; q.prev = { ...q.inp }; if (go) { w.ev('kick', p.x, p.y, { a: Math.PI / 2, id: p.id }); w.ev('clang', p.x - 1, p.y, { n: 40 }); w.ev('clang', p.x + 1, p.y, { n: 40 }); w.ev('unhook', p.x, p.y); } } }
    if (this.outro > 0) { this.outro -= dt; w.freeze = true; const p = w.alivePlayers()[0]; if (p) { this.focusT = { x: p.x, y: p.y, h: 13, k: 1 }; for (const q of w.players) { q.vx *= 0.985; q.vy *= 0.985; } } if (this.outro < 0.5) this.g.fadeTo = 1; if (this.outro <= 0) this.finish(true); return; }
    w.step(dt); if (this.ended) return; if (this.over > 0) { this.over -= dt; if (this.over <= 0) this.finish(false); return; }
    for (let n = 0; n < 4; n++) { if (typeof this.wait === 'number') { this.wait -= dt; if (this.wait > 0) break; } else if (!this.wait()) break; const r = this.gen.next(); if (r.done) { this.outro = 1.5; ui.hud.obj('', ''); ui.hud.e.querySelector('.card0')?.remove(); for (const p of w.players) if (!p.pl!.dead) { w.ev('revive', p.x, p.y, { id: -1 }); w.ev('clang', p.x, p.y, { n: 30 }); } return; } this.wait = r.value ?? 0; if (typeof this.wait === 'number') dt = 0; }
    if (w.players.length && w.players.every(p => p.pl!.dead)) { this.over = 1.6; }
  }
  /** once per rendered frame */
  frame(dt: number) {
    const w = this.w, hud = ui.hud, g = this.g; hud.tick(dt); const me = g.mine[0]; if (!me) return;
    // combat music
    let c = 0; const lead = w.alivePlayers()[0]; if (lead) for (const e of w.ents) if (e.k === 'foe' && !e.dead && e.team !== 0 && e.team !== w.truce && e.sq?.alert && !(e.stunT! > 5) && hyp(e.x - lead.x, e.y - lead.y) < 42) c += e.mass > 4 ? 1.6 : 1; this.combat = c; ui.radio.hot = c >= 4 && !w.freeze; const fg = c > 0 || this.quietT > 1 ? '1' : '0'; if (document.body.dataset.fight !== fg) document.body.dataset.fight = fg; const tgt = c ? clamp(0.34 + c * 0.1) : 0; if (tgt > 0) this.quietT = 3.5; else this.quietT -= dt; snd.tgtInt = Math.max(this.floor, tgt, this.quietT > 0 ? 0.3 : 0);
    // boss bar
    if (this.bossE) { const e = this.bossE; const f = e.hp / e.max; let L: [number, number][] = [[clamp(f), 1]]; const cut = (t: number[]) => t.slice(1).map((lo, i) => [clamp((f - lo) / (t[i]! - lo)), 2] as [number, number]);
      if (e.m === 'b_auditor_hull' && e.mods) { const k = e.mods.find(m => m.t === 'b_auditor_core'); L = e.mods.filter(m => m.t === 'm_turret').map(m => [m.on ? clamp(1 - m.strain / m.joint) * Math.max(0.12, m.hp / m.max) : 0, 1] as [number, number]); L.push([k ? (k.on ? clamp(1 - k.strain / k.joint) : 0) : 1, 4]); } else if (e.m === 'lv_head') L = w.ents.filter(q => q.m === 'lv_seg' && q.mods).map(q => { const m = q.mods![0]!; return [m.on ? clamp(1 - m.strain / m.joint) * Math.max(0.12, m.hp / m.max) : 0, 1] as [number, number]; }); else if (e.m === 'b_qm_eye') { const N = w.ents.filter(q => q.k === 'node' && !q.dead); L = [0, 1, 2].map(i => [N[i] ? N[i]!.hp / N[i]!.max : 0, 1.4] as [number, number]); L.push(...cut([1, 0.72, 0.42, 0.0])); } else if (e.foe === 'wick' && this.def.n === 7) L = cut([1, 0.66, 0.33, 0.02]); hud.boss(this.bossN, L); }
    this.arrows(); this.barks(); this.status(me); g.focusLerp(this.focusT, dt);
    if (this.stormK > 0) snd.loop('storm_loop', 0.5 * this.stormK); else snd.loop('space_ambience_loop', 0.35);
  }
  arrows() { const st = this.g.st, hud = ui.hud; const L = this.pts?.() ?? []; const me = this.g.mine[0]!; const show = !this.g.paused && !ui.top && this.over <= 0; let n = 0; const off: number[] = []; const o2 = (q: any) => q ? hyp(q.x - me.x, q.y - me.y) : 1e9; if (show) for (const p of [...L].sort((a, b) => o2(a) - o2(b))) { if (!p) continue; const s = st.project(p.x, p.y); const mx = innerWidth * 0.07 + 26, my = innerHeight * 0.1 + 26; const ox = innerWidth * 0.02 + 12, oy = innerHeight * 0.03 + 12; const on = s.w > 0 && s.x > ox && s.x < innerWidth - ox && s.y > oy && s.y < innerHeight - oy; const d = Math.round(hyp(p.x - me.x, p.y - me.y)); let x = s.x, y = s.y, a = 0; if (!on) { const c = st.project(this.g.cam.x, this.g.cam.y); const dx = p.x - this.g.cam.x, dy = -(p.y - this.g.cam.y); a = Math.atan2(dy, dx); const k = Math.min((innerWidth / 2 - mx) / Math.max(1e-3, Math.abs(Math.cos(a))), (innerHeight / 2 - my) / Math.max(1e-3, Math.abs(Math.sin(a)))); x = c.x + Math.cos(a) * k; y = Math.min(c.y + Math.sin(a) * k, innerHeight * 0.79); if (inp.dev === 'touch' && x > innerWidth * 0.72 && y > innerHeight * 0.36) x = innerWidth * 0.72; if (x < innerWidth * 0.34 && y > innerHeight * 0.68 && ui.radio.busy) y = innerHeight * 0.68; if (y < innerHeight * 0.3 && Math.abs(x - innerWidth / 2) < innerWidth * 0.2 && ui.hud.q('#toast').childElementCount) y = innerHeight * 0.3; if (off.some((v, i) => !(i & 1) && hyp(v - x, off[i + 1]! - y) < 64)) continue; off.push(x, y); } else { const r = (p as Ent).r ?? 1; y -= (Math.min(r, 4) + 1.6) * innerHeight / st.viewH; if (off.some((v, i) => !(i & 1) && hyp(v - x, off[i + 1]! - y) < 34)) continue; off.push(x, y); } hud.arrow(n++, x, y, on, a, on && d < 26 ? '' : d + ' m'); if (n > 5) break; } hud.trimArrows(n); }
  barks() { const st = this.g.st; for (const b of ui.hud.barks) { const e = this.w.byId.get(b.id); b.t -= 1 / 60; if (!e || e.dead || b.t <= 0) { b.t = -1; b.e.remove(); continue; } const s = st.project(e.x, e.y); const by = clamp(s.y - 34 * innerHeight / 900, innerHeight * 0.17, innerHeight * 0.8); b.e.style.transform = `translate(${clamp(s.x + 14, by < innerHeight * 0.32 ? innerWidth * 0.36 : 4, innerWidth - b.e.offsetWidth - 4)}px,${by}px)`; } ui.hud.barks = ui.hud.barks.filter(b => b.t > 0); }
  abilK = ''; said = new Set<string>();
  status(me: Ent) { const p = me.pl!; const q = ui.hud.q('#purse'); const sc = this.scrap(); const t = `${sc}<small>scrap</small>`; if (q.innerHTML !== t && !(this.g as any).isRange) q.innerHTML = t; const ab = ui.hud.q('#abil'); const items: { n: string; k: string; f: number; r: boolean }[] = []; if (p.graft) { const G = GRAFT[p.graft.t]!; items.push({ n: G.name, k: 'fire', f: clamp(p.graft.ammo / (G.ammo || 1)), r: true }); } p.st.abil.forEach((a, i) => { if (a) { const d = ABIL[a]!; items.push({ n: d.name, k: i ? 'e' : 'q', f: 1 - clamp(p.cd[i]! / d.cd), r: p.cd[i]! <= 0 }); } }); if (this.fav) items.push({ n: `${FAVOURS[this.fav]!.who}: ${FAVOURS[this.fav]!.n}`, k: 'call', f: this.called ? 0 : 1, r: !this.called }); const cl = this.fav && !this.called ? '1' : '0'; if (document.body.dataset.call !== cl) document.body.dataset.call = cl; const key = items.map(i => i.n).join() + inp.dev; if (key !== this.abilK) { this.abilK = key; ab.innerHTML = items.map(i => `<div>${i.k === 'fire' ? '' : glyph(i.k)} ${i.n}<span class="c"><b></b></span></div>`).join(''); document.body.dataset.abil = String(p.st.abil.filter(Boolean).length); } items.forEach((it, i) => { const d = ab.children[i] as HTMLElement; if (!d) return; d.classList.toggle('rdy', it.r); (d.querySelector('b') as HTMLElement).style.width = it.f * 100 + '%'; });
    const L = this.w.players; const txt = L.length > 1 ? L.map(e => `${esc(e.name ?? '')} ${e.pl!.dead ? 'lost' : e.pl!.pod > 0 ? '<span class="red">DOWN: hook them</span>' : '◆'.repeat(e.pl!.lives)}`).join('<br>') : `<span class="dim">Reels</span> ${'◆'.repeat(Math.max(0, p.lives)) || '<span class="red">none</span>'}`; const cr = ui.hud.q('#crew'); if (cr.innerHTML !== txt) cr.innerHTML = txt; }
  scrap() { return Math.round(this.w.players.reduce((s, p) => s + p.pl!.scrap, 0) * this.w.scrapMul) + this.bonus; }
  onEv(e: any) {
    switch (e.t) { case 'bark': { const L = BARKS[e.s]; if (!L) break; const i = (Math.random() * L.length) | 0; const en = this.w.byId.get(e.id); if (en && this.g.view.onScreen(en)) { ui.hud.bark(e.id, en.name ?? 'Unknown', L[i]!, e.w ?? 1); if (e.s === 'alert') snd.play('enemy_alert', { x: e.x, y: e.y, v: 0.5, gap: 2 }); if (!ui.radio.busy && !snd.vo && Math.random() < 0.65) void snd.say(`bark_${e.s}_${i}_${[1 + (i * 2 + e.s.length) % 6, 1 + (i * 2 + e.s.length + 3) % 6][(e.n ?? 0) % 2]}`, () => { }); } break; }
      case 'recorder': { const q = this.w.byId.get(e.id); if (q?.data?.scoop && q.data.idx >= 0) this.collect('rec', q.data.idx); else snd.ui('objective_done', 0.7); break; }
      case 'truce': this.radio(e.n === 1 ? 'truce1' : 'truce2'); ui.hud.toast(e.n === 1 ? 'The Concord holds fire' : 'The Berths hold fire', 'Do not hit them'); break; case 'truceoff': this.radio('truceoff'); ui.hud.toast('Truce broken'); break;
      case 'revive': { const p = this.w.byId.get(e.id)?.pl; if (p) { this.reelN++; if (this.reelN <= 3) this.radio(this.reelN % 2 ? 'reel1' : 'reel2'); if (p.lives === 0) ui.hud.toast('Last reel', 'Go down again and we lose you'); S.reels++; } break; }
      case 'ping': if (this.bossE?.m !== 'lv_head' && this.def.n !== 7 && this.w.byId.get(e.id)?.plate && !this.said.has('plate') && !S.seen.v_plate && this.w.players.some(p => hyp(p.x - e.x, p.y - e.y) < 30)) { this.said.add('plate'); S.seen.v_plate = 1; this.radio('plate'); this.hint('plate'); } break;
      case 'plateoff': if (this.def.n !== 7 && this.said.has('plate') && !this.said.has('off')) { this.said.add('off'); this.radio('plateoff'); } break;
      case 'read': if (!this.said.has('read')) { this.said.add('read'); if (!S.seen.v_read && this.def.n !== 7) { S.seen.v_read = 1; this.radio('read'); } this.hint('read'); } break;
      case 'ram': if (!this.said.has('ram')) { this.said.add('ram'); this.radio('m4_ram', true); } this.hint('ram'); break; case 'reeling': ui.hud.toast('It is reeling', 'Its bolts are loose. Pull'); this.fxh.shake(0.8); break;
      case 'surge': this.hint('surge'); break; case 'wrench': ui.hud.toast(['', 'It gives', 'It gives a bit more', 'Nearly out'][e.n] ?? 'Nearly out'); break;
      case 'adrift': if (this.def.n !== 6 || this.w.told > 0) this.hint('adrift'); break;
      case 'hail': { const en = this.w.byId.get(e.id); ui.hud.toast(`${esc(en?.name ?? 'One of them')} ${en?.ally ? 'stands down' : 'lets go'}`, 'and flies with you'); break; }
      case 'graft': { const en = this.g.mine.find(m => m.id === e.id); const G = en?.pl?.graft && GRAFT[en.pl.graft.t]; if (G) ui.hud.toast(G.name, 'Yours, until it runs dry'); break; }
    } }
  /** time already spent on this job, when it is picked up from a checkpoint */ static lost = { id: '', t: 0 };
  finish(win: boolean) { if (this.ended) return; this.ended = true; const w = this.w; const base = payFor(this.def); const k = this.gradeK, botched = win && k < 0.5; const crew = w.ents.filter(e => e.k === 'foe' && e.ally && !e.dead && e.team === 0 && FOES[e.foe!]!.value < 8 && e.name !== 'Little Tom').slice(0, 3).map(e => [e.foe!, e.name ?? 'Somebody'] as [string, string]); const res: Result = { win, scrap: Math.round(this.scrap() * (win ? 1 : 0.6)), kills: w.killed, time: w.t + (Sortie.lost.id === this.def.id && this.from > 0 ? Sortie.lost.t : 0), recs: this.recs, def: this.def, reward: win ? { scrap: Math.round(base.scrap * k), cores: (botched ? 0 : base.cores) + (this.xcore ?? 0) + Math.floor((S.told + w.told) / 5) - Math.floor(S.told / 5) } : { scrap: 0, cores: 0 }, allies: w.told, best: 0, cp: this.at, note: this.note, botched, crew, reels: this.reelN, fav: this.called ? this.fav : '' }; Sortie.lost = win ? { id: '', t: 0 } : { id: this.def.id, t: res.time }; ui.radio.hot = false; ui.radio.stop(); this.g.sortieDone(res); }
}
/** old ground pays half */
export const payFor = (d: MDef) => { const old = d.n < 100 || isOdd(d.n) ? S.done.includes(d.id) : (d.n - 100) % 1000 <= S.deep; return old ? { scrap: Math.round(d.reward.scrap / 2), cores: Math.floor(d.reward.cores / 2) } : d.reward; };
export function applyResult(r: Result, guest = false) {
  S.flags.l_win = r.win ? 1 : -1; S.flags.l_reels = r.reels ?? 0; S.flags.l_kills = r.kills; if (r.fav) S.flags['fav_' + r.fav] = 1;
  S.scrap += r.scrap + r.reward.scrap; S.cores += r.reward.cores; S.kills += r.kills; S.sorties++; S.time += r.time; S.told += r.allies; if (r.win && !guest && S.mission >= 5 && !isOdd(r.def.n) && r.def.n !== 7) S.crew = r.crew ?? []; for (const i of r.recs) if (!S.recs.includes(String(i))) { S.recs.push(String(i)); if (i === 3 || i === 22) S.decoded.push(String(i)); } if (S.meal && boon('odd_pan') && !S.flags.left) S.flags.left = 1; else { S.meal = ''; S.flags.left = 0; }
  if (r.win && r.botched) { S.flags['fail_' + r.def.id] = (S.flags['fail_' + r.def.id] ?? 0) + 1; } else if (r.win && isOdd(r.def.n)) { if (!S.done.includes(r.def.id)) S.done.push(r.def.id); S.flags['fail_' + r.def.id] = 0; } else if (r.win) { if (r.def.n < 100) { if (r.def.n > S.mission && (!guest || r.def.n === S.mission + 1)) S.mission = r.def.n; if (!S.done.includes(r.def.id)) S.done.push(r.def.id); S.flags['fail_' + r.def.id] = 0; } else { const d = (r.def.n - 100) % 1000; S.deep = Math.max(S.deep, d); } } else S.flags['fail_' + r.def.id] = (S.flags['fail_' + r.def.id] ?? 0) + 1; save(true);
}
export const shipFor = (slot: number) => { const l = S.ships[slot] ?? S.ships[1] ?? STARTER; const st = compute(l); return mealApply(st); };
/** nobody has said it out loud yet, then somebody has, then it is your job to say it */
export const wreckWord = () => S.mission >= 6 ? 'Not told in time' : S.seen.b4_quill ? 'Sent back to the Depot' : 'Wrecks made';
/** the tally counts itself up, a line at a time, with a tick for each */
function countUp(t: HTMLElement) { const R = [...t.children] as HTMLElement[]; R.forEach(q => q.classList.add('wait')); let k = 0; const next = () => { const q = R[k]; if (!q || !t.isConnected && k) return; k++; q.classList.remove('wait'); const b = q.querySelector('b')!, to = +(b.dataset.n ?? 'NaN'), f0 = +(b.dataset.f ?? 0); const big = q.classList.contains('tot'); snd.play(big ? 'pickup_core' : 'ui_place', { ui: true, v: big ? 0.6 : 0.4, p: 1 + k * 0.06 } as any); if (Number.isNaN(to)) { setTimeout(next, 170); return; } const T = big ? 700 : Math.min(420, 120 + Math.abs(to - f0) * 6); const t0 = performance.now(); let lt = 0; const pre = b.dataset.p ?? ''; const step = (now: number) => { const f = Math.min(1, (now - t0) / T); b.textContent = pre + Math.round(f0 + (to - f0) * (1 - (1 - f) ** 3)); if (now - lt > 55 && f < 1) { lt = now; snd.play('ui_move', { ui: true, v: 0.16, p: 1.1 + f * 0.7 } as any); } if (f < 1 && t.isConnected) requestAnimationFrame(step); else { b.textContent = pre + to; q.classList.add('hit'); setTimeout(next, 90); } }; requestAnimationFrame(step); }; setTimeout(next, 420); }
export function resultScreen(r: Result, go: (a: 'home' | 'retry') => void) {
  const e = el(`<section class="panel ui-solid" id="result"><main class="res"><div class="col"><img class="tugpic" src="./assets/pics/hull${S.frame}.webp" alt=""><h1 class="${r.win ? '' : 'red'}">${r.win ? (r.def.n > 100 && !isOdd(r.def.n) ? r.def.title + ' cleared' : r.botched ? 'Home, more or less' : 'Home') : 'Reeled in'}</h1><p class="big2">${r.win ? esc(r.def.title) : 'The tug is scrap. You are not.'}</p><div class="tally"></div></div><div class="col list recs"></div></main><footer><span class="sp"></span></footer></section>`);
  const t = e.querySelector('.tally')!; const row = (a: string, b: string, f = 0, cls = '') => { const m = /^(\+?)(\d+)$/.exec(b); t.appendChild(el(`<div class="${cls}"><span>${a}</span><b${m ? ` data-n="${m[2]}" data-p="${m[1]}" data-f="${f}"` : ''}>${b}</b></div>`)); }; row(r.win ? 'Scrap picked up' : 'Scrap we saved', String(r.scrap)); if (r.win) { row(r.note ? 'Your cut, after a look at it' : 'Your cut', `${r.reward.scrap}`); if (r.reward.cores) row('Cores', `+${r.reward.cores}`); } if (r.allies) row('Talked round', String(r.allies)); row(wreckWord(), String(r.kills)); row('Time out', `${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')}`); const got = r.scrap + r.reward.scrap; if (got) row('Scrap in the tin', String(S.scrap), Math.max(0, S.scrap - got), 'tot'); countUp(t as HTMLElement);
  const L = e.querySelector('.recs')!; if (r.note) L.appendChild(el(`<div class="card rec"><b>${esc(r.note)}</b>${r.botched ? '<p>It is still on the board. Nobody is cross. Much.</p>' : ''}</div>`)); if (r.win && r.crew?.length && !isOdd(r.def.n) && r.def.n !== 7 && S.mission >= 5) L.appendChild(el(`<div class="card rec"><b>Coming with you</b><p>${r.crew.map(c => `${esc(c[1])} <span class="dim">(${FOES[c[0]]!.name})</span>`).join(', ')} would sooner fly with you than sit in the dark. Next time out, they launch when you do.</p></div>`)); if (r.win && !r.botched && BOONS[r.def.id]) L.appendChild(el(`<div class="card rec"><b>${BOONS[r.def.id]![0]}</b><small>from now on</small><p>${BOONS[r.def.id]![1]}</p></div>`)); for (const i of r.recs) { const q = RECORDERS[i]!; L.appendChild(el(`<div class="card rec"><b>${esc(q.n)}</b><small>${esc(q.s)}</small><p>${i === 3 || i === 22 ? 'Still talking.' : 'Sealed. Quill can open it.'}</p></div>`)); }
  const f = e.querySelector('footer')!; if (!r.win) f.appendChild(btn('Go again', () => go('retry'), { cls: 'pri first', sub: r.cp ? 'from where you got to' : 'from the top' })); f.appendChild(btn(r.win ? 'Dock with the Second Helping' : 'Back to the ship', () => go('home'), { cls: r.win ? 'pri first' : '' })); return e;
}
void MODS; void MISSIONS; void rnd;
