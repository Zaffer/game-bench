// The Emberrest League: turn-based companion battles (a calm, tactical counterpart to the action combat).
import { G } from './state.js';
import { el, rand, chance, pick, clamp } from './util.js';
import { panel, toast, banner, ic } from './ui.js';
import { PETS, PET_ABILITY, PET_ELEM } from './data.js';
import { petMaxHp, petAtk, petSpd, newPet, petGainXp } from './pets.js';
import { sfx, music, currentMusic } from './snd.js';
import { questEvent } from './quests.js';
import { addMat } from './items.js';
import { spriteURL } from './sprites_icons.js';

const LEAGUE = [
  { name: 'Tam the Brave', blurb: 'Age nine. Has a slime. Fears nothing.', team: [['brookling', 2]], gold: 40 },
  { name: 'Farmer Dell', blurb: 'His boar has opinions about fences.', team: [['boar', 4], ['bat', 4]], gold: 80 },
  { name: 'Ilse the Weaver', blurb: 'Quiet. Her spider is not.', team: [['spider', 7], ['mossprout', 7]], gold: 140 },
  { name: 'Watchman Corwin', blurb: 'Trains at dawn. Every dawn.', team: [['wolf', 10], ['crab', 10], ['wisp', 10]], gold: 220 },
  { name: 'Beastkeeper Odo', blurb: '"Friendly. Mostly."', team: [['pyrefox', 13], ['tidewarden', 13], ['elderbloom', 14]], gold: 400 },
];
const ALIAS = { pyrefox: 'cindercubEvo', tidewarden: 'brooklingEvo', elderbloom: 'mossproutEvo' };
// special moves keyed by the species' ability
const SPECIAL = {
  firebreath: { name: 'Fire Breath', mult: 1.5, cd: 3, fx: 'burn', desc: 'Heavy hit; burns for 2 turns.' },
  mend: { name: 'Mending Spores', mult: 0, cd: 3, fx: 'heal', desc: 'Restore 35% life.' },
  bubble: { name: 'Bubble Ward', mult: 0.8, cd: 3, fx: 'ward', desc: 'Light hit; blocks the next attack.' },
  howl: { name: 'Pack Howl', mult: 0, cd: 4, fx: 'rally', desc: '+40% attack for 3 turns.' },
  chillbite: { name: 'Chill Bite', mult: 1.4, cd: 3, fx: 'slow', desc: 'Heavy hit; halves enemy speed.' },
  charge: { name: 'Charge', mult: 1.6, cd: 3, fx: 'stun', desc: 'Heavy hit; 45% to stun.' },
  leech: { name: 'Leech', mult: 1.2, cd: 2, fx: 'leech', desc: 'Hit and heal for what you deal.' },
  web: { name: 'Web Shot', mult: 0.6, cd: 4, fx: 'web', desc: 'Light hit; enemy skips a turn.' },
  taunt: { name: 'Shell Up', mult: 0, cd: 3, fx: 'shell', desc: 'Take 60% less damage for 2 turns.' },
  zap: { name: 'Zap', mult: 1.7, cd: 3, fx: 'pierce', desc: 'Heavy hit that ignores guards.' },
  pop: { name: 'Pop', mult: 2.6, cd: 4, fx: 'recoil', desc: 'Huge hit; you take recoil.' },
};
const elemMult = (a, d) => (PET_ELEM[a].beats === d ? 1.5 : PET_ELEM[d].beats === a ? 0.7 : 1);
function fighter(pet, mine) {
  const def = PETS[pet.sp];
  return { pet, def, mine, name: pet.name, hp: petMaxHp(pet), max: petMaxHp(pet), atk: petAtk(pet), spd: petSpd(pet), elem: def.elem, sp: SPECIAL[def.ability], cd: 0, burn: 0, slow: 0, stun: 0, ward: 0, rally: 0, shell: 0, guard: false };
}

