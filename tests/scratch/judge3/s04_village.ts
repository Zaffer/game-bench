// Session 4: continue, kindle the roadside waylamp properly, walk into the village, talk to everyone, read the leads.
import { open, brief } from './lib';
import { Bot } from './bot';
const j = await open({ query: 'agent=1' });
const b = new Bot(j, '04');
console.log('title', (await j.ui()).focused);
await b.ui(['confirm']);
let o = await b.adv(500);
console.log('CONTINUE ->', brief(o));
await b.shot('continue');
const taken = new Map<string, Set<number>>();
b.chooser = (d) => {
  const labels = d.choices.map((c: any) => typeof c === 'string' ? c : (c.text ?? c.label)); const key = (d.speaker ?? '') + labels.join('|');
  const t = taken.get(key) ?? new Set<number>(); taken.set(key, t);
  for (let i = 0; i < labels.length - 1; i++) if (!t.has(i)) { t.add(i); return i; }
  return labels.length - 1;
};
const useEntity = (e: any, label: string, hold = 0) => b.use(e.id, label, hold);
// 1. waylamp
let r = await b.goTo(141.5, 113.5, { tol: 2.5 });
o = r.o; let lamp = (o.entities ?? []).find((e: any) => e.def === 'waylamp');
console.log('near lamp', brief(o).slice(0, 400));
if (lamp) { o = await useEntity(lamp, 'waylamp', 2600); await b.adv(800); await b.shot('lamp_kindled'); console.log('after kindle', brief(await b.obs()).slice(0, 500), '\n  ui:', (await j.ui()).text.slice(0, 500)); }
o = await b.talk();
o = await b.adv(1500); o = await b.obs();
lamp = (o.entities ?? []).find((e: any) => e.def === 'waylamp');
if (lamp) { o = await useEntity(lamp, 'waylamp(rest)'); await b.adv(600); const u = await j.ui(); console.log('LAMP SCREEN', JSON.stringify(u).slice(0, 1800)); await b.shot('lamp_screen');
  o = await b.obs();
  if (o.phase === 'dialog') { console.log('lamp dialog', JSON.stringify(o.dialog)); }
  // browse the menu
  for (let i = 0; i < 6; i++) { await b.ui(['down']); const u2 = await j.ui(); console.log('  lamp focus', u2.focused); }
  for (let i = 0; i < 5 && (await b.obs()).phase !== 'playing'; i++) { await b.ui(['cancel']); await b.adv(300); }
}
// 2. to the village
for (const [x, y] of [[146, 124], [150, 134]] as const) { r = await b.goTo(x, y, { tol: 2 }); console.log('wp', x, y, r.reached, brief(r.o).slice(0, 260)); }
await b.shot('village_arrive');
// 3. talk to everyone we can see, walking a loop through the village
const talked = new Set<number>(); let ds = 0;
async function talkAll() {
  for (let k = 0; k < 12; k++) {
    let o = await b.obs(); if (o.phase !== 'playing') { o = await b.talk(); if (o.phase !== 'playing') { console.log('  non-playing phase', o.phase, (await j.ui()).text.slice(0, 600)); await b.shot('screen' + (ds++)); for (let i = 0; i < 4 && (await b.obs()).phase !== 'playing'; i++) { await b.ui(['cancel']); await b.adv(300); } } continue; }
    const npc = (o.entities ?? []).filter((e: any) => e.kind === 'npc' && !talked.has(e.id) && e.dist < 13).sort((a: any, c: any) => a.dist - c.dist)[0];
    if (!npc) return;
    talked.add(npc.id); console.log(`TALK TO ${npc.def} (dist ${npc.dist})`);
    o = await useEntity(npc, npc.def); await b.adv(300);
    o = await b.obs(); if (o.phase === 'dialog' && ds < 12) await b.shot('dialog' + (ds++));
    o = await b.talk(80);
    if (o.phase !== 'playing') { console.log('  after talk phase', o.phase, JSON.stringify(await j.ui()).slice(0, 1200)); await b.shot('screen' + (ds++)); for (let i = 0; i < 5 && (await b.obs()).phase !== 'playing'; i++) { await b.ui(['cancel']); await b.adv(300); } }
    console.log('  objective now:', (await b.obs()).objective);
  }
}
await talkAll();
for (const [x, y] of [[145, 135], [140, 134], [143, 140], [148, 142], [140, 128]] as const) { r = await b.goTo(x, y, { tol: 2, maxSteps: 40 }); console.log('wp', x, y, r.reached, brief(r.o).slice(0, 400)); await talkAll(); }
o = await b.obs(); console.log('VILLAGE END', brief(o)); await b.shot('village_end');
// journal leads
await b.act({ press: ['Journal'] }, 300); let u = await j.ui(); console.log('LEADS', u.text); await b.shot('leads');
for (let i = 0; i < 4; i++) { await b.ui(['down']); u = await j.ui(); console.log(' lead focus:', u.focused, '\n   ', u.text.slice(u.text.indexOf('LEAD'), u.text.indexOf('Z Prev page', 200))); }
await b.ui(['tabR']); await b.adv(200); await b.shot('map');
await b.ui(['cancel']); await b.adv(300);
console.log('dmgTaken', b.dmgTaken, 'deaths', b.deaths);
await j.close();
