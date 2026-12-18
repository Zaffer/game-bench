// Tidelines — the tavern card game. This file is the table (DOM, input, animation);
// the rules, the cards and the opponents' brains live in cards_logic.ts (pure, headless-testable).
import { h } from './ui';
import { spriteEl } from '../render/icons';
import * as T from './cards_logic';
export { simulateMatch } from './cards_logic';

const ME = 0, OPP = 1;
type NavIn = { up: boolean; down: boolean; left: boolean; right: boolean; ok: boolean; back: boolean; menu: boolean; map: boolean; tabL: boolean; tabR: boolean; alt: boolean };

// card art: [model, dir, anim]
const ART: Record<string, [string, number, string?]> = {
  deckhand: ['npc_town1', 1], wader: ['npc_town2', 1], mender: ['npc_town3', 1], bosun: ['pl_cutlass', 1], diver: ['pl_gaff', 1],
  scuttler: ['scuttler', 1], gull: ['gull', 1], spitter: ['spitter', 0], urchin: ['urchin', 0], eel: ['eel', 1], jelly: ['jelly', 0],
  wearer: ['w_deck', 1], brute: ['w_brute', 1], harpooner: ['w_harp', 1], lampbearer: ['w_lamp', 1], angler: ['angler', 1], hullback: ['hullback', 1],
  captain: ['captain', 1], matron: ['matron', 1], undertow: ['ut_maw', 0],
  bellringer: ['npc_pip', 1], ferryman: ['npc_ferry', 1], keeper: ['npc_ansel', 1], hale: ['npc_hale', 1],
};
const PORTRAIT: Record<string, [string, number]> = { tar: ['npc_brannock', 1], sal: ['npc_town2', 1], wick: ['npc_town3', 1], reeve: ['npc_tally', 1] };
const TAG: Partial<Record<T.Kw, string>> = { [T.Kw.Dug]: 'DUG IN', [T.Kw.Tie]: 'TIES', [T.Kw.Shock]: 'SHOCK', [T.Kw.Drift]: 'DRIFTS', [T.Kw.Reach]: 'REACH', [T.Kw.Aura]: 'LEADS', [T.Kw.Ferry]: 'ROWS' };
const LANE_SHORT = ['T', 'F', 'C'];