export function initArena() {
  G.openArena = () => {
    const p = G.player;
    if (!p.pets.length) { toast('You need a companion first. Speak with Odo.', 'warn'); return; }
    const rank = G.arenaRank || 0;
    panel({ title: 'The Emberrest League', cls: 'mid', icon: 'pet', build: (b, api) => {
      const list = el('div', { class: 'list scroll' });
      LEAGUE.forEach((L, i) => list.append(el('button', { class: 'li', 'data-k': 'lg' + i, disabled: i > rank, onclick: () => { api.close(); startBattle(i); } }, ic(i < rank ? 'key' : 'pet'), el('div', { class: 'grow' }, `Rank ${i + 1}: ${L.name}`, el('small', {}, i > rank ? 'Locked' : L.blurb + ' · ' + L.team.map((t) => `${PETS[ALIAS[t[0]] || t[0]].name} Lv${t[1]}`).join(', '))), el('span', { class: 'r gold' }, i < rank ? 'rematch' : L.gold + 'g'))));
      if (rank >= LEAGUE.length) list.append(el('button', { class: 'li', 'data-k': 'exh', onclick: () => { api.close(); startBattle(-1); } }, ic('pet'), el('div', { class: 'grow' }, 'Exhibition match', el('small', {}, 'A random challenger near your level.')), el('span', { class: 'r gold' }, '60g')));
      list.append(el('button', { class: 'li', 'data-k': 'pvp', onclick: () => { api.close(); G.openMultiplayer(); } }, ic('pet'), el('div', { class: 'grow' }, 'Duel another Wickbearer', el('small', {}, 'Player versus player in the Proving Ring. Opens Multiplayer.'))));
      const team = p.pets.slice().sort((x, y) => (p.pets.indexOf(x) === p.activePet ? -1 : p.pets.indexOf(y) === p.activePet ? 1 : y.lvl - x.lvl)).slice(0, 3);
      b.append(el('div', { class: 'cols' }, el('div', { class: 'col' }, list), el('div', { class: 'col fix' }, el('div', { class: 'box', style: { fontSize: '0.88rem' } }, el('h3', {}, 'Your team'), ...team.map((t) => el('div', {}, `${t.name} · Lv ${t.lvl} · ${PETS[t.sp].elem}`)), el('p', { class: 'dim', style: { fontSize: '0.8rem' } }, 'Your active companion leads; your two strongest others follow. Ember beats Verdant, Verdant beats Tide, Tide beats Ember. Storm and Gloam undo each other. Faster companions act first.')))));
    } });
  };

  function startBattle(idx) {
    const p = G.player;
    const L = idx >= 0 ? LEAGUE[idx] : { name: 'A Wandering Tamer', team: [0, 1, 2].map(() => [pick(['wolf', 'boar', 'spider', 'crab', 'wisp', 'bat', 'tick', 'wolfFrost']), Math.max(2, p.level - 2 + Math.floor(rand(3)))]), gold: 60 };
    const mine = p.pets.slice().sort((x, y) => (p.pets.indexOf(x) === p.activePet ? -1 : p.pets.indexOf(y) === p.activePet ? 1 : y.lvl - x.lvl)).slice(0, 3).map((t) => fighter(t, true));
    const foes = L.team.map(([sp, lv]) => fighter(newPet(ALIAS[sp] || sp, lv), false));
    let a = mine[0], f = foes[0], busy = false, over = false;
    const prev = currentMusic(); music('arena');
    const log = el('div', { class: 'log' });
    const say = (t, cls = '') => { log.prepend(el('div', { class: cls }, t)); };
    const mkSide = (x) => { const img = el('img', { class: 'face', style: { width: '6rem', height: '6rem', border: 'none', background: 'none' } }); const nm = el('div', { class: 'nm' }); const hp = el('i'); const st = el('div', { class: 'dim', style: { fontSize: '0.75rem', minHeight: '1rem' } }); const node = el('div', { class: 'fighter' }, img, nm, el('div', { class: 'hpm' }, hp), st); return { node, img, nm, hp, st }; };
    const SA = mkSide(), SF = mkSide();
    const moves = el('div', { class: 'moves' });
    const draw = () => {
      for (const [s, x, team] of [[SA, a, mine], [SF, f, foes]]) {
        const spr = G.S.mon[x.def.spr][x.mine ? 'r' : 'l'].move[0];
        s.img.src = spriteURL(spr); s.nm.textContent = `${x.name} · Lv ${x.pet.lvl}`; s.nm.style.color = PET_ELEM[x.elem].col;
        s.hp.style.width = clamp((x.hp / x.max) * 100, 0, 100) + '%'; s.hp.style.background = x.hp / x.max < 0.3 ? '#e0524a' : '#6cc56a';
        const tags = []; if (x.burn) tags.push('burning'); if (x.slow) tags.push('slowed'); if (x.stun) tags.push('stunned'); if (x.ward) tags.push('warded'); if (x.rally) tags.push('rallied'); if (x.shell) tags.push('shelled');
        s.st.textContent = `${Math.max(0, Math.ceil(x.hp))}/${x.max} · ${team.filter((t) => t.hp > 0).length} left` + (tags.length ? ' · ' + tags.join(', ') : '');
        s.node.classList.toggle('ko', x.hp <= 0);
      }
      if (over && moves.querySelector('.btn.gold')) return; // fix after completion: keep "Leave the arena" (finish() adds it, then the turn draws once more)
      moves.textContent = '';
      if (over) return;
      const em = elemMult(a.elem, f.elem);
      const hintE = em > 1 ? ' ▲' : em < 1 ? ' ▼' : '';
      const mk = (k, label, sub, dis) => moves.append(el('button', { class: 'btn', 'data-k': k, disabled: dis || busy, onclick: () => turn(k) }, label, el('small', {}, sub)));
      mk('strike', 'Strike' + hintE, `About ${Math.round(a.atk * (a.rally ? 1.4 : 1) * em)} damage`);
      mk('special', a.sp.name + (a.cd > 0 ? ` (${a.cd})` : a.sp.mult ? hintE : ''), a.sp.desc, a.cd > 0);
      mk('guard', 'Guard', 'Halve damage this turn, recover 10%, hasten your special.');
      mk('swap', 'Swap', mine.filter((t) => t.hp > 0 && t !== a).map((t) => t.name).join(', ') || 'No one else can fight.', !mine.some((t) => t.hp > 0 && t !== a));
    };
    const anim = (side, cls) => { side.node.classList.add(cls); setTimeout(() => side.node.classList.remove(cls), 220); };
    function hit(src, dst, mult, o = {}) {
      let d = src.atk * mult * rand(0.88, 1.12) * elemMult(src.elem, dst.elem) * (src.rally ? 1.4 : 1);
      if (dst.ward && !o.pierce) { dst.ward = 0; say(`${dst.name}'s ward absorbs the blow!`); sfx('block'); return 0; }
      if (dst.guard && !o.pierce) d *= 0.5;
      if (dst.shell && !o.pierce) d *= 0.4;
      d = Math.max(1, Math.round(d));
      dst.hp -= d;
      const em = elemMult(src.elem, dst.elem);
      say(`${src.name} hits ${dst.name} for ${d}${em > 1 ? ' — super effective!' : em < 1 ? ' — resisted.' : '.'}`, src.mine ? 'good' : 'bad');
      anim(src.mine ? SA : SF, 'atk'); anim(dst.mine ? SA : SF, 'hit'); sfx(d > dst.max * 0.25 ? 'hitHeavy' : 'petAttack');
      return d;
    }
    function act(x, y, mv) {
      if (x.hp <= 0) return;
      if (x.stun) { x.stun = 0; say(`${x.name} is stunned and cannot move.`); return; }
      if (mv === 'guard') { x.guard = true; x.hp = Math.min(x.max, x.hp + x.max * 0.1); if (x.cd > 0) x.cd--; say(`${x.name} braces.`); sfx('buff', { vol: 0.5 }); return; }
      if (mv === 'special' && x.cd <= 0) {
        const s = x.sp; x.cd = s.cd + 1;
        say(`${x.name} uses ${s.name}!`, x.mine ? 'gold' : '');
        if (s.fx === 'heal') { x.hp = Math.min(x.max, x.hp + x.max * 0.35); sfx('heal'); return; }
        if (s.fx === 'rally') { x.rally = 3; sfx('buff'); return; }
        if (s.fx === 'shell') { x.shell = 2; sfx('block'); return; }
        const d = hit(x, y, s.mult, { pierce: s.fx === 'pierce' });
        if (s.fx === 'ward') x.ward = 1;
        if (d > 0) { if (s.fx === 'burn') y.burn = 2; if (s.fx === 'slow') y.slow = 2; if (s.fx === 'stun' && chance(0.45)) { y.stun = 1; say(`${y.name} is stunned!`); } if (s.fx === 'web') { y.stun = 1; say(`${y.name} is webbed!`); } if (s.fx === 'leech') x.hp = Math.min(x.max, x.hp + d * 0.7); if (s.fx === 'recoil') x.hp -= Math.round(x.max * 0.15); }
        return;
      }
      hit(x, y, 1);
    }
    function foeMove() {
      if (f.cd <= 0) { if (f.sp.fx === 'heal') { if (f.hp < f.max * 0.55) return 'special'; } else if (f.sp.fx === 'shell' || f.sp.fx === 'rally') { if (chance(0.6)) return 'special'; } else return 'special'; }
      if (a.cd <= 0 && chance(0.2)) return 'guard';
      return 'strike';
    }
    function endOfRound() {
      for (const x of [a, f]) { x.guard = false; if (x.cd > 0) x.cd--; if (x.burn && x.hp > 0) { const d = Math.round(x.max * 0.08); x.hp -= d; x.burn--; say(`${x.name} burns for ${d}.`); } if (x.slow) x.slow--; if (x.rally) x.rally--; if (x.shell) x.shell--; }
      if (f.hp <= 0) { say(`${f.name} is down!`, 'gold'); sfx('enemyDie'); const n = foes.find((t) => t.hp > 0); if (n) { f = n; say(`${L.name} sends out ${f.name}.`); } }
      if (a.hp <= 0) { say(`${a.name} is down!`, 'bad'); sfx('hurt'); const n = mine.find((t) => t.hp > 0); if (n) { a = n; say(`${a.name} steps in.`); } }
      if (!foes.some((t) => t.hp > 0)) return finish(true);
      if (!mine.some((t) => t.hp > 0)) return finish(false);
    }
    function turn(mv) {
      if (busy || over) return;
      busy = true;
      if (mv === 'swap') { const n = mine.find((t) => t.hp > 0 && t !== a); a = n; say(`You call ${a.name} forward.`); draw(); setTimeout(() => { act(f, a, foeMove()); endOfRound(); busy = false; draw(); focusMove(); }, G.agentMode ? 0 : 450); return; }
      const fm = foeMove();
      const first = (mv === 'guard') || (fm !== 'guard' && (a.spd * (a.slow ? 0.5 : 1) + rand(0.5) >= f.spd * (f.slow ? 0.5 : 1)));
      const seq = fm === 'guard' ? [[f, a, fm], [a, f, mv]] : first ? [[a, f, mv], [f, a, fm]] : [[f, a, fm], [a, f, mv]];
      const step = (i) => { if (i >= seq.length) { endOfRound(); busy = false; draw(); focusMove(); return; } const [x, y, m] = seq[i]; if (x.hp > 0 && y.hp > 0) act(x, y, m); draw(); if (G.agentMode) step(i + 1); else setTimeout(() => step(i + 1), 480); };
      step(0);
    }
    const focusMove = () => { const b = moves.querySelector('button:not(:disabled)'); if (b) b.focus(); };
    let api = null;
    function finish(win) {
      over = true; draw();
      music(prev);
      const p2 = G.player;
      if (win) {
        sfx('win');
        const firstClear = idx >= 0 && idx === (G.arenaRank || 0);
        const gold = firstClear || idx < 0 ? L.gold : Math.round(L.gold * 0.25);
        p2.gold += gold; petGainXp(Math.round(40 + (idx >= 0 ? idx : 2) * 60));
        if (firstClear) { G.arenaRank = idx + 1; addMat('treat', 1 + idx, true); questEvent('arena', {}); banner('LEAGUE VICTORY', `Rank ${idx + 1} cleared`, 'done'); }
        say(`Victory! +${gold} gold.`, 'gold');
      } else { sfx('lose'); say('Your team is spent. Train, feed them, and try again.', 'bad'); }
      moves.append(el('button', { class: 'btn gold', 'data-autofocus': true, style: { gridColumn: '1 / -1' }, onclick: () => { api.modal.locked = false; api.close(); G.save && G.save(); } }, 'Leave the arena'));
      setTimeout(() => { const b = moves.querySelector('button'); if (b) b.focus(); }, 30);
    }
    api = panel({ title: 'Arena — ' + L.name, cls: 'mid', icon: 'pet', locked: true, noClose: true, build: (b) => { b.append(el('div', { class: 'arena' }, el('div', { class: 'field' }, SA.node, el('div', { class: 'gold', style: { fontSize: '1.4rem' } }, 'VS'), SF.node), log, moves)); } });
    say(`${L.name} sends out ${f.name}. Go, ${a.name}!`);
    draw(); setTimeout(focusMove, 30);
    G.arenaBattle = { state: () => ({ over, mine: mine.map((t) => ({ name: t.name, hp: t.hp, max: t.max })), foes: foes.map((t) => ({ name: t.name, hp: t.hp, max: t.max })), active: a.name, foe: f.name, specialReady: a.cd <= 0 }), move: turn };
  }
}
export { PET_ABILITY };
