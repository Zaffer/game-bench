// Calm activities: resting & travel, cooking, shops, smithing, stash, bounties, fishing.
import { G } from './state.js';
import { el, rand, randInt, chance, pick, rng, clamp, fmtNum, dist } from './util.js';
import { panel, toast, banner, ic, tipFor, itemCell, confirmBox, closeTop, refreshMenu } from './ui.js';
import { ITEMS, RECIPES, FISH_TABLE, RARITY, SPAWNS, MON, WEAPONS, xpToNext } from './data.js';
import { makeItem, rollItem, giveItem, addMat, hasMats, takeMats, sellValue, itemTitle, itemScore, randomLegend } from './items.js';
import { sfx, stinger, music } from './snd.js';
import { questEvent, isActive, stepOf } from './quests.js';
import { resetSpawns } from './monsters.js';
import { restPets } from './pets.js';
import { BIOMES } from './world.js';
import { burst } from './combat.js';
import { R } from './render.js';

const needsText = (needs) => Object.keys(needs).map((k) => `${needs[k]}× ${ITEMS[k].name}`).join(', ');
const goldRow = () => el('span', { class: 'gold' }, ic('coin'), ' ' + fmtNum(G.player.gold));

export function doRest(camp, untilNight) {
  const p = G.player;
  p.hp = p.maxHp; p.mp = p.maxMp; p.sta = p.maxSta; p.flask = p.flaskMax; p.st = {};
  restPets();
  if (G.coopRest) G.coopRest();
  if (untilNight === true) G.dayTime = 0.82; else if (untilNight === false) G.dayTime = 0.27;
  else G.dayTime = (G.dayTime + 0.04) % 1;
  for (const e of G.ents) if (e.isMon) e.gone = true;
  for (const s of G.map.spawns) s.ent = null;
  resetSpawns(G.map);
  G.respawnId = camp.id;
  G.shopStock = null;
  if (camp.id === 'stead' && G.steadRested) G.steadRested();
  R.fade = 1; R.fadeTarget = 0;
  sfx('campfire'); sfx('heal');
  burst(p.x, p.y, 10, ['#f8c96a', '#6cc56a'], 20, 3, { up: 50 });
  toast('You rest. Life, mana and flask restored.', 'quest', 'flask');
  G.hint('flask');
  G.save();
}