// `{n}` in the sheet below means n UI units
const CSS = `
.tl-root{position:absolute;inset:0;z-index:40;display:flex;justify-content:center;background:radial-gradient(ellipse at 50% 30%,#1c2946 0%,#0e1526 58%,#05080f 100%);color:var(--bone);font-size:{7};line-height:1.15;font-variant-ligatures:none;padding:calc({3} + var(--sat)) calc({4} + var(--sar)) calc({3} + var(--sab)) calc({4} + var(--sal));cursor:default;overflow:hidden}
.tl-scr{width:100%;max-width:{520};display:flex;flex-direction:column;gap:{3};min-height:0;position:relative}
.tl-silk{font-family:"Silk";letter-spacing:{0.4}}
.tl-btn{background:var(--panel2);border:{1} solid var(--line2);color:var(--bone);padding:{2} {5};font-family:"Silk";font-size:{6};cursor:pointer;white-space:nowrap;text-align:center}
.tl-btn.tl-foc,.tl-btn:hover{outline:{1} solid var(--gold);background:#2a3a5c;color:#fff}
.tl-btn.tl-dis{opacity:.4}
.tl-k{display:inline-block;padding:0 {1.5};border:{0.6} solid var(--dim);border-radius:{1.5};font-family:"Silk";font-size:{5};color:var(--bone);background:#0a0f1c;margin-right:{1}}
.tl-hint{color:var(--dim);font-size:{6};display:flex;gap:{5};flex-wrap:wrap;align-items:center}

/* ---- cards ---- */
.tl-card{position:relative;flex:none;width:{26};height:{44};transition:transform .3s cubic-bezier(.2,.85,.25,1),opacity .25s}
.tl-fast .tl-card{transition-duration:.06s}
.tl-cin{position:absolute;inset:0;background:linear-gradient(180deg,#24314f,#172038);border:{1} solid var(--line2);display:flex;flex-direction:column;overflow:hidden;transition:transform .12s,border-color .12s,box-shadow .12s}
.tl-t1 .tl-cin{border-color:#4f9c96}.tl-t2 .tl-cin{border-color:var(--gold)}
.tl-foe .tl-cin{background:linear-gradient(180deg,#3a2a38,#231a2c)}
.tl-nums{display:flex;justify-content:space-between;align-items:flex-start;padding:{1} {1} 0;height:{11};flex:none}
.tl-n{font-family:"Silk";font-size:{6};line-height:{8};min-width:{8};text-align:center;color:#0b1220;padding:0 {1}}
.tl-dry{background:#efe6cf}.tl-wet{background:#6fd3c7}
.tl-mini .tl-n{opacity:.5;font-size:{5};line-height:{6.5};min-width:{6.5}}
.tl-mini .tl-n.tl-act{opacity:1;font-size:{8.5};line-height:{10};min-width:{10.5}}
.tl-n.tl-dn{color:#b3261e}.tl-n.tl-up{color:#0f6b2a}
.tl-n.tl-zap{background:#1c2740;color:var(--gold);outline:{0.6} solid var(--gold)}
.tl-pop{animation:tl-pop .35s}
@keyframes tl-pop{0%{transform:scale(1.7)}100%{transform:scale(1)}}
.tl-art{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:{1};overflow:hidden}
.tl-spr{width:100%;height:100%;object-fit:contain;image-rendering:pixelated;display:block}
.tl-mini .tl-spr.tl-tall,.tl-med .tl-spr.tl-tall{object-fit:cover;object-position:50% 6%}
.tl-name,.tl-rule{display:none}
.tl-tag{font-family:"Silk";font-size:{4.4};line-height:{6};height:{6};text-align:center;color:var(--teal);background:#0b1220;flex:none;white-space:nowrap;overflow:hidden}
.tl-tag:empty{background:transparent}
.tl-big{width:{58};height:{84}}
.tl-big .tl-n{font-size:{8};line-height:{10};min-width:{11}}
.tl-big .tl-nums{height:{12};padding:{1.5} {1.5} 0}
.tl-big .tl-name{display:block;font-family:"Silk";font-size:{5.2};text-align:center;color:var(--gold);padding:0 {1};white-space:nowrap;overflow:hidden;flex:none}
.tl-big .tl-rule{display:block;font-size:{6.2};line-height:1.08;text-align:center;color:var(--bone);padding:{1} {2} {2};height:{27};flex:none;overflow:hidden}
.tl-big .tl-tag{display:none}
.tl-med{width:{34};height:{48}}
.tl-med .tl-n{font-size:{6.5};line-height:{8};min-width:{8.5}}
.tl-med .tl-name{display:block;font-family:"Silk";font-size:{4.4};line-height:{6};text-align:center;color:var(--bone);white-space:nowrap;overflow:hidden;flex:none;background:#0b1220}
.tl-med .tl-tag{display:none}
.tl-hand .tl-card{cursor:pointer}
.tl-hand .tl-card.tl-foc .tl-cin{transform:translateY({-4});border-color:var(--gold);box-shadow:0 0 0 {1} var(--gold)}
.tl-hand .tl-card.tl-sel .tl-cin{transform:translateY({-9});border-color:#fff;box-shadow:0 0 0 {1} var(--gold),0 {3} {6} #000}
.tl-hand.tl-wait .tl-card .tl-cin{filter:brightness(.62)}
.tl-row .tl-card.tl-foc .tl-cin,.tl-grid .tl-card.tl-foc .tl-cin{border-color:#fff;box-shadow:0 0 0 {1} var(--gold);z-index:3}
.tl-flipin .tl-cin{animation:tl-flip .42s}
@keyframes tl-flip{0%{transform:rotateY(90deg) scale(1.15);filter:brightness(2)}60%{transform:rotateY(0) scale(1.15)}100%{transform:none}}
.tl-ghost{position:fixed;z-index:60;pointer-events:none;animation:tl-sink .6s forwards}
@keyframes tl-sink{0%{opacity:1}100%{opacity:0;transform:translateY({16}) scale(.7);filter:hue-rotate(140deg) brightness(.4)}}
.tl-fx{position:fixed;z-index:70;pointer-events:none;transform:translate(-50%,-50%);font-family:"Silk";font-size:{7};white-space:nowrap;color:var(--gold);text-shadow:{0.8} {0.8} 0 #000,{-0.8} {0.8} 0 #000,0 {-0.8} 0 #000;animation:tl-rise 1s forwards}
.tl-fx.tl-bad{color:#ff8a7a}.tl-fx.tl-sea{color:var(--teal)}.tl-fx.tl-big2{font-size:{10}}
@keyframes tl-rise{0%{opacity:0;margin-top:{4}}15%{opacity:1;margin-top:0}75%{opacity:1}100%{opacity:0;margin-top:{-9}}}

/* ---- match: top bar ---- */
.tl-top{display:flex;align-items:center;gap:{4};height:{30};flex:none}
.tl-who{display:flex;gap:{3};align-items:center;flex:1;min-width:0}
.tl-port{width:{22};height:{28};overflow:hidden;background:#0e1524;border:{1} solid var(--line2);flex:none;display:flex}
.tl-port .tl-spr{object-fit:cover;object-position:50% 4%}
.tl-wname{font-family:"Silk";font-size:{7};color:var(--gold)}
.tl-ohand{display:flex;gap:{1};margin-top:{1.5};height:{11};align-items:center}
.tl-bk{width:{8};height:{11};border:{0.8} solid var(--line2);background:repeating-linear-gradient(135deg,#243352 0 {1.5},#1a2540 {1.5} {3})}
.tl-bk.tl-lay{border-color:var(--red)}
.tl-score{display:flex;align-items:center;gap:{3};flex:none}
.tl-sc{font-family:"Silk";font-size:{6};text-align:center;color:var(--dim)}
.tl-sc b{display:block;font-size:{13};line-height:{14};font-weight:400;color:var(--bone)}
.tl-sc.tl-me b{color:var(--gold)}.tl-sc.tl-op b{color:#ff8a7a}
.tl-tt{display:flex;gap:{1.5};align-items:flex-end;padding:{1.5} {3};background:rgba(5,8,15,.6);border:{0.8} solid #2a3550}
.tl-tc{display:flex;flex-direction:column;align-items:center;gap:{0.6};font-family:"Silk";font-size:{4.6};color:var(--dim);width:{11};padding:{0.8} 0;border-bottom:{1.4} solid #6fd3c7}
.tl-tc.tl-ebb{border-bottom-color:#efe6cf}
.tl-tc.tl-cur{background:#2a3a5c;color:#fff;outline:{0.6} solid var(--gold)}
.tl-tsep{width:{0.8};align-self:stretch;background:#2a3550}
.tl-tbtns{display:flex;gap:{2};flex:1;justify-content:flex-end;align-items:center}
.tl-bell{width:{7};height:{7.5};position:relative;display:inline-block;color:#4a5674;flex:none}
.tl-bell:before{content:"";position:absolute;left:{1.2};right:{1.2};top:0;height:{5};background:currentColor;border-radius:{2.4} {2.4} 0 0}
.tl-bell:after{content:"";position:absolute;left:0;right:0;top:{4.4};height:{1.6};background:currentColor;box-shadow:0 {1.5} 0 {-0.4} currentColor}
.tl-bell.tl-w0{color:var(--gold)}.tl-bell.tl-w1{color:var(--red)}.tl-bell.tl-wt{color:#9a9482}
.tl-bell.tl-next{animation:tl-swing 1s infinite;color:#8fa0c8}
@keyframes tl-swing{0%,100%{transform:rotate(-14deg)}50%{transform:rotate(14deg)}}

/* ---- match: board ---- */
.tl-board{position:relative;display:flex;gap:{3};flex:none}
.tl-lane{flex:1;min-width:0;position:relative;display:flex;flex-direction:column;border:{1} solid #2a3550;overflow:hidden;cursor:pointer;transition:opacity .4s,border-color .15s}
.tl-l0{background:repeating-linear-gradient(115deg,#2c2c3a 0 {5},#262633 {5} {9})}
.tl-l1{background:repeating-linear-gradient(90deg,#3b3628 0 {7},#353124 {7} {12})}
.tl-l2{background:repeating-linear-gradient(75deg,#25302f 0 {6},#1f2a2b {6} {11})}
.tl-lane.tl-dead{opacity:.5}
.tl-lane.tl-ok{border-color:var(--line2)}
.tl-lane.tl-foc{border-color:var(--gold);box-shadow:0 0 0 {1} var(--gold),0 0 {8} rgba(242,193,78,.45);z-index:2}
.tl-lane.tl-ring{border-color:#fff;box-shadow:0 0 0 {1} #fff,0 0 {10} rgba(255,255,255,.5);z-index:2}
.tl-water{position:absolute;top:0;bottom:0;right:0;width:0;z-index:1;pointer-events:none;transition:width 1s ease-in-out;background:repeating-linear-gradient(100deg,rgba(64,160,170,.42) 0 {7},rgba(90,196,196,.5) {7} {14});background-size:{28.4} 100%;animation:tl-flow 2.4s linear infinite}
.tl-fast .tl-water{transition-duration:.12s}
@keyframes tl-flow{to{background-position:{28.4} 0}}
.tl-water:before{content:"";position:absolute;left:{-3};top:0;bottom:0;width:{3.4};background:radial-gradient(circle at 100% 50%,rgba(170,235,228,.85) 0 62%,transparent 66%) 0 0/{3.4} {8} repeat-y;animation:tl-wave 1.3s linear infinite;opacity:0;transition:opacity .3s}
.tl-lane.tl-wet .tl-water:before,.tl-lane.tl-near .tl-water:before{opacity:1}
@keyframes tl-wave{to{background-position:0 {8}}}
.tl-lane.tl-wet .tl-water{width:100%}
.tl-lane.tl-near .tl-water{width:6%;animation:tl-flow 2.4s linear infinite,tl-lap 1.6s ease-in-out infinite}
@keyframes tl-lap{50%{width:11%}}
.tl-row{display:flex;justify-content:center;align-items:center;gap:{1.5};height:{49};padding:0 {2};position:relative;z-index:2}
.tl-slot{width:{26};height:{44};border:{0.8} dashed var(--gold);opacity:.75;flex:none;animation:tl-blink 1s infinite}
@keyframes tl-blink{50%{opacity:.25}}
.tl-mid{height:{24};display:flex;align-items:center;gap:{3};padding:0 {3};background:rgba(5,8,15,.86);border-top:{0.8} solid #2a3550;border-bottom:{0.8} solid #2a3550;position:relative;z-index:2;flex:none}
.tl-bells{display:flex;gap:{2};flex:none;align-items:center}
.tl-bw{display:flex;flex-direction:column;align-items:center;gap:{0.8};font-family:"Silk";font-size:{4.2};color:#6fd3c7}
.tl-bw.tl-bd{color:#efe6cf}
.tl-lname{flex:1;min-width:0;text-align:center}
.tl-lname b{display:block;font-family:"Silk";font-weight:400;font-size:{6.4};color:var(--bone);white-space:nowrap}
.tl-lst{font-family:"Silk";font-size:{5};white-space:nowrap;color:var(--dim)}
.tl-lst.tl-swet{color:#6fd3c7}.tl-lst.tl-sdry{color:#efe6cf}
.tl-lst.tl-snow{animation:tl-blink2 1s infinite}
@keyframes tl-blink2{50%{filter:brightness(1.6)}}
.tl-x2{position:absolute;left:50%;top:{-4.5};transform:translateX(-50%);background:var(--gold);color:#0b1220;font-family:"Silk";font-size:{5};padding:0 {2};z-index:4}
.tl-tot{display:flex;flex-direction:column;align-items:center;flex:none;min-width:{16};font-family:"Silk";font-size:{9};line-height:{10.5}}
.tl-tot span{color:var(--dim);min-width:{14};text-align:center}
.tl-tot span.tl-lead{color:var(--gold)}
.tl-tot span.tl-pv{color:#fff;background:#2a3a5c}
.tl-tot i{display:block;height:{0.8};width:100%;background:#2a3550}

/* ---- match: bottom ---- */
.tl-bot{display:flex;gap:{4};align-items:stretch;flex:1;min-height:{94}}
.tl-side{width:{74};flex:none;display:flex;flex-direction:column;gap:{2};justify-content:flex-end;padding-bottom:{1}}
.tl-turn{font-family:"Silk";font-size:{8};color:var(--gold)}
.tl-turn.tl-them{color:#ff8a7a}.tl-turn.tl-bellc{color:#fff}
.tl-sub{font-size:{6.5};color:var(--bone)}
.tl-pile{display:flex;align-items:center;gap:{2};color:var(--dim);font-size:{6}}
.tl-hand{flex:1;display:flex;justify-content:center;align-items:flex-end;gap:{3};padding-bottom:{1}}
.tl-info{width:{104};flex:none;background:rgba(5,8,15,.6);border:{0.8} solid #2a3550;padding:{3};display:flex;flex-direction:column;gap:{2};align-self:flex-end;height:{84};overflow:hidden}
.tl-iname{font-family:"Silk";font-size:{6.4};color:var(--gold)}
.tl-inums{display:flex;gap:{2};align-items:center;font-family:"Silk";font-size:{5};color:var(--dim)}
.tl-inums .tl-n{font-size:{7};line-height:{9};min-width:{9}}
.tl-irule{font-size:{7};color:var(--bone)}
.tl-idim{font-size:{6.4};color:var(--dim)}

/* ---- dialogs ---- */
.tl-veil{position:absolute;inset:0;z-index:80;background:rgba(4,6,12,.78);display:flex;align-items:center;justify-content:center;padding:{6}}
.tl-dlg{background:var(--panel);border:{1} solid var(--line);box-shadow:0 0 0 {1} #05080f,inset 0 0 0 {1} #0a0f1c;padding:{5} {6};display:flex;flex-direction:column;gap:{3.5};max-width:{330};max-height:100%;animation:tl-in .22s}
@keyframes tl-in{0%{opacity:0;transform:translateY({5})}100%{opacity:1;transform:none}}
.tl-dt{font-family:"Silk";font-size:{11};color:var(--gold);letter-spacing:{1};text-align:center}
.tl-dt.tl-lose{color:#ff8a7a}
.tl-dbody{display:flex;flex-direction:column;gap:{2.5};font-size:{7.5};min-height:0}
.tl-dbtns{display:flex;gap:{3};justify-content:center;margin-top:{1}}
.tl-leg{display:flex;gap:{5};align-items:center}
.tl-legl{display:flex;flex-direction:column;gap:{3};font-size:{7}}
.tl-legl div{display:flex;gap:{2.5};align-items:center}
.tl-legl .tl-n{font-size:{7};line-height:{9};min-width:{9};flex:none}
.tl-prize{display:flex;gap:{5};align-items:center;justify-content:center}
.tl-center{text-align:center}

/* ---- lobby ---- */
.tl-head{display:flex;align-items:flex-end;gap:{4};flex:none}
.tl-title{font-family:"Silk";font-size:{15};color:var(--gold);letter-spacing:{2};text-shadow:0 {1} 0 #5a3a12}
.tl-brass{font-family:"Silk";font-size:{7};color:var(--gold);margin-left:auto}
.tl-opps{display:flex;gap:{4};flex:1;min-height:0;align-items:stretch}
.tl-opp{flex:1;min-width:0;background:var(--panel);border:{1} solid var(--line2);padding:{3};display:flex;flex-direction:column;gap:{2};align-items:center;text-align:center;cursor:pointer;position:relative}
.tl-opp.tl-foc{border-color:var(--gold);box-shadow:0 0 0 {1} var(--gold);background:#1c2740}
.tl-opp.tl-lock{opacity:.5}
.tl-oport{width:{52};height:{76};flex:none;display:flex;background:radial-gradient(ellipse at 50% 90%,#2a3a5c,#0e1524 70%);border:{0.8} solid #2a3550}
.tl-oname{font-family:"Silk";font-size:{7.5};color:var(--gold)}
.tl-oline{font-size:{6.5};color:var(--bone);min-height:{24}}
.tl-ostake{font-family:"Silk";font-size:{5.4};color:var(--dim)}
.tl-oprize{display:flex;gap:{3};align-items:center;margin-top:auto;font-family:"Silk";font-size:{5.2};color:var(--teal);text-align:left}
.tl-rowb{display:flex;gap:{3};align-items:center;flex:none}

/* ---- deck ---- */
.tl-deck{display:flex;gap:{5};flex:1;min-height:0}
.tl-grid{display:grid;grid-template-columns:repeat(8,{34});gap:{2.5};align-content:start;overflow-y:auto;padding:{2};scrollbar-width:thin;flex:none}
.tl-grid .tl-card{cursor:pointer}
.tl-grid .tl-card.tl-out{opacity:.38}
.tl-grid .tl-card.tl-in .tl-cin{box-shadow:inset 0 0 0 {0.8} var(--gold)}
.tl-dside{flex:1;min-width:0;display:flex;flex-direction:column;gap:{3};align-items:center}
.tl-dcount{font-family:"Silk";font-size:{8};color:var(--gold)}
`.replace(/\{(-?[\d.]+)\}/g, 'calc(var(--u)*$1)');

