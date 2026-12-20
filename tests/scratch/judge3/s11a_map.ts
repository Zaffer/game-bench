import { open, brief } from './lib';
import { Bot } from './bot';
const j = await open({ query: 'agent=1' });
const b = new Bot(j, '11a');
console.log('title:', (await j.ui()).focused);
await b.ui(['confirm']); let o = await b.adv(500);
console.log('CONTINUE ->', brief(o).slice(0, 600)); await b.shot('where');
await b.act({ press: ['Journal'] }, 300);
for (let i = 0; i < 8 && !/Not yet walked/.test((await j.ui()).text); i++) { await b.ui(['tabR']); await b.adv(150); }
await b.shot('map'); await b.ui(['confirm']); await b.adv(200); await b.shot('map_zoom');
for (let i = 0; i < 8 && !/WHAT I KNOW/.test((await j.ui()).text); i++) { await b.ui(['tabL']); await b.adv(150); }
let u = await j.ui(); console.log('LEAD:', u.focused, u.text.slice(u.text.indexOf('WHAT I KNOW'), u.text.indexOf('Z Prev page', 300)));
await j.close();
