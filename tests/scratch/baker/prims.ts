import { renderParts, box, ell, cyl, cone, cap, limb, xform, mirror } from '../../../tools/bake/render';
import { contactSheet } from '../../../tools/bake/png';
const o = { w: 48, h: 48, ax: 24, ay: 36 };
const fr = [
  renderParts([box([0,0,0.4],[0.8,0.8,0.8],'stone')], o),
  renderParts([ell([0,0,0.5],[0.9,0.9,0.9],'bone')], o),
  renderParts([cyl([0,0,0.5],[0.7,0.7,1.0],'wood')], o),
  renderParts([cone([0,0,0.5],[0.8,0.8,1.0],'forest')], o),
  renderParts([cap([0,0,0.6],[0.4,0.4,1.2],'skin')], o),
  renderParts([cap([0,0,0.6],[0.3,0.3,1.2],'heather',[0,60,0])], o),
  renderParts([cyl([0,0,0.5],[0.3,0.3,1.2],'brass',[45,90,0]), box([0,0,0.2],[0.5,0.5,0.4],{ramp:'accent',accent:true})], o),
  renderParts([limb([-.4,0,.1],[.4,0,.9],0.08,'metal'), ell([0,0.2,0.5],[0.5,0.5,0.5],{ramp:'flame',emissive:4}), box([0,0,0.5],[0.6,0.6,0.6],'slate')], o),
  renderParts([cyl([0,0,0.4],[0.3,0.3,0.8],'wood'), ell([0,0,1.0],[1,1,0.8],'forest')], { ...o, shadow: true }),
  renderParts(xform([box([0.3,0,0.4],[0.3,0.6,0.8],'stone'), ...mirror([cone([0,0.3,0.9],[0.2,0.2,0.4],'rust')])], {rot:[30,0,0]}), o),
];
await Bun.write('tests/out/sheets/_prims.png', contactSheet(fr, { cols: 5, scale: 4 }));
