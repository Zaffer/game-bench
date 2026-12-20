// Session 1: title screen and the first minutes, as a human: real keys, real time, no agent query.
import { open, brief } from './lib';
const j = await open({});
await j.sleep(1500);
await j.shot('01_title');
console.log('UI', JSON.stringify(await j.ui()));
console.log('OBS', JSON.stringify(await j.obs()).slice(0, 1500));
console.log('help', await j.ev('String(window.gloamwick.help && window.gloamwick.help())'));
// look around the title menu
for (let i = 0; i < 6; i++) { await j.tap('ArrowDown'); await j.sleep(150); console.log('title focus', JSON.stringify(await j.ui()).slice(0, 400)); }
await j.shot('01_title_down');
for (let i = 0; i < 6; i++) { await j.tap('ArrowUp'); await j.sleep(100); }
await j.tap('Enter'); await j.sleep(1500);
await j.shot('01_after_enter');
console.log('after enter UI', JSON.stringify(await j.ui()).slice(0, 800));
for (let i = 0; i < 12; i++) {
  const o = await j.obs();
  console.log(i, brief(o).slice(0, 900));
  if (o.phase === 'playing') break;
  await j.sleep(1200);
  await j.shot('01_intro_' + i);
  await j.tap('Enter'); await j.sleep(900);
}
await j.shot('01_playing_start');
console.log('FULL OBS', JSON.stringify(await j.obs(), null, 0).slice(0, 4000));
await j.close();
