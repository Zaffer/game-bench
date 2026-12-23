// What people say when you wander over and nothing is on fire. Each is said once, when it is true. The words are in script.ts, r_who_id.
import { S } from '../core/save';
type R = [who: string, id: string, when: () => boolean];
const f = (k: string) => S.flags[k] ?? 0, heard = () => S.decoded.filter(q => S.seen['read_' + q]).length, fish = () => S.fish.best;
const L: R[] = [
  ['pym', 'lost', () => f('l_win') === -1],
  ['pym', 'clean', () => f('l_win') === 1 && !f('l_reels') && S.sorties > 1],
  ['pym', 'count', () => f('l_kills') >= 18 && S.mission < 6],
  ['pym', 'told', () => S.told >= 5],
  ['pym', 'fav', () => !!f('fav_pym')],
  ['pym', 'pet', () => S.petted >= 10],
  ['pym', 'deep', () => S.deep >= 3],
  ['tam', 'lost', () => f('l_win') === -1],
  ['tam', 'frame', () => S.frame >= 2],
  ['tam', 'fav', () => !!f('fav_tam')],
  ['tam', 'shift', () => S.shift >= 1],
  ['tam', 'ring', () => S.ringWins >= 1],
  ['tam', 'lv', () => Object.values(S.lv).some(v => v >= 3)],
  ['quill', 'five', () => heard() >= 5],
  ['quill', 'twelve', () => heard() >= 12],
  ['quill', 'lost', () => f('l_win') === -1],
  ['quill', 'fav', () => !!f('fav_quill')],
  ['quill', 'told', () => S.told >= 3],
  ['tutt', 'lost', () => f('l_win') === -1],
  ['tutt', 'rich', () => S.scrap >= 900],
  ['tutt', 'ring', () => S.ringWins >= 3],
  ['tutt', 'fav', () => !!f('fav_tutt')],
  ['tutt', 'fish', () => fish() >= 250],
  ['dobbs', 'lost', () => f('l_win') === -1],
  ['dobbs', 'meal', () => !!S.meal],
  ['dobbs', 'told', () => S.told >= 8],
  ['wick', 'fav', () => !!f('fav_tam')],
  ['wick', 'deep', () => S.deep >= 2],
];
/** the next true thing this person has not said yet */
export const react = (who: string) => S.ending === 'rest' && (who === 'dobbs' || who === 'wick') ? undefined : L.find(r => r[0] === who && !S.seen[`r_${who}_${r[1]}`] && r[2]());