interface CardV { el: HTMLElement; cin: HTMLElement; dry: HTMLElement; wet: HTMLElement; tag: HTMLElement; def: T.CardDef }
function artEl(model: string, dir: number, anim = 'idle'): HTMLElement | null {
  try { const c = spriteEl(model, anim, dir, 0, 0, 1); if (c.width <= 1) return null; c.removeAttribute('style'); c.className = 'tl-spr' + (c.height > c.width * 1.25 ? ' tl-tall' : ''); return c; } catch { return null; }
}
function cardView(def: T.CardDef, size: 'mini' | 'med' | 'big'): CardV {
  const a = ART[def.id] ?? ['npc_town1', 1]; const dry = h('span.tl-n.tl-dry', null, String(def.dry)), wet = h('span.tl-n.tl-wet', null, String(def.wet)); const tag = h('div.tl-tag');
  const cin = h('div.tl-cin', null, h('div.tl-nums', null, dry, wet), h('div.tl-art', null, artEl(a[0], a[1], a[2])), h('div.tl-name', null, def.name), h('div.tl-rule', null, def.rule), tag);
  return { el: h(`div.tl-card.tl-${size}.tl-t${def.tier}.pe`, null, cin), cin, dry, wet, tag, def };
}
function setTxt(el: HTMLElement, txt: string, pop = true) { if (el.textContent === txt) return; el.textContent = txt; if (!pop) return; el.classList.remove('tl-pop'); void el.offsetWidth; el.classList.add('tl-pop'); }

/*TMPSHEET*/ if (typeof window !== 'undefined') (window as any).__tlSheet = (models: string[]) => { const host = document.getElementById('ui')!; const box = h('div', { style: 'position:absolute;inset:0;z-index:99;background:#1c2740;display:flex;flex-wrap:wrap;gap:6px;align-content:flex-start;padding:6px;font:10px monospace;color:#fff' });
  for (const m of models) for (const d of [0, 1]) for (const v of [0, 1, 2, 3, 7, 8]) { const c = spriteEl(m, 'idle', d, 0, v, 1); c.style.cssText = `image-rendering:pixelated;width:${c.width * 3}px;height:${c.height * 3}px`; box.append(h('div', { style: 'display:flex;flex-direction:column;align-items:center' }, c, `${m.slice(4, 9)} d${d}v${v}`)); }
  host.append(box); }; /*TMPSHEETEND*/
