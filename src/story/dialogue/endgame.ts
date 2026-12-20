// After the chapter: the stair in the Hollow. Short on purpose; the Undertow does its own talking.
import type { ScriptTable } from '../types';
import { choice, gte, hook, nar, opt, seen, mark, when, not, is, done } from '../dsl';

export const ENDGAME: ScriptTable = {
  undertow_mouth: [
    when(not(seen('undertow_mouth_seen')), [
      nar('Where the rails stop, the Hollow has a stair now. Nobody dug it. It goes down wet and patient, the way a tide goes out.'),
      when(done('glass'),
        [nar('Marta has left a coil of rope at the top, and a note: "It pays in wax. Come up while you can still carry it."')],
        [nar('Someone has left a coil of rope at the top. Kiln-knotted. No note.')]),
      when(is('maren_fate', 'tide'), [nar('Far below, very faintly, somebody is humming off-key.')]),
      mark('undertow_mouth_seen'),
    ], [
      nar('The stair breathes cold. The rope is where you left it.'),
    ]),
    choice(
      opt('Go down.', [hook('undertow_enter', { from: 'top' })], { hint: 'Each floor cleared adds wax to your haul. Climb out to keep all of it; fall and the tide keeps half.' }),
      opt("Take the warden's stair.", [hook('undertow_enter', { from: 'checkpoint' })], { if: gte('undertow_cp', 4), hint: 'Start below the deepest warden you have put down.' }),
      opt('Not yet.', []),
    ),
  ],
};
