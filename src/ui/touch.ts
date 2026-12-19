// On-screen touch controls: floating move stick (left) + action buttons (right).
import { BTN } from '../sim/ent';
import { skillIcon } from './skillicons';
import type { InputSys } from '../input/input';
import { h } from './ui';

export class TouchPad {
  el: HTMLElement; base: HTMLElement; knob: HTMLElement; useBtn!: HTMLElement; skillBtns: HTMLElement[] = [];
  constructor(public input: InputSys, root: HTMLElement, public g: any) {
    this.base = h('div.tbase'); this.knob = h('div.tknob');
    const stick = h('div.tstick');
    let sid = -1, ox = 0, oy = 0;
    const R = 55;
    stick.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch' || sid !== -1) return; sid = e.pointerId; ox = e.clientX; oy = e.clientY; stick.setPointerCapture(sid); this.base.style.display = this.knob.style.display = 'block'; this.base.style.left = this.knob.style.left = ox + 'px'; this.base.style.top = this.knob.style.top = oy + 'px'; input.touchStick(0, 0); input.touch.anyPress = true; });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId !== sid) return; let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy); if (l > R) { ox += dx * (1 - R / l); oy += dy * (1 - R / l); dx *= R / l; dy *= R / l; this.base.style.left = ox + 'px'; this.base.style.top = oy + 'px'; } this.knob.style.left = ox + dx + 'px'; this.knob.style.top = oy + dy + 'px'; input.touchStick(dx / R, dy / R); });
    const end = (e: PointerEvent) => { if (e.pointerId !== sid) return; sid = -1; this.base.style.display = this.knob.style.display = 'none'; input.touchStick(0, 0); };
    stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    const mk = (label: string, bit: number, right: number, bottom: number, size: number, aim = false) => {
      const b = h('div.tbtn', { style: `right:calc(${right}px + var(--sar));bottom:calc(${bottom}px + var(--sab));width:${size}px;height:${size}px` }, label);
      let pid = -1, bx = 0, by = 0;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; b.setPointerCapture(pid); bx = e.clientX; by = e.clientY; b.classList.add('on'); input.touchBtn(bit, true); });
      if (aim) b.addEventListener('pointermove', (e) => { if (e.pointerId !== pid) return; const dx = e.clientX - bx, dy = e.clientY - by; input.touchAim(dx / 40, dy / 40, Math.hypot(dx, dy) > 14); });
      const up = (e: PointerEvent) => { if (e.pointerId !== pid) return; pid = -1; b.classList.remove('on'); input.touchBtn(bit, false); if (aim) input.touchAim(0, 0, false); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      return b;
    };
    const s = Math.max(0.8, Math.min(1.25, innerHeight / 400));
    const atk = mk('STRIKE', BTN.ATK, 24 * s, 28 * s, 84 * s, true);
    const heavy = mk('HEAVY', BTN.HEAVY, 118 * s, 20 * s, 60 * s, true);
    const dodge = mk('ROLL', BTN.DODGE, 30 * s, 122 * s, 62 * s);
    const block = mk('BLOCK', BTN.BLOCK, 114 * s, 96 * s, 52 * s);
    this.useBtn = mk('USE', BTN.USE, 182 * s, 84 * s, 54 * s);
    const flask = mk('FLASK', BTN.FLASK, 190 * s, 20 * s, 48 * s);
    this.skillBtns = [mk('1', BTN.S1, 106 * s, 170 * s, 44 * s), mk('2', BTN.S2, 164 * s, 158 * s, 44 * s), mk('3', BTN.S3, 34 * s, 198 * s, 44 * s)];
    this.petBtn = mk('PET', BTN.PET, 218 * s, 150 * s, 40 * s);
    const menu = h('div.tbtn', { style: `right:calc(${10 * s}px + var(--sar));top:calc(${8 * s}px + var(--sat));width:${44 * s}px;height:${44 * s}px;border-radius:20%` }, '≡');
    menu.addEventListener('pointerdown', (e) => { e.preventDefault(); input.touch.nav.menu = true; input.touch.anyPress = true; input.touchUsed = true; });
    this.el = h('div.tc', null, stick, this.base, this.knob, atk, heavy, dodge, block, this.useBtn, flask, ...this.skillBtns, this.petBtn, menu);
    root.append(this.el);
    addEventListener('touchstart', () => { input.touchUsed = true; input.touch.anyPress = true; input.touch.lastUsed = input.now; }, { passive: true });
  }
  petBtn!: HTMLElement;
  update() {
    const l = this.g.locals[0]; if (!l || l.dev.type !== 'touch') return; const pl = l.ent.pl;
    this.useBtn.style.opacity = pl.prompt ? '1' : '0.25'; this.useBtn.textContent = pl.prompt ? 'USE' : '';
    this.petBtn.style.display = pl.char.pet ? '' : 'none'; this.petBtn.style.opacity = pl.petCd > 0 ? '0.3' : '1';
    for (let i = 0; i < 3; i++) { const id = pl.char.slots[i]; this.skillBtns[i].style.display = id ? '' : 'none'; this.skillBtns[i].style.opacity = pl.cds[i] > 0 ? '0.3' : '1'; const b = this.skillBtns[i] as any; if (b._id !== id) { b._id = id; b.style.backgroundImage = id ? `url(${skillIcon(id)})` : ''; b.style.backgroundSize = '62%'; b.style.backgroundRepeat = 'no-repeat'; b.style.backgroundPosition = 'center'; b.style.imageRendering = 'pixelated'; b.textContent = id ? '' : String(i + 1); } }
  }
}