export function openCardGame(g: any, l: any, done: () => void): void {
  if (typeof document === 'undefined') { done(); return; }
  const host = document.getElementById('ui'); const char = l?.ent?.pl?.char;
  if (!host || !char) { done(); return; }
  if (!document.getElementById('tl-style')) { const st = document.createElement('style'); st.id = 'tl-style'; st.textContent = CSS; document.head.append(st); }
  if (!Array.isArray(char.cards)) char.cards = [];
  const tl: { deck: string[] | null; won: string[]; beat: Record<string, number>; lost: Record<string, number>; help: number } = (char.tl && typeof char.tl === 'object') ? char.tl : (char.tl = {});
  if (!Array.isArray(tl.won)) tl.won = []; if (!tl.beat) tl.beat = {}; if (!tl.lost) tl.lost = {}; if (!Array.isArray(tl.deck)) tl.deck = null;
  const sfx = (n: string) => { try { g?.playSfx?.(n); } catch { /* sound is optional */ } };
  const pad = l?.dev?.type === 'pad', touch = l?.dev?.type === 'touch';
  const key = (k: 'ok' | 'back' | 'alt' | 'menu') => (touch ? '' : pad ? { ok: 'A', back: 'B', alt: 'X', menu: 'START' }[k] : { ok: 'ENTER', back: 'ESC', alt: 'X', menu: 'TAB' }[k]);
  const hint = (...items: [('ok' | 'back' | 'alt' | 'menu'), string][]) => h('div.tl-hint', null, ...items.filter(() => !touch).map(([k, t]) => h('span', null, h('span.tl-k', null, key(k)), t)));

  const root = h('div.tl-root.pe'); host.append(root);
  let scr: HTMLElement | null = null; let gen = 0; let closed = false;
  let screenNav: (n: NavIn) => void = () => {};
  const pool = () => T.ownedPool(char.cards, tl.won);
  const myDeck = () => T.validDeck(tl.deck, pool());
  const brass = () => Math.max(0, char.brass | 0);
  const setScreen = (el: HTMLElement, nav: (n: NavIn) => void) => { gen++; scr?.remove(); scr = el; root.append(el); screenNav = nav; root.classList.remove('tl-fast'); };

  // ------------------------------------------------------------ dialogs
  let dlg: { el: HTMLElement; btns: { label: string; fn: () => void }[]; els: HTMLElement[]; focus: number; back: number } | null = null;
  function closeDialog() { dlg?.el.remove(); dlg = null; }
  function dialog(title: string, titleCls: string, body: (Node | string | null)[], btns: { label: string; fn: () => void }[], back = btns.length - 1, focus = 0) {
    closeDialog();
    const els = btns.map((b, i) => h('div.tl-btn.pe', { onclick: (ev: Event) => { ev.stopPropagation(); pick(i); } }, b.label));
    const el = h('div.tl-veil.pe', { onclick: (ev: Event) => ev.stopPropagation() }, h('div.tl-dlg', null, h('div.tl-dt' + titleCls, null, title), h('div.tl-dbody', null, ...body), h('div.tl-dbtns', null, ...els)));
    root.append(el); dlg = { el, btns, els, focus, back }; paintDlg();
  }
  function paintDlg() { dlg?.els.forEach((e, i) => e.classList.toggle('tl-foc', i === dlg!.focus)); }
  function pick(i: number) { const d = dlg; if (!d) return; sfx(i === d.back && d.btns.length > 1 ? 'ui_back' : 'ui_ok'); closeDialog(); d.btns[i].fn(); }
  function dialogNav(n: NavIn) {
    const d = dlg!; if (n.left || n.up) { d.focus = (d.focus + d.btns.length - 1) % d.btns.length; sfx('ui_move'); paintDlg(); }
    else if (n.right || n.down) { d.focus = (d.focus + 1) % d.btns.length; sfx('ui_move'); paintDlg(); }
    else if (n.ok) pick(d.focus); else if (n.back) pick(d.back);
  }
  function showHelp(then: () => void = () => {}, label = 'GOT IT') {
    tl.help = 1; const sample = cardView(T.CARD.bosun, 'big');
    dialog('TIDELINES', '', [
      h('div', null, 'Lay two cards a round. Then the tide moves one lane and a bell rings there.'),
      h('div.tl-leg', null, sample.el, h('div.tl-legl', null,
        h('div', null, h('span.tl-n.tl-wet', null, '2'), 'WET — counts when the water arrives.'),
        h('div', null, h('span.tl-n.tl-dry', null, '4'), 'DRY — counts when the water leaves.'),
        h('div', null, h('span.tl-bell.tl-w0'), 'Higher total takes the bell.'))),
      h('div', null, 'Six bells: Channel, Flats, Teeth in — Teeth, Flats, Channel out. Most bells wins. Level? The last bell won decides.'),
    ], [{ label, fn: then }]);
  }

  // ------------------------------------------------------------ lobby
  function showLobby(focusOpp = -1) {
    const opps = T.OPPONENTS; const open = (i: number) => i === 0 || !!tl.beat[opps[i - 1].id];
    let row = 0, col = focusOpp >= 0 ? focusOpp : Math.max(0, opps.findIndex((o, i) => open(i) && !tl.beat[o.id])); let bcol = 0;
    const oppEls = opps.map((o, i) => {
      const p = PORTRAIT[o.id]; const prize = cardView(T.CARD[o.reward], 'med'); const beaten = tl.beat[o.id] | 0; const locked = !open(i);
      return h('div.tl-opp.pe' + (locked ? '.tl-lock' : ''), { onclick: () => { row = 0; col = i; paint(); go(); }, onmouseenter: () => { row = 0; col = i; paint(); } },
        h('div.tl-oport', null, artEl(p[0], p[1])), h('div.tl-oname', null, o.name), h('div.tl-oline', null, locked ? `Won't deal you in. Beat ${opps[i - 1].name} first.` : o.line),
        h('div.tl-ostake', null, `STAKE ${Math.min(o.stake, brass())} BRASS` + (beaten || tl.lost[o.id] ? ` · ${beaten}W ${tl.lost[o.id] | 0}L` : '')),
        h('div.tl-oprize', null, prize.el, h('div', null, beaten ? 'WON' : 'FIRST WIN', h('br'), beaten ? T.CARD[o.reward].name : `+${o.bonus} BRASS`, h('br'), beaten ? '' : '+ THIS CARD')));
    });
    const btns = [{ label: 'YOUR DECK', fn: () => showDeck() }, { label: 'HOW TO PLAY', fn: () => showHelp() }, { label: 'LEAVE THE TABLE', fn: () => close() }];
    const btnEls = btns.map((b, i) => h('div.tl-btn.pe', { onclick: () => { sfx('ui_ok'); b.fn(); }, onmouseenter: () => { row = 1; bcol = i; paint(); } }, b.label));
    const nCre = myDeck().filter((id) => T.CARD[id].tier > 0).length;
    const el = h('div.tl-scr', null,
      h('div.tl-head', null, h('div.tl-title', null, 'TIDELINES'), h('div.tl-idim', null, 'The tavern table. Pick a chair.'), h('div.tl-brass', null, `${brass()} BRASS`)),
      h('div.tl-opps', null, ...oppEls),
      h('div.tl-rowb', null, ...btnEls, h('div.tl-idim', { style: 'margin-left:auto' }, `Deck: ${nCre} of 12 from the wild or the table.`)),
      hint(['ok', 'sit'], ['back', 'leave']));
    function paint() { oppEls.forEach((e, i) => e.classList.toggle('tl-foc', row === 0 && i === col)); btnEls.forEach((e, i) => e.classList.toggle('tl-foc', row === 1 && i === bcol)); }
    function go() { if (!open(col)) { sfx('ui_error'); return; } sfx('ui_ok'); startMatch(opps[col]); }
    setScreen(el, (n) => {
      if (n.back) { sfx('ui_back'); close(); return; }
      if (n.up || n.down) { row = 1 - row; sfx('ui_move'); }
      else if (n.left || n.right) { const d = n.left ? -1 : 1; if (row === 0) col = (col + d + opps.length) % opps.length; else bcol = (bcol + d + btns.length) % btns.length; sfx('ui_move'); }
      else if (n.ok) { if (row === 0) go(); else { sfx('ui_ok'); btns[bcol].fn(); } return; }
      else if (n.alt) { showDeck(); return; } else if (n.menu) { showHelp(); return; }
      paint();
    });
    paint();
  }

  // ------------------------------------------------------------ deck
  function showDeck() {
    const all = pool(); const order = all.map((id, i) => ({ id, i })).sort((a, b) => T.CARD[b.id].tier - T.CARD[a.id].tier || T.CARD[b.id].rate - T.CARD[a.id].rate || a.i - b.i).map((x) => x.id);
    const inDeck: boolean[] = order.map(() => false); { const d = myDeck(); for (const id of d) { const k = order.findIndex((o, i) => o === id && !inDeck[i]); if (k >= 0) inDeck[k] = true; } }
    let f = 0; const COLS = 8; const count = () => inDeck.filter(Boolean).length;
    const views = order.map((id, i) => { const v = cardView(T.CARD[id], 'med'); v.el.onclick = () => { f = i; toggle(); }; v.el.onmouseenter = () => { f = i; paint(); }; return v; });
    const info = h('div.tl-info', { style: 'align-self:stretch;height:auto;width:auto;flex:1' }); const cnt = h('div.tl-dcount');
    const bAuto = h('div.tl-btn.pe', { onclick: () => auto() }, 'BEST TWELVE'), bDone = h('div.tl-btn.pe', { onclick: () => leave() }, 'DONE');
    const el = h('div.tl-scr', null,
      h('div.tl-head', null, h('div.tl-title', { style: 'font-size:calc(var(--u)*11)' }, 'YOUR DECK'), h('div.tl-idim', null, 'Twelve cards. Pick a card to swap it in or out.')),
      h('div.tl-deck', null, h('div.tl-grid', null, ...views.map((v) => v.el)), h('div.tl-dside', null, cnt, info, h('div.tl-rowb', null, bAuto, bDone))),
      hint(['ok', 'in / out'], ['alt', 'best twelve'], ['back', 'done']));
    function paint() {
      views.forEach((v, i) => { v.el.classList.toggle('tl-foc', i === f); v.el.classList.toggle('tl-in', inDeck[i]); v.el.classList.toggle('tl-out', !inDeck[i]); });
      setTxt(cnt, `${count()} / ${T.DECK_SIZE} IN DECK`, false); cnt.style.color = count() === T.DECK_SIZE ? '' : 'var(--red)';
      info.replaceChildren(...inspect(T.CARD[order[f]]), h('div.tl-idim', null, inDeck[f] ? 'In your deck.' : 'Not in your deck.'));
      views[f]?.el.scrollIntoView?.({ block: 'nearest' });
    }
    function toggle() { if (inDeck[f]) { inDeck[f] = false; sfx('ui_back'); } else if (count() >= T.DECK_SIZE) sfx('ui_error'); else { inDeck[f] = true; sfx('card_place'); } paint(); }
    function auto() { const d = T.autoDeck(all); inDeck.fill(false); for (const id of d) { const k = order.findIndex((o, i) => o === id && !inDeck[i]); if (k >= 0) inDeck[k] = true; } sfx('ui_ok'); paint(); }
    function leave() {
      // short of twelve: top up with the best of what is left out
      const rest = order.map((id, i) => ({ id, i })).filter((x) => !inDeck[x.i]).sort((a, b) => T.CARD[b.id].rate - T.CARD[a.id].rate);
      while (count() < T.DECK_SIZE && rest.length) inDeck[rest.shift()!.i] = true;
      const d = order.filter((_, i) => inDeck[i]); const best = T.autoDeck(all).slice().sort().join(); tl.deck = d.slice().sort().join() === best ? null : d;
      sfx('ui_back'); showLobby();
    }
    setScreen(el, (n) => {
      if (n.back) { leave(); return; } if (n.alt) { auto(); return; } if (n.ok) { toggle(); return; }
      const N = order.length; let nf = f;
      if (n.left) nf = f - 1; else if (n.right) nf = f + 1; else if (n.up) nf = f - COLS; else if (n.down) nf = Math.min(N - 1, f + COLS); else return;
      if (nf >= 0 && nf < N && nf !== f) { f = nf; sfx('ui_move'); paint(); }
    });
    paint();
  }
  function inspect(def: T.CardDef): HTMLElement[] {
    return [h('div.tl-iname', null, def.name),
      h('div.tl-inums', null, h('span.tl-n.tl-dry', null, String(def.dry)), 'DRY', h('span.tl-n.tl-wet', { style: 'margin-left:calc(var(--u)*3)' }, String(def.wet)), 'WET'),
      h('div.tl-irule', null, def.rule || 'No tricks. Just shows up.')];
  }

  // ------------------------------------------------------------ match
  function startMatch(opp: T.Opponent) {
    const stake = Math.min(opp.stake, brass()); const seed = (Math.random() * 0x7fffffff) | 0; const rnd = T.mulberry(seed ^ 0x51ed);
    const s = T.newMatch(myDeck(), opp.deck, seed, (Math.random() < 0.5 ? 0 : 1) as T.Side); const vs = T.clone(s);
    let busy = true, fast = false, mode: 'hand' | 'lane' | 'look' = 'hand', hf = 0, sel = -1, lane = 2, look = 0, hover = -1, ring = -1, ended = false;
    let waiter: (() => void) | null = null; let status: [string, string, string] = ['', '', ''];
    const cards = new Map<number, CardV>();
    // --- build
    const p = PORTRAIT[opp.id]; const ohand = h('div.tl-ohand');
    const scMe = h('b', null, '0'), scOp = h('b', null, '0');
    const ttCells = T.BELL_LANE.map((ln, r) => { const b = h('span.tl-bell'); return { cell: h('div.tl-tc' + (r >= 3 ? '.tl-ebb' : ''), null, b, LANE_SHORT[ln]), bell: b }; });
    const tt = h('div.tl-tt', null, ...ttCells.slice(0, 3).map((c) => c.cell), h('div.tl-tsep'), ...ttCells.slice(3).map((c) => c.cell));
    const bHelp = h('div.tl-btn.pe', { onclick: (e: Event) => { e.stopPropagation(); if (!busy) { sfx('ui_ok'); showHelp(); } } }, '?');
    const bLeave = h('div.tl-btn.pe', { onclick: (e: Event) => { e.stopPropagation(); askLeave(); } }, 'LEAVE');
    const top = h('div.tl-top', null,
      h('div.tl-who', null, h('div.tl-port', null, artEl(p[0], p[1])), h('div', null, h('div.tl-wname', null, opp.name), ohand)),
      h('div.tl-score', null, h('div.tl-sc.tl-me', null, 'YOU', scMe), tt, h('div.tl-sc.tl-op', null, 'THEM', scOp)),
      h('div.tl-tbtns', null, bHelp, bLeave));
    const lanes = [0, 1, 2].map((ln) => {
      const rows = [h('div.tl-row'), h('div.tl-row')]; const tot = [h('span', null, '0'), h('span', null, '0')];
      const bells = [h('span.tl-bell'), h('span.tl-bell')]; const st = h('div.tl-lst'); const x2 = h('div.tl-x2', { style: 'display:none' }, 'BELL ×2'); const slot = h('div.tl-slot');
      const mid = h('div.tl-mid', null, h('div.tl-bells', null, h('div.tl-bw', null, bells[0], 'WET'), h('div.tl-bw.tl-bd', null, bells[1], 'DRY')), h('div.tl-lname', null, h('b', null, T.LANE_NAMES[ln].toUpperCase()), st), h('div.tl-tot', null, tot[OPP], h('i'), tot[ME]), x2);
      const el = h(`div.tl-lane.tl-l${ln}.pe`, { onclick: (e: Event) => { if (!busy) e.stopPropagation(); clickLane(ln); }, onmouseenter: () => { if (!busy && mode === 'lane' && lane !== ln) { lane = ln; paint(); } } }, h('div.tl-water'), rows[OPP], mid, rows[ME]);
      return { el, rows, tot, bells, st, x2, slot, mid };
    });
    const board = h('div.tl-board', null, ...lanes.map((x) => x.el));
    const turnEl = h('div.tl-turn'), subEl = h('div.tl-sub'), pileEl = h('div.tl-pile'), pileBk = h('div.tl-bk'); const handEl = h('div.tl-hand'); const info = h('div.tl-info');
    const el = h('div.tl-scr', null, top, board,
      h('div.tl-bot', null, h('div.tl-side', null, turnEl, subEl, h('div.tl-pile', null, pileBk, pileEl), hint(['ok', 'lay'], ['alt', 'look'], ['menu', 'rules'])), handEl, info));
    el.onclick = () => { skip(); };

    // --- timing
    const my = gen + 1;
    const alive = () => gen === my && !closed;
    function wait(ms: number) { return new Promise<void>((res) => { const t = setTimeout(fin, fast ? ms * 0.08 : ms); function fin() { clearTimeout(t); if (waiter === fin) waiter = null; res(); } waiter = fin; }); }
    function skip() { if (!busy || ended) return false; fast = true; root.classList.add('tl-fast'); waiter?.(); return true; }
    function fx(at: HTMLElement | undefined, text: string, cls = '') { if (!at || !at.isConnected) return; const r = at.getBoundingClientRect(); const f = h('div.tl-fx' + cls, { style: `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px` }, text); root.append(f); setTimeout(() => f.remove(), 1000); }

    // --- drawing
    function cardFor(tok: number): CardV {
      let c = cards.get(tok); if (c) return c; const def = T.cardOfTok(vs, tok); c = cardView(def, 'mini'); cards.set(tok, c);
      c.el.onmouseenter = () => { hover = tok; if (!busy && mode === 'hand') { const i = vs.hand[ME].indexOf(tok); if (i >= 0) hf = i; } paintInfo(); paintHand(); };
      c.el.onmouseleave = () => { if (hover === tok) { hover = -1; paintInfo(); } };
      c.el.onclick = (e: Event) => { const i = s.hand[ME].indexOf(tok); if (i >= 0) { e.stopPropagation(); clickHand(tok); } else { hover = tok; paintInfo(); } };
      return c;
    }
    /** bring the DOM in line with the lagging view-state `vs`, sliding every card that changed place */
    function sync() {
      const first = new Map<HTMLElement, DOMRect>(); for (const c of cards.values()) if (c.el.isConnected) first.set(c.el, c.el.getBoundingClientRect());
      const fresh: [CardV, DOMRect, boolean][] = []; const seen = new Set<number>();
      const place = (parent: HTMLElement, tok: number, i: number) => {
        const isNew = !cards.has(tok); const c = cardFor(tok); seen.add(tok);
        if (isNew) { const mine = tok < T.DECK_SIZE; fresh.push([c, (mine ? pileBk : (ohand.lastElementChild as HTMLElement) ?? ohand).getBoundingClientRect(), !mine]); }
        if (parent.children[i] !== c.el) parent.insertBefore(c.el, parent.children[i] ?? null); return c;
      };
      for (let ln = 0; ln < 3; ln++) for (let side = 0; side < 2; side++) {
        const wet = T.nextWet(vs.round, ln); const row = lanes[ln].rows[side]; lanes[ln].slot.remove();
        T.laneUnits(vs, ln, side).forEach((u, i) => {
          const c = place(row, u.tok, i); c.el.className = `tl-card tl-mini tl-t${u.card.tier} pe` + (side === OPP ? ' tl-foe' : '');
          const act = wet ? c.wet : c.dry, oth = wet ? c.dry : c.wet; const base = wet ? u.card.wet : u.card.dry;
          act.className = `tl-n ${wet ? 'tl-wet' : 'tl-dry'} tl-act` + (u.shocked ? ' tl-zap' : u.val < base ? ' tl-dn' : u.val > base ? ' tl-up' : '');
          oth.className = `tl-n ${wet ? 'tl-dry' : 'tl-wet'}`; setTxt(act, String(u.val)); setTxt(oth, String(Math.max(0, (wet ? u.card.dry : u.card.wet) + u.mod)), false);
          c.tag.textContent = TAG[u.card.kw] ?? '';
        });
      }
      vs.hand[ME].forEach((tok, i) => { const c = place(handEl, tok, i); if (!c.el.classList.contains('tl-big')) c.el.className = `tl-card tl-big tl-t${c.def.tier} pe`; });
      for (const [tok, c] of cards) if (!seen.has(tok)) { c.el.remove(); cards.delete(tok); }
      // FLIP
      const moved: HTMLElement[] = [];
      const from = (e: HTMLElement, f: DOMRect) => { const t = e.getBoundingClientRect(); if (!t.width) return; const dx = f.left - t.left, dy = f.top - t.top; if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(f.width - t.width) < 0.5) return;
        e.style.transition = 'none'; e.style.transformOrigin = '0 0'; e.style.transform = `translate(${dx}px,${dy}px) scale(${f.width / t.width},${f.height / t.height})`; e.style.zIndex = '6'; moved.push(e); };
      for (const [e, f] of first) if (e.isConnected) { e.style.transform = ''; from(e, f); }
      for (const [c, f, flipIn] of fresh) { from(c.el, f); if (flipIn) { c.el.classList.add('tl-flipin'); setTimeout(() => c.el.classList.remove('tl-flipin'), 450); } }
      if (moved.length) { void root.offsetWidth; for (const e of moved) { e.style.transition = ''; e.style.transform = ''; } setTimeout(() => { for (const e of moved) e.style.zIndex = ''; }, 320); }
      paint();
    }
    function previewState(): T.State | null { if (busy || mode !== 'lane' || sel < 0 || s.L[lane * 2 + ME].length >= T.BERTHS) return null; const c = T.clone(s); return T.play(c, sel, lane, undefined, true) ? c : null; }
    function lookList(): number[] { const out: number[] = []; for (let ln = 0; ln < 3; ln++) for (const side of [OPP, ME]) for (const u of T.laneUnits(vs, ln, side)) out.push(u.tok); return out; }
    function paintHand() {
      const myTurn = !busy && !ended; handEl.classList.toggle('tl-wait', !myTurn);
      vs.hand[ME].forEach((tok, i) => { const c = cards.get(tok); if (!c) return; c.el.classList.toggle('tl-foc', myTurn && mode === 'hand' && i === hf); c.el.classList.toggle('tl-sel', myTurn && mode === 'lane' && tok === sel); });
    }
    function paintInfo() {
      let tok = -1; if (!busy && mode === 'look') tok = lookList()[look] ?? -1; else if (hover >= 0 && cards.has(hover)) tok = hover; else if (!busy && mode === 'lane') tok = sel; else if (!busy) tok = vs.hand[ME][hf] ?? -1;
      if (tok >= 0) { const def = T.cardOfTok(vs, tok); const onBoard = !vs.hand[ME].includes(tok);
        const kids = inspect(def); if (onBoard) kids.push(h('div.tl-idim', null, isMine(tok) ? 'On your side.' : 'On their side.')); info.replaceChildren(...kids); }
      else info.replaceChildren(h('div.tl-iname', null, opp.name), h('div.tl-idim', null, opp.line), h('div.tl-idim', null, stake ? `${stake} brass on the table.` : 'Playing for the honour of it.'));
    }
    function isMine(tok: number) { for (let ln = 0; ln < 3; ln++) if (T.laneUnits(vs, ln, ME).some((u) => u.tok === tok)) return true; return vs.hand[ME].includes(tok); }
    function paint() {
      const round = Math.min(vs.round, T.ROUNDS); const pv = previewState(); const src = pv ?? vs; const level = T.tideLevel(ring >= 0 ? ring + 1 : round);
      const myTurn = !busy && !ended; const lk = !busy && mode === 'look' ? lookList()[look] : -1;
      for (let ln = 0; ln < 3; ln++) {
        const L = lanes[ln]; const nb = T.nextBell(round, ln); const wet = T.nextWet(round, ln); const now = nb === round && ring < 0;
        L.el.classList.toggle('tl-wet', ln >= 3 - level); L.el.classList.toggle('tl-near', now && wet && ln < 3 - level); L.el.classList.toggle('tl-dead', nb < 0 && ring < 0);
        L.el.classList.toggle('tl-foc', myTurn && mode === 'lane' && lane === ln); L.el.classList.toggle('tl-ok', myTurn && mode === 'lane' && s.L[ln * 2 + ME].length < T.BERTHS);
        L.el.classList.toggle('tl-ring', ring >= 0 && T.BELL_LANE[ring] === ln);
        const a = T.sideTotal(src, ln, ME, wet), b = T.sideTotal(src, ln, OPP, wet), a0 = T.sideTotal(vs, ln, ME, wet), b0 = T.sideTotal(vs, ln, OPP, wet);
        setTxt(L.tot[ME], String(a)); setTxt(L.tot[OPP], String(b));
        L.tot[ME].classList.toggle('tl-lead', a > b); L.tot[ME].classList.toggle('tl-pv', !!pv && a !== a0); L.tot[OPP].classList.toggle('tl-lead', b > a); L.tot[OPP].classList.toggle('tl-pv', !!pv && b !== b0);
        const away = nb - round; L.st.className = 'tl-lst' + (nb < 0 ? '' : wet ? ' tl-swet' : ' tl-sdry') + (away === 0 ? ' tl-snow' : '');
        setTxt(L.st, nb < 0 ? 'NO BELLS LEFT' : `${wet ? 'WET' : 'DRY'} BELL · ${away === 0 ? 'THIS ROUND' : away === 1 ? 'NEXT ROUND' : 'IN ' + away}`, false);
        [2 - ln, 3 + ln].forEach((r, k) => { const res = vs.res[r]; L.bells[k].className = 'tl-bell' + (res === ME ? ' tl-w0' : res === OPP ? ' tl-w1' : res === -1 ? ' tl-wt' : r === round ? ' tl-next' : ''); });
        L.x2.style.display = src.dbl[ln] ? '' : 'none';
        const showSlot = myTurn && mode === 'lane' && lane === ln && s.L[ln * 2 + ME].length < T.BERTHS; if (showSlot) { if (L.slot.parentElement !== L.rows[ME]) L.rows[ME].append(L.slot); } else L.slot.remove();
      }
      ttCells.forEach((c, r) => { const res = vs.res[r]; c.bell.className = 'tl-bell' + (res === ME ? ' tl-w0' : res === OPP ? ' tl-w1' : res === -1 ? ' tl-wt' : ''); c.cell.classList.toggle('tl-cur', r === round); });
      setTxt(scMe, String(vs.bells[ME])); setTxt(scOp, String(vs.bells[OPP]));
      const n = vs.hand[OPP].length; while (ohand.children.length > n) ohand.lastElementChild!.remove(); while (ohand.children.length < n) ohand.append(h('div.tl-bk'));
      setTxt(pileEl, `${vs.deck[ME].length} to draw`, false); pileBk.style.visibility = vs.deck[ME].length ? '' : 'hidden';
      turnEl.className = 'tl-turn' + status[2]; setTxt(turnEl, status[0], false); setTxt(subEl, status[1], false);
      for (const [tok, c] of cards) if (!c.el.classList.contains('tl-big')) c.el.classList.toggle('tl-foc', tok === lk);
      bHelp.classList.toggle('tl-dis', busy);
      paintHand(); paintInfo();
    }

    // --- flow
    async function animate(log: T.Ev[]) {
      for (const e of log) {
        if (!alive()) return;
        switch (e.t) {
          case 'play': T.applyEv(vs, e); sfx(e.side === ME ? 'card_place' : 'card_flip'); sync(); await wait(e.side === ME ? 300 : 520); break;
          case 'mod': T.applyEv(vs, e); sync(); fx(cards.get(e.tok)?.el, String(e.d), '.tl-bad'); await wait(280); break;
          case 'move': fx(cards.get(e.tok)?.el, { lure: 'LURED', shove: 'SHOVED', drift: 'DRIFTS IN', ferry: 'ROWS ON' }[e.why], e.why === 'drift' || e.why === 'ferry' ? '.tl-sea' : '.tl-bad'); T.applyEv(vs, e); sfx('card_place'); sync(); await wait(480); break;
          case 'gone': { const c = cards.get(e.tok); if (c && c.el.isConnected) { const r = c.el.getBoundingClientRect(); const gh = c.el.cloneNode(true) as HTMLElement; gh.classList.add('tl-ghost'); gh.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; root.append(gh); setTimeout(() => gh.remove(), 620); fx(c.el, 'DRAGGED UNDER', '.tl-bad'); }
            T.applyEv(vs, e); sfx('card_flip'); sync(); await wait(480); break; }
          case 'steal': fx(cards.get(e.tok)?.el, 'SALVAGED', '.tl-bad'); T.applyEv(vs, e); sfx('coin'); sync(); await wait(480); break;
          case 'dbl': T.applyEv(vs, e); paint(); fx(lanes[e.lane].mid, 'THIS BELL COUNTS DOUBLE'); await wait(380); break;
          case 'draw': T.applyEv(vs, e); sync(); if (e.side === ME) await wait(140); break;
          case 'bell': {
            ring = e.r; status = ['THE BELL', `${e.wet ? 'The water reaches' : 'The water leaves'} ${T.LANE_NAMES[e.lane]}.`, ' tl-bellc']; paint(); sfx('ui_move'); await wait(950); if (!alive()) return;
            lanes[e.lane].tot.forEach((t) => { t.classList.remove('tl-pop'); void t.offsetWidth; t.classList.add('tl-pop'); }); await wait(300); if (!alive()) return;
            T.applyEv(vs, e); paint(); const two = e.pts > 1 ? '.tl-big2' : '';
            if (e.winner === ME) { fx(lanes[e.lane].mid, e.pts > 1 ? 'TWO BELLS — YOURS' : 'YOURS', '.tl-big2'); sfx('coin'); }
            else if (e.winner === OPP) { fx(lanes[e.lane].mid, e.pts > 1 ? 'TWO BELLS — THEIRS' : 'THEIRS', '.tl-bad.tl-big2'); sfx('ui_back'); }
            else { fx(lanes[e.lane].mid, 'LEVEL — NO ONE\'S', two); sfx('ui_move'); }
            await wait(800); break; }
          case 'round': T.applyEv(vs, e); ring = -1; sync(); await wait(200); break;
          case 'end': break;
        }
      }
    }
    function prompt() {
      const left = 2 - [0, 1, 2, 3].slice(0, s.step).filter((k) => ((k === 0 || k === 2) ? s.lead : 1 - s.lead) === ME).length;
      status = mode === 'lane' ? ['WHERE?', 'Pick a lane.', ''] : mode === 'look' ? ['LOOKING', 'Any button to return.', ''] : ['YOUR LAY', left > 1 ? 'Two cards to lay this round.' : 'One more card this round.', ''];
    }
    async function loop() {
      while (alive() && !T.over(s)) {
        if (T.turnOf(s) === ME) { busy = false; fast = false; root.classList.remove('tl-fast'); mode = 'hand'; sel = -1; hf = Math.min(hf, s.hand[ME].length - 1); if (hf < 0) hf = 0; prompt(); paint(); return; }
        busy = true; status = [`${opp.name.toUpperCase()}`, 'is choosing…', ' tl-them']; paint();
        await wait(520); if (!alive()) return;
        const m = T.chooseMove(s, opp.ai, rnd); if (!m) break; const log: T.Ev[] = []; T.play(s, m.tok, m.lane, log); await animate(log);
      }
      if (alive()) finish(false);
    }
    async function lay(tok: number, ln: number) {
      if (busy || s.L[ln * 2 + ME].length >= T.BERTHS || !s.hand[ME].includes(tok)) { sfx('ui_error'); return; }
      busy = true; sel = -1; mode = 'hand'; hover = -1; const log: T.Ev[] = []; T.play(s, tok, ln, log); status = ['', '', '']; await animate(log); if (alive()) loop();
    }
    function defaultLane(): number { const r = s.round; const want = T.BELL_LANE[r]; if (s.L[want * 2 + ME].length < T.BERTHS) return want; for (let ln = 2; ln >= 0; ln--) if (s.L[ln * 2 + ME].length < T.BERTHS && T.laneLive(r, ln)) return ln; for (let ln = 2; ln >= 0; ln--) if (s.L[ln * 2 + ME].length < T.BERTHS) return ln; return 0; }
    function clickHand(tok: number) { if (busy) { skip(); return; } if (mode === 'lane' && sel === tok) { mode = 'hand'; sel = -1; sfx('ui_back'); } else { const keep = mode === 'lane'; mode = 'lane'; sel = tok; hf = s.hand[ME].indexOf(tok); if (!keep) lane = defaultLane(); sfx('ui_ok'); } prompt(); paint(); }
    function clickLane(ln: number) { if (busy) return; if (mode === 'lane' && sel >= 0) lay(sel, ln); }
    function askLeave() {
      if (ended) return; if (busy) skip();
      dialog('LEAVE THE TABLE?', '', [h('div.tl-center', null, stake ? `Walk away now and ${opp.name} keeps your ${stake} brass.` : `${opp.name} shrugs.`)], [{ label: 'STAY', fn: () => {} }, { label: 'WALK AWAY', fn: () => finish(true) }], 0, 0);
    }
    function finish(forfeit: boolean) {
      if (ended) return; ended = true; busy = true; gen++;
      const w = forfeit ? OPP : T.winnerOf(s); const won = w === ME, lost = w === OPP; let first = false; const body: (Node | null)[] = [];
      if (won) {
        char.cardWins = (char.cardWins | 0) + 1; char.brass = (char.brass | 0) + stake; first = !tl.beat[opp.id]; tl.beat[opp.id] = (tl.beat[opp.id] | 0) + 1;
        body.push(h('div.tl-center', null, `Bells ${s.bells[ME]} – ${s.bells[OPP]}.` + (stake ? `  +${stake} brass.` : '')));
        if (first) { char.brass += opp.bonus; if (!tl.won.includes(opp.reward)) tl.won.push(opp.reward); const prize = cardView(T.CARD[opp.reward], 'big'); prize.el.classList.add('tl-flipin');
          body.push(h('div.tl-prize', null, prize.el, h('div', null, h('div', null, `${opp.name} slides a card across the table.`), h('div.gold', { style: 'margin-top:calc(var(--u)*2)' }, `+${opp.bonus} brass`)))); }
      } else if (lost) { char.brass = Math.max(0, (char.brass | 0) - stake); tl.lost[opp.id] = (tl.lost[opp.id] | 0) + 1; body.push(h('div.tl-center', null, forfeit ? `You leave ${stake ? stake + ' brass' : 'nothing'} on the table.` : `Bells ${s.bells[ME]} – ${s.bells[OPP]}.` + (stake ? `  −${stake} brass.` : ''))); }
      else body.push(h('div.tl-center', null, `Bells ${s.bells[ME]} – ${s.bells[OPP]}. Nobody pays.`));
      sfx(won ? 'card_win' : lost ? 'card_lose' : 'ui_move'); if (won && (stake || first)) setTimeout(() => sfx('coin'), 350);
      if (forfeit) { showLobby(T.OPPONENTS.indexOf(opp)); return; }
      dialog(won ? 'THE TIDE IS YOURS' : lost ? 'SWEPT OUT' : 'SLACK WATER', lost ? '.tl-lose' : '', body, [{ label: 'AGAIN', fn: () => startMatch(opp) }, { label: 'THE TABLE', fn: () => showLobby(T.OPPONENTS.indexOf(opp)) }], 1, won && first ? 1 : 0);
    }

    setScreen(el, (n) => {
      if (ended) return;
      if (busy) { if (n.ok) skip(); else if (n.back) askLeave(); return; }
      if (n.menu || n.map) { sfx('ui_ok'); showHelp(); return; }
      const hand = s.hand[ME];
      if (mode === 'look') {
        const list = lookList(); if (n.left) look = (look + list.length - 1) % list.length; else if (n.right) look = (look + 1) % list.length;
        else if (n.up || n.down) { const cur = list[look]; let cl = 0, cs = OPP; for (let ln = 0; ln < 3; ln++) for (const side of [OPP, ME]) if (T.laneUnits(vs, ln, side).some((u) => u.tok === cur)) { cl = ln; cs = side; } const other = T.laneUnits(vs, cl, 1 - cs)[0]; if (other) look = list.indexOf(other.tok); }
        else if (n.ok || n.back || n.alt) { mode = 'hand'; sfx('ui_back'); } else return;
        if (mode === 'look') sfx('ui_move'); prompt(); paint(); return;
      }
      if (n.alt) { if (lookList().length) { mode = 'look'; sel = -1; look = Math.min(look, lookList().length - 1); sfx('ui_ok'); prompt(); paint(); } else sfx('ui_error'); return; }
      if (mode === 'hand') {
        if (n.left) { hf = (hf + hand.length - 1) % hand.length; sfx('ui_move'); } else if (n.right) { hf = (hf + 1) % hand.length; sfx('ui_move'); }
        else if (n.ok || n.up) { sel = hand[hf]; mode = 'lane'; lane = defaultLane(); sfx('ui_ok'); } else if (n.back) { askLeave(); return; } else return;
      } else {
        if (n.left) { lane = (lane + 2) % 3; sfx('ui_move'); } else if (n.right) { lane = (lane + 1) % 3; sfx('ui_move'); }
        else if (n.ok) { lay(sel, lane); return; } else if (n.back || n.down) { mode = 'hand'; sel = -1; sfx('ui_back'); } else return;
      }
      prompt(); paint();
    });
    sync();
    const begin = () => { if (alive()) loop(); };
    status = [s.lead === ME ? 'YOU LEAD' : `${opp.name.toUpperCase()} LEADS`, 'The tide is out.', s.lead === ME ? '' : ' tl-them']; paint();
    if (!tl.help) showHelp(begin, 'DEAL'); else begin();
  }

  // ------------------------------------------------------------ open / close
  function close() { if (closed) return; closed = true; gen++; closeDialog(); root.remove(); delete (window as any).__cardsNav; done(); }
  (window as any).__cardsNav = (n: NavIn) => { if (closed || !n) return; if (!(n.up || n.down || n.left || n.right || n.ok || n.back || n.menu || n.map || n.alt)) return; if (dlg) dialogNav(n); else screenNav(n); };
  showLobby();
}