export function initActivities() {
  G.openRest = (camp) => {
    if (G.steadSiege) { toast('No rest while the Gloam is at the gate.', 'warn'); return; }
    const w = G.maps.world;
    panel({ title: camp.name, cls: 'mid', icon: 'camp', build: (b, api) => {
      const camps = w.inter.filter((i) => i.kind === 'campfire' && i.lit && i !== camp).sort((a, c) => (c.id === 'stead') - (a.id === 'stead')); // home first
      const left = el('div', { class: 'col' }, el('h3', {}, 'Rest'),
        el('button', { class: 'btn gold', 'data-k': 'rest', 'data-autofocus': true, onclick: () => { api.close(); doRest(camp); } }, 'Rest a while'),
        el('button', { class: 'btn', 'data-k': 'restn', onclick: () => { api.close(); doRest(camp, true); } }, 'Rest until nightfall ☾'),
        el('button', { class: 'btn', 'data-k': 'restd', onclick: () => { api.close(); doRest(camp, false); } }, 'Rest until dawn ☀'),
        el('button', { class: 'btn', 'data-k': 'cook', onclick: () => { G.openCook(); } }, 'Cook at the fire'),
        camp.id === 'stead' ? null : el('div', { class: 'box dim', style: { fontSize: '0.82rem' } }, 'Resting restores you and refills your flask. The wilds stir again while you sleep — monsters return. If you fall, you wake at the last waystone you rested at.'));
      const list = el('div', { class: 'list scroll' });
      for (const c of camps) list.append(el('button', { class: 'li', 'data-k': 'tr_' + c.id, onclick: () => { api.close(); sfx('portal'); G.enterMap(w, c.x + 1.2, c.y + 1.2); G.respawnId = c.id; G.save(); } }, ic('camp'), el('div', { class: 'grow' }, c.name, el('small', {}, BIOMES[w.biomeAt(c.x, c.y)].name))));
      if (!camps.length) list.append(el('div', { class: 'dim' }, 'No other waystones kindled yet. Find them in the wilds.'));
      if (camp.id === 'stead' && G.steadRestPanel) G.steadRestPanel(left, api);
      b.append(el('div', { class: 'cols' }, left, el('div', { class: 'col' }, el('h3', {}, 'Travel'), list)));
    } });
  };

  G.openCook = () => {
    panel({ title: 'Cooking', cls: 'mid', icon: 'stew', build: (b, api) => {
      const p = G.player;
      const list = el('div', { class: 'list scroll' });
      for (const r of RECIPES) {
        if (r.id === 'feast' && !G.quests.s_cook) continue;
        const it = ITEMS[r.id], ok = hasMats(r.needs);
        list.append(el('button', { class: 'li', 'data-k': 'ck_' + r.id, disabled: !ok, onclick: () => { takeMats(r.needs); addMat(r.id, 1, true); sfx('cook'); toast('Cooked ' + it.name + '.', 'loot', it.icon); questEvent('cook', { id: r.id }); p.gainXp(Math.round(4 + p.level * 2)); api.refresh(); } }, ic(it.icon), el('div', { class: 'grow' }, it.name + (p.mats[r.id] ? ` (have ${p.mats[r.id]})` : ''), el('small', {}, it.desc), el('small', { class: ok ? 'good' : 'bad' }, 'Needs ' + needsText(r.needs)))));
      }
      const foods = el('div', { class: 'list scroll' });
      for (const id in p.mats) if (p.mats[id] > 0 && ITEMS[id] && ITEMS[id].kind === 'food') foods.append(el('button', { class: 'li', 'data-k': 'eat_' + id, onclick: () => { p.mats[id]--; p.addBuff(ITEMS[id].buff); sfx('potion'); toast('You eat the ' + ITEMS[id].name + '.', 'info', ITEMS[id].icon); api.refresh(); } }, ic(ITEMS[id].icon), el('div', { class: 'grow' }, `Eat ${ITEMS[id].name}`), el('span', { class: 'r' }, '×' + p.mats[id])));
      const eating = p.buffs.find((x) => x.id === 'food');
      b.append(el('div', { class: 'cols' },
        el('div', { class: 'col' }, el('div', { class: 'dim', style: { fontSize: '0.85rem' } }, 'Food grants a long-lasting boon. Only one meal is active at a time.'), list),
        el('div', { class: 'col fix' }, el('h3', {}, 'In your pack'), foods.children.length ? foods : el('div', { class: 'dim' }, 'No food yet. Cook something.'), eating ? el('div', { class: 'box dim', style: { fontSize: '0.82rem' } }, `Active: ${eating.name} (${Math.ceil(eating.t / 60)} min left)`) : null)));
    } });
  };

  // ---- shops
  function stock(kind) {
    const p = G.player;
    G.shopStock = G.shopStock || {};
    if (G.shopStock[kind]) return G.shopStock[kind];
    const L = p.level;
    let items = [];
    if (kind === 'smith') { for (const base of ['sword', 'greatsword', 'axe', 'dagger', 'spear', 'hammer', 'bow', 'staff']) items.push(makeItem({ slot: 'weapon', base, ilvl: L, rarity: chance(0.3) ? 1 : 0 })); for (const slot of ['helm', 'armor', 'boots']) items.push(makeItem({ slot, ilvl: L, rarity: chance(0.4) ? 1 : 0 })); }
    else if (kind === 'merchant') { for (let i = 0; i < 5; i++) items.push(rollItem(L, { slot: pick(['ring', 'charm', 'helm', 'boots', 'armor', 'weapon']), minRarity: 1, bonus: 0.35 })); }
    return (G.shopStock[kind] = items);
  }
  const buyPrice = (it) => Math.round(sellValue(it) * 4.5);
  G.openShop = (kind) => {
    const p = G.player;
    const titles = { merchant: 'Sil\'s Curiosities', smith: 'Brann\'s Forge', cook: 'Hesta\'s Kitchen', sell: 'Sell', shards: 'Rift Shard Exchange' };
    panel({ title: titles[kind], cls: 'mid', icon: 'coin', build: (b, api) => {
      const detail = el('div', { class: 'box', style: { minHeight: '6rem' } }, el('div', { class: 'dim' }, 'Select an item.'));
      const show = (it) => { detail.textContent = ''; detail.append(tipFor(it, p.eq[it.slot])); };
      const list = el('div', { class: 'list scroll' });
      const buyMat = (id, price, desc) => list.append(el('button', { class: 'li', 'data-k': 'bm_' + id, disabled: p.gold < price, onclick: () => { if (p.spend(price)) { addMat(id, 1); sfx('gold'); api.refresh(); } }, onfocus: () => { detail.textContent = ''; detail.append(el('div', { class: 'tip' }, el('div', { class: 'nm' }, ITEMS[id].name), el('div', {}, ITEMS[id].desc))); } }, ic(ITEMS[id].icon), el('div', { class: 'grow' }, ITEMS[id].name, el('small', {}, desc || ITEMS[id].desc)), el('span', { class: 'r gold' }, price + 'g')));
      if (kind === 'merchant') {
        buyMat('charm', 45); buyMat('treat', 35); buyMat('packCard', 60);
        if (G.flags.camp_stead) { list.append(el('h3', { style: { marginTop: '0.4rem' } }, 'For your Hearthstead')); buyMat('seed_sunroot', 6); buyMat('seed_wheat', 9); buyMat('seed_glow', 10); buyMat('seed_spore', 12); buyMat('seed_melon', 28); buyMat('wood', 5); buyMat('stone', 5); }
        const crate = 40 + p.level * 18;
        list.append(el('button', { class: 'li', 'data-k': 'crate', disabled: p.gold < crate || p.inv.length >= p.bagSize, onclick: () => { if (p.spend(crate)) { const it = rollItem(p.level, { minRarity: 1, bonus: 0.5, mf: p.stats.mf }); giveItem(it); show(it); api.refresh(); } } }, ic('bag'), el('div', { class: 'grow' }, 'Sealed Crate', el('small', {}, 'A mystery item, magic or better. Sil is not sure what is inside either.')), el('span', { class: 'r gold' }, crate + 'g')));
      }
      if (kind === 'cook') { buyMat('stew', 30); buyMat('tea', 30); buyMat('pie', 40); buyMat('skewer', 30); }
      if (kind === 'merchant' || kind === 'smith') {
        list.append(el('h3', { style: { marginTop: '0.4rem' } }, 'Wares (restock when you rest)'));
        for (const it of stock(kind)) { const pr = buyPrice(it); list.append(el('button', { class: 'li', 'data-k': it.uid, disabled: p.gold < pr || p.inv.length >= p.bagSize, onclick: () => { if (p.spend(pr)) { const s = G.shopStock[kind]; s.splice(s.indexOf(it), 1); giveItem(it); sfx('gold'); api.refresh(); } }, onfocus: () => show(it), onmouseenter: () => show(it) }, ic(it.icon), el('div', { class: 'grow c' + it.rarity }, itemTitle(it), el('small', {}, `Lv ${it.ilvl} ${RARITY[it.rarity].name}`)), el('span', { class: 'r gold' }, pr + 'g'))); }
      }
      if (kind === 'sell') {
        const junk = p.inv.filter((it) => it.rarity <= 1);
        if (junk.length) list.append(el('button', { class: 'btn', 'data-k': 'selljunk', onclick: () => { let g = 0; for (const it of junk) { g += sellValue(it); p.inv.splice(p.inv.indexOf(it), 1); } p.gold += g; sfx('gold'); toast(`Sold ${junk.length} items for ${g} gold.`, 'loot', 'coin'); api.refresh(); } }, `Sell all Common & Magic gear (${junk.length})`));
        for (const it of p.inv) list.append(el('button', { class: 'li', 'data-k': it.uid, onclick: () => { p.inv.splice(p.inv.indexOf(it), 1); p.gold += sellValue(it); sfx('gold'); api.refresh(); }, onfocus: () => show(it), onmouseenter: () => show(it) }, ic(it.icon), el('div', { class: 'grow c' + it.rarity }, itemTitle(it), el('small', {}, `Lv ${it.ilvl} ${RARITY[it.rarity].name}`)), el('span', { class: 'r gold' }, '+' + sellValue(it) + 'g')));
        for (const id in p.mats) { const d = ITEMS[id]; if (!d || !d.price || !(p.mats[id] > 0) || d.kind === 'use' || d.kind === 'key') continue; if (d.kind !== 'fish' && d.kind !== 'mat') continue; list.append(el('button', { class: 'li', 'data-k': 'sm_' + id, onclick: () => { p.mats[id]--; p.gold += d.price; sfx('gold'); api.refresh(); } }, ic(d.icon), el('div', { class: 'grow' }, `${d.name} ×${p.mats[id]}`), el('span', { class: 'r gold' }, '+' + d.price + 'g'))); }
        if (!list.children.length) list.append(el('div', { class: 'dim' }, 'Nothing to sell.'));
      }
      if (kind === 'shards') {
        const sh = p.mats.shard || 0;
        const offer = (k, label, desc, cost, fn) => list.append(el('button', { class: 'li', 'data-k': k, disabled: sh < cost || p.inv.length >= p.bagSize, onclick: () => { p.mats.shard -= cost; fn(); sfx('lootRare'); api.refresh(); } }, ic('shard'), el('div', { class: 'grow' }, label, el('small', {}, desc)), el('span', { class: 'r' }, cost + ' shards')));
        offer('s_leg', 'Legendary Cache', 'A random legendary item at your level.', 14, () => { const it = makeItem({ legend: randomLegend(), ilvl: p.level }); giveItem(it); show(it); });
        offer('s_epic', 'Epic Cache', 'A random epic item at your level.', 5, () => { const it = rollItem(p.level, { rarity: 3 }); giveItem(it); show(it); });
        offer('s_pack', 'Kindle Boosters ×3', 'Nine cards for your collection.', 4, () => addMat('packCard', 3));
        offer('s_ess', 'Gloam Essence ×5', 'For upgrading gear.', 2, () => addMat('essence', 5));
        list.prepend(el('div', { class: 'gold' }, `You carry ${sh} Rift Shards.`));
      }
      b.append(el('div', { class: 'cols' }, el('div', { class: 'col' }, el('div', { class: 'row' }, el('span', { class: 'grow dim', style: { fontSize: '0.85rem' } }, kind === 'sell' ? 'Activate an item to sell it.' : 'Activate to buy.'), goldRow()), list), el('div', { class: 'col fix' }, detail)));
    } });
  };

  // ---- smithing
  const upCost = (it) => ({ gold: Math.round(25 * it.ilvl * (1 + (it.up || 0)) * (1 + it.rarity * 0.3)), ore: 1 + (it.up || 0), essence: Math.max(0, (it.up || 0) - 1) });
  const salvageYield = (it) => { const o = { ore: 1 + (it.slot === 'weapon' || it.slot === 'armor' ? 1 : 0) }; if (it.rarity >= 1) o.essence = [0, 1, 2, 4, 8][it.rarity]; return o; };
  G.openSmith = (mode = 'upgrade') => {
    const p = G.player;
    panel({ title: mode === 'upgrade' ? 'Reforge — Upgrade Gear' : 'Salvage', cls: 'mid', icon: 'ore', build: (b, api) => {
      const detail = el('div', { class: 'box', style: { minHeight: '6rem' } }, el('div', { class: 'dim' }, mode === 'upgrade' ? 'Each upgrade adds +10% to an item\'s base power and +5% to its bonuses, up to +5.' : 'Break gear down into ore and essence.'));
      const list = el('div', { class: 'list scroll' });
      const show = (it) => { detail.textContent = ''; detail.append(tipFor(it)); };
      if (mode === 'upgrade') {
        const all = [...Object.values(p.eq).filter(Boolean), ...p.inv];
        for (const it of all) {
          const c = upCost(it), max = (it.up || 0) >= 5;
          const ok = !max && p.gold >= c.gold && (p.mats.ore || 0) >= c.ore && (p.mats.essence || 0) >= c.essence;
          list.append(el('button', { class: 'li', 'data-k': it.uid, disabled: !ok, onfocus: () => show(it), onmouseenter: () => show(it), onclick: () => { p.gold -= c.gold; p.mats.ore -= c.ore; if (c.essence) p.mats.essence -= c.essence; it.up = (it.up || 0) + 1; p.recalc(); sfx('craft'); toast(`${itemTitle(it)} reforged.`, 'r' + it.rarity, it.icon); show(it); api.refresh(); } }, ic(it.icon), el('div', { class: 'grow c' + it.rarity }, itemTitle(it) + (Object.values(p.eq).includes(it) ? ' (worn)' : ''), el('small', { class: ok ? '' : 'bad' }, max ? 'Fully reforged' : `${c.gold}g · ${c.ore} ore${c.essence ? ' · ' + c.essence + ' essence' : ''}`))));
        }
      } else {
        const junk = p.inv.filter((it) => it.rarity <= 1);
        if (junk.length) list.append(el('button', { class: 'btn', 'data-k': 'saljunk', onclick: () => { const tot = {}; for (const it of junk) { const y = salvageYield(it); for (const k in y) tot[k] = (tot[k] || 0) + y[k]; p.inv.splice(p.inv.indexOf(it), 1); } for (const k in tot) addMat(k, tot[k], true); sfx('craft'); toast('Salvaged: ' + needsText(tot), 'loot', 'ore'); api.refresh(); } }, `Salvage all Common & Magic gear (${junk.length})`));
        for (const it of p.inv) { const y = salvageYield(it); list.append(el('button', { class: 'li', 'data-k': it.uid, onfocus: () => show(it), onmouseenter: () => show(it), onclick: () => { p.inv.splice(p.inv.indexOf(it), 1); for (const k in y) addMat(k, y[k], true); sfx('craft'); api.refresh(); } }, ic(it.icon), el('div', { class: 'grow c' + it.rarity }, itemTitle(it), el('small', {}, 'Yields ' + needsText(y))))); }
        if (!p.inv.length) list.append(el('div', { class: 'dim' }, 'Your bag is empty.'));
      }
      b.append(el('div', { class: 'cols' }, el('div', { class: 'col' }, el('div', { class: 'row', style: { fontSize: '0.85rem' } }, el('span', { class: 'grow' }, ic('ore'), ` ${p.mats.ore || 0}  `, ic('essence'), ` ${p.mats.essence || 0}`), goldRow()), list), el('div', { class: 'col fix' }, detail)));
    } });
  };

  G.openStash = () => {
    const p = G.player;
    panel({ title: 'Stash', cls: 'mid', icon: 'bag', build: (b, api) => {
      const detail = el('div', { class: 'box', style: { minHeight: '5rem' } }, el('div', { class: 'dim' }, 'Activate an item to move it. The stash is safe forever.'));
      const g1 = el('div', { class: 'grid' }), g2 = el('div', { class: 'grid' });
      for (const it of p.inv) g1.append(itemCell(it, { onfocus: () => { detail.textContent = ''; detail.append(tipFor(it)); }, onclick: () => { if (p.stash.length >= 40) return; p.inv.splice(p.inv.indexOf(it), 1); p.stash.push(it); sfx('equip'); api.refresh(); } }));
      for (const it of p.stash) g2.append(itemCell(it, { k: 's' + it.uid, onfocus: () => { detail.textContent = ''; detail.append(tipFor(it)); }, onclick: () => { if (p.inv.length >= p.bagSize) return; p.stash.splice(p.stash.indexOf(it), 1); p.inv.push(it); sfx('equip'); api.refresh(); } }));
      b.append(el('div', { class: 'cols' }, el('div', { class: 'col scroll' }, el('h3', {}, `Bag ${p.inv.length}/${p.bagSize}`), g1), el('div', { class: 'col scroll' }, el('h3', {}, `Stash ${p.stash.length}/40`), g2), el('div', { class: 'col fix' }, detail)));
    } });
  };

  // ---- bounties
  const ZONES = ['meadow', 'fields', 'forest', 'marsh', 'peaks', 'ash'];
  function rollBounties() {
    const p = G.player; const out = [];
    const zones = ZONES.filter((z) => BIOMES[z].lvl[0] <= p.level + 2 && (z !== 'ash' || G.flags.gateOpen));
    for (let i = 0; i < 3; i++) {
      const z = pick(zones.slice(-3));
      const tbl = SPAWNS[z]; const mid = pick(tbl)[0]; const fam = MON[mid].fam;
      const n = randInt(6, 10) + (i === 2 ? 5 : 0);
      out.push({ id: 'b' + Date.now() + i, fam, zone: z, n, have: 0, gold: Math.round((30 + p.level * 12) * (n / 8)), xpLv: 0.35 * (n / 8), essence: i === 2 ? 3 : 1, elite: i === 2 });
    }
    return out;
  }
  G.bountyKill = (m) => { if (!G.bounties) return; for (const b of G.bounties.list) { if (b.done || b.have >= b.n) continue; if (m.def.fam === b.fam && (!b.elite || true)) { b.have++; if (b.have >= b.n) { toast('Bounty complete! Claim it at the board in Emberrest.', 'quest', 'quest'); sfx('quest'); } } } };
  G.openBounties = () => {
    const p = G.player;
    if (!G.bounties || G.bounties.list.every((b) => b.done)) G.bounties = { list: rollBounties() };
    panel({ title: 'Bounty Board', cls: 'mid', icon: 'quest', build: (b, api) => {
      const list = el('div', { class: 'list scroll' });
      for (const bo of G.bounties.list) {
        const famName = { slime: 'slimes', gloamling: 'gloamlings', wolf: 'wolves & hounds', boar: 'boars', bat: 'bats', spider: 'spiders', shroom: 'sporecaps', crab: 'crabs', wisp: 'wisps', husk: 'husks', golem: 'golems', wraith: 'wraiths', tick: 'ticks', treant: 'treants' }[bo.fam] || bo.fam;
        const ready = bo.have >= bo.n && !bo.done;
        list.append(el('button', { class: 'li', 'data-k': bo.id, disabled: !ready, onclick: () => { bo.done = true; p.gold += bo.gold; p.gainXp(Math.round(xpToNext(p.level) * bo.xpLv)); addMat('essence', bo.essence, true); if (G.flags.ending) addMat('shard', 1, true); sfx('questDone'); toast(`Bounty paid: ${bo.gold} gold.`, 'quest', 'coin'); G.bountiesDone = (G.bountiesDone || 0) + 1; api.refresh(); } }, ic(bo.done ? 'key' : 'skull'), el('div', { class: 'grow' }, `Cull ${bo.n} ${famName}`, el('small', {}, `Most common in ${BIOMES[bo.zone].name} · ${Math.min(bo.have, bo.n)}/${bo.n}${bo.done ? ' · paid' : ''}`)), el('span', { class: 'r gold' }, ready ? 'Claim ' + bo.gold + 'g' : bo.gold + 'g')));
      }
      if (G.bounties.list.every((x) => x.done)) list.append(el('button', { class: 'btn gold', 'data-k': 'newb', onclick: () => { G.bounties = { list: rollBounties() }; api.refresh(); } }, 'Post new bounties'));
      const right = el('div', { class: 'col fix' });
      if (G.flags.ending) {
        const tier = G.worldTier || 1;
        right.append(el('div', { class: 'box' }, el('h3', {}, 'The Gloam Tide'), el('div', { style: { fontSize: '0.88rem' } }, `World Tier ${tier}. Higher tiers make every foe on Vael stronger — and their treasure richer.`),
          el('div', { class: 'row', style: { marginTop: '0.4rem' } }, el('button', { class: 'btn small', 'data-k': 'wtd', disabled: tier <= 1, onclick: () => { G.worldTier = tier - 1; api.refresh(); } }, 'Lower'), el('b', { class: 'gold grow', style: { textAlign: 'center' } }, 'Tier ' + tier), el('button', { class: 'btn small', 'data-k': 'wtu', disabled: tier >= 8, onclick: () => { G.worldTier = tier + 1; sfx('gloam'); api.refresh(); } }, 'Raise'))),
          el('div', { class: 'box', style: { fontSize: '0.85rem' } }, el('h3', {}, 'Night Hunts'), ...[['hunt_oldtusk', 'Old Tusk — Goldenreach'], ['hunt_mothersilk', 'Mother Silk — Saltmarsh'], ['hunt_palewolf', 'The Pale Wolf — Frostpeak']].map(([f, n]) => el('div', { class: G.flags[f] ? 'good' : '' }, (G.flags[f] ? '✓ ' : '☾ ') + n)), el('div', { class: 'dim' }, 'They walk only after dark. Rest until nightfall at a waystone.')));
      } else right.append(el('div', { class: 'box dim', style: { fontSize: '0.85rem' } }, 'Bounties pay gold, experience and essence. Claim them here. Something tells you this board will carry stranger notices one day.'));
      b.append(el('div', { class: 'cols' }, el('div', { class: 'col' }, list), right));
    } });
  };

  // ---- fishing (timing minigame; real-time, the world is paused behind it)
  G.rollFish = (biome) => {
    const tbl = (FISH_TABLE[biome] || FISH_TABLE.meadow).map((e) => [e[0], e[1]]);
    if (isActive('s_fish') && stepOf('s_fish') === 1) { G.flags.goldPity = (G.flags.goldPity || 0) + 1; const g = tbl.find((e) => e[0] === 'fish_gold'); if (g) g[1] += G.flags.goldPity * 12; if (G.flags.goldPity >= 5) return 'fish_gold'; }
    return rng.weighted(tbl);
  };
  G.catchFish = (id) => { const p = G.player; addMat(id, 1); p.gainXp(Math.round((8 + p.level * 3) * (id === 'fish_gold' ? 5 : 1))); questEvent('fish', { id }); if (id === 'fish_gold') { stinger('discover'); banner('A LEGENDARY CATCH', 'The Lanternfish', 'beacon'); } };
  G.startFishing = (spot) => {
    const biome = G.map.biomeAt ? G.map.biomeAt(spot.x, spot.y) : 'meadow';
    let phase = 'idle', t = 0, fish = null, pos = 0, dir = 1, prog = 0, miss = 0, raf = 0, last = performance.now(), zone = [0.4, 0.6], speed = 1;
    const prevMusic = null;
    const msg = el('div', { style: { minHeight: '2.6rem', textAlign: 'center', fontSize: '1.05rem' } }, 'Cast your line into the ripples.');
    const mark = el('div', { class: 'mark' }), zoneEl = el('div', { class: 'zone' });
    const bar = el('div', { class: 'fishbar' }, zoneEl, mark);
    const progEl = el('i'); const progBar = el('div', { class: 'fishprog' }, progEl);
    const btn = el('button', { class: 'btn gold', style: { width: '100%', minHeight: '3.2rem', fontSize: '1.2rem' }, 'data-autofocus': true }, 'Cast');
    const setZone = () => { zoneEl.style.left = zone[0] * 100 + '%'; zoneEl.style.width = (zone[1] - zone[0]) * 100 + '%'; };
    const reset = () => { phase = 'idle'; btn.textContent = 'Cast'; bar.style.visibility = 'hidden'; progBar.style.visibility = 'hidden'; };
    const press = () => {
      if (phase === 'idle') { phase = 'wait'; t = rand(1.0, 3.2); msg.textContent = 'Waiting for a bite…'; btn.textContent = '…'; sfx('splash'); }
      else if (phase === 'wait') { msg.textContent = 'Too soon! You scared it off.'; sfx('uiError'); reset(); }
      else if (phase === 'bite') {
        phase = 'reel'; fish = G.rollFish(biome); prog = 0; miss = 0; pos = 0; dir = 1;
        const hard = { fish_minnow: 0.3, fish_perch: 0.26, fish_eel: 0.22, fish_ice: 0.2, fish_gold: 0.17 }[fish] * (G.agentMode ? 5 : 1);
        const c = rand(0.3, 0.7); zone = [Math.max(0, c - hard / 2), Math.min(1, c + hard / 2)]; speed = { fish_minnow: 0.9, fish_perch: 1.05, fish_eel: 1.25, fish_ice: 1.3, fish_gold: 1.5 }[fish];
        setZone(); bar.style.visibility = 'visible'; progBar.style.visibility = 'visible'; progEl.style.width = '0%';
        msg.textContent = 'Hooked! Press when the marker is in the green.'; btn.textContent = 'Reel!'; sfx('reel');
      } else if (phase === 'reel') {
        if (pos >= zone[0] && pos <= zone[1]) { prog++; sfx('reel', { pitch: 1 + prog * 0.15 }); progEl.style.width = (prog / 3) * 100 + '%'; const w = (zone[1] - zone[0]) * 0.85, c = rand(0.2 + w / 2, 0.8 - w / 2); zone = [c - w / 2, c + w / 2]; setZone(); if (prog >= 3) { msg.textContent = `You caught a ${ITEMS[fish].name}!`; sfx('catch'); G.catchFish(fish); reset(); } }
        else { miss++; sfx('uiError'); msg.textContent = miss >= 3 ? 'The line snaps. It got away.' : `Missed! The line strains… (${3 - miss} left)`; if (miss >= 3) reset(); }
      }
    };
    btn.onclick = press;
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (phase === 'wait') { t -= dt; if (t <= 0) { phase = 'bite'; t = G.agentMode ? 30 : 1.1; msg.textContent = '❗ A BITE! Strike now!'; btn.textContent = 'Strike!'; sfx('bite'); } }
      else if (phase === 'bite') { t -= dt; if (t <= 0) { msg.textContent = 'Too slow. It slipped the hook.'; reset(); } }
      else if (phase === 'reel') { pos += dir * speed * dt; if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; } mark.style.left = pos * 100 + '%'; }
      raf = requestAnimationFrame(loop);
    };
    panel({ title: 'Fishing — ' + (BIOMES[biome] ? BIOMES[biome].name : 'Waters'), cls: 'small', icon: 'fish2', onClose: () => { cancelAnimationFrame(raf); }, build: (b) => { b.append(msg, bar, progBar, el('div', { style: { height: '0.6rem' } }), btn, el('div', { class: 'dim', style: { fontSize: '0.8rem', marginTop: '0.5rem', textAlign: 'center' } }, 'One button does everything: cast, strike when it bites, then time three pulls.')); } });
    reset(); last = performance.now(); raf = requestAnimationFrame(loop);
    G.fishing = { press, state: () => ({ phase, pos, zone, prog, miss, fish }) };
  };
}
export { clamp, dist, WEAPONS, itemScore, confirmBox, closeTop, refreshMenu, music };
