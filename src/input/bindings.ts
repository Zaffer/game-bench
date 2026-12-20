// Default bindings, glyph tables and device-family detection. Pure data: no DOM access here.
import { Btn, type BtnName, type DeviceKind, type UiAction } from '../core/types';

/** Bit index (0..14) for a single-bit Btn mask. */
export function btnBit(mask: number): number { return 31 - Math.clz32(mask); }
export const BTN_COUNT = 15;

// ---------------------------------------------------------------- keyboard
/** event.code -> gameplay Btn mask. */
export const KEY_BTN: Record<string, number> = {
  Space: Btn.Dodge,
  ShiftLeft: Btn.Block, ShiftRight: Btn.Block,
  Digit1: Btn.Art1, Digit2: Btn.Art2, Digit3: Btn.Art3,
  Numpad1: Btn.Art1, Numpad2: Btn.Art2, Numpad3: Btn.Art3,
  KeyE: Btn.Interact,
  KeyQ: Btn.Flask,
  KeyR: Btn.Item,
  KeyT: Btn.ItemNext,
  KeyF: Btn.Lantern,
  KeyC: Btn.PetCmd,
  Tab: Btn.Journal, KeyJ: Btn.Journal,
  Escape: Btn.Pause,
  // keyboard-only alternates (trackpads, one-handed play): pressing either parks mouse aim until the mouse is used again
  KeyK: Btn.Attack, KeyL: Btn.Heavy,
};
/** Keys that are keyboard stand-ins for mouse buttons (they switch mouse aim off). */
export const KEY_PARKS_MOUSE: Record<string, 1> = { KeyK: 1, KeyL: 1 };

export const DIR_UP = 0, DIR_DOWN = 1, DIR_LEFT = 2, DIR_RIGHT = 3;
/** event.code -> direction index (movement in play, navigation in menus). */
export const KEY_DIR: Record<string, number> = {
  KeyW: DIR_UP, ArrowUp: DIR_UP,
  KeyS: DIR_DOWN, ArrowDown: DIR_DOWN,
  KeyA: DIR_LEFT, ArrowLeft: DIR_LEFT,
  KeyD: DIR_RIGHT, ArrowRight: DIR_RIGHT,
};
export const DIR_ACTION: UiAction[] = ['up', 'down', 'left', 'right'];

/** event.code -> UI action (Escape is handled separately: cancel while a menu is open, otherwise menu). */
export const KEY_UI: Record<string, UiAction> = {
  Enter: 'confirm', NumpadEnter: 'confirm', Space: 'confirm', KeyE: 'confirm',
  Backspace: 'cancel',
  KeyZ: 'tabL', PageUp: 'tabL',
  KeyX: 'tabR', PageDown: 'tabR',
  Tab: 'journal', KeyJ: 'journal',
  KeyR: 'alt', KeyF: 'alt2',
};

// ---------------------------------------------------------------- gamepad (W3C "standard" mapping indices)
export const PB_A = 0, PB_B = 1, PB_X = 2, PB_Y = 3, PB_LB = 4, PB_RB = 5, PB_LT = 6, PB_RT = 7, PB_VIEW = 8, PB_START = 9,
  PB_L3 = 10, PB_R3 = 11, PB_UP = 12, PB_DOWN = 13, PB_LEFT = 14, PB_RIGHT = 15, PB_HOME = 16;
export const PAD_BUTTONS = 17;
/** standard button index -> gameplay Btn mask */
export const PAD_BTN = new Int32Array(PAD_BUTTONS);
PAD_BTN[PB_A] = Btn.Interact; PAD_BTN[PB_B] = Btn.Dodge; PAD_BTN[PB_X] = Btn.Art1; PAD_BTN[PB_Y] = Btn.Art2;
PAD_BTN[PB_LB] = Btn.Block; PAD_BTN[PB_RB] = Btn.Attack; PAD_BTN[PB_LT] = Btn.Art3; PAD_BTN[PB_RT] = Btn.Heavy;
PAD_BTN[PB_VIEW] = Btn.Journal; PAD_BTN[PB_START] = Btn.Pause; PAD_BTN[PB_L3] = Btn.PetCmd; PAD_BTN[PB_R3] = Btn.Lantern;
PAD_BTN[PB_UP] = Btn.Flask; PAD_BTN[PB_DOWN] = Btn.Lantern; PAD_BTN[PB_LEFT] = Btn.ItemNext; PAD_BTN[PB_RIGHT] = Btn.Item;

/** standard button index -> UI action ('' = none; d-pad handled as directions with repeat) */
export const PAD_UI: (UiAction | '')[] = ['confirm', 'cancel', 'alt', 'alt2', 'tabL', 'tabR', '', '', 'journal', 'menu', '', '', '', '', '', '', ''];

export const STICK_DEADZONE = 0.22, STICK_OUTER = 0.95, AIM_DEADZONE = 0.3;
export const TRIGGER_ON = 0.35, TRIGGER_OFF = 0.25;
export const UI_STICK_ON = 0.6, UI_STICK_OFF = 0.4;
export const REPEAT_FIRST_MS = 320, REPEAT_NEXT_MS = 110;

export function padFamily(id: string): DeviceKind {
  const s = id.toLowerCase();
  if (/054c|sony|playstation|dualshock|dualsense|ps[345]\b|wireless controller/.test(s)) return 'ps';
  if (/057e|nintendo|switch|joy-?con|pro controller/.test(s)) return 'switch';
  return 'xbox';
}

// ---------------------------------------------------------------- glyphs
type GlyphRow = Record<BtnName, string>;
const KBM: GlyphRow = {
  Attack: 'LMB', Heavy: 'RMB', Dodge: 'Space', Block: 'Shift', Art1: '1', Art2: '2', Art3: '3', Interact: 'E', Flask: 'Q',
  Item: 'R', ItemNext: 'T', Lantern: 'F', PetCmd: 'C', Journal: 'Tab', Pause: 'Esc',
};
const XBOX: GlyphRow = {
  Attack: 'RB', Heavy: 'RT', Dodge: 'B', Block: 'LB', Art1: 'X', Art2: 'Y', Art3: 'LT', Interact: 'A', Flask: 'D↑',
  Item: 'D→', ItemNext: 'D←', Lantern: 'D↓', PetCmd: 'L3', Journal: 'View', Pause: 'Menu',
};
const PS: GlyphRow = {
  Attack: 'R1', Heavy: 'R2', Dodge: '○', Block: 'L1', Art1: '□', Art2: '△', Art3: 'L2', Interact: '✕', Flask: 'D↑',
  Item: 'D→', ItemNext: 'D←', Lantern: 'D↓', PetCmd: 'L3', Journal: 'Share', Pause: 'Options',
};
const SWITCH: GlyphRow = {
  Attack: 'R', Heavy: 'ZR', Dodge: 'A', Block: 'L', Art1: 'Y', Art2: 'X', Art3: 'ZL', Interact: 'B', Flask: 'D↑',
  Item: 'D→', ItemNext: 'D←', Lantern: 'D↓', PetCmd: 'LS', Journal: '−', Pause: '+',
};
/** Touch glyphs = the label of the on-screen button. */
export const TOUCH_LABEL: GlyphRow = {
  Attack: 'Strike', Heavy: 'Heavy', Dodge: 'Roll', Block: 'Guard', Art1: 'Art I', Art2: 'Art II', Art3: 'Art III', Interact: 'Use',
  Flask: 'Flask', Item: 'Item', ItemNext: 'Next', Lantern: 'Lamp', PetCmd: 'Pip', Journal: 'Book', Pause: 'Pause',
};
export const GLYPHS: Record<DeviceKind, GlyphRow> = { kbm: KBM, xbox: XBOX, ps: PS, switch: SWITCH, touch: TOUCH_LABEL, virtual: KBM };

type UiRow = Record<UiAction, string>;
export const UI_GLYPHS: Record<DeviceKind, UiRow> = {
  kbm: { up: '↑', down: '↓', left: '←', right: '→', confirm: 'Enter', cancel: 'Esc', tabL: 'Z', tabR: 'X', menu: 'Esc', journal: 'Tab', alt: 'R', alt2: 'F' },
  xbox: { up: 'D↑', down: 'D↓', left: 'D←', right: 'D→', confirm: 'A', cancel: 'B', tabL: 'LB', tabR: 'RB', menu: 'Menu', journal: 'View', alt: 'X', alt2: 'Y' },
  ps: { up: 'D↑', down: 'D↓', left: 'D←', right: 'D→', confirm: '✕', cancel: '○', tabL: 'L1', tabR: 'R1', menu: 'Options', journal: 'Share', alt: '□', alt2: '△' },
  switch: { up: 'D↑', down: 'D↓', left: 'D←', right: 'D→', confirm: 'B', cancel: 'A', tabL: 'L', tabR: 'R', menu: '+', journal: '−', alt: 'Y', alt2: 'X' },
  touch: { up: '', down: '', left: '', right: '', confirm: 'Tap', cancel: 'Back', tabL: '‹', tabR: '›', menu: 'Pause', journal: 'Book', alt: '', alt2: '' },
  virtual: { up: '↑', down: '↓', left: '←', right: '→', confirm: 'Enter', cancel: 'Esc', tabL: 'Z', tabR: 'X', menu: 'Esc', journal: 'Tab', alt: 'R', alt2: 'F' },
};

// ---------------------------------------------------------------- help table
export interface BindingRow { action: string; btn: BtnName | null; kbm: string; xbox: string; ps: string; switch: string; touch: string }
function row(action: string, btn: BtnName, kbm?: string, touch?: string): BindingRow {
  return { action, btn, kbm: kbm ?? KBM[btn], xbox: XBOX[btn], ps: PS[btn], switch: SWITCH[btn], touch: touch ?? TOUCH_LABEL[btn] };
}
/** The default controls, in help-screen order. Rendered by the in-game help and mirrored in AGENTS.md. */
export const DEFAULT_BINDINGS: BindingRow[] = [
  { action: 'Move', btn: null, kbm: 'WASD / Arrows', xbox: 'Left stick', ps: 'Left stick', switch: 'Left stick', touch: 'Left thumb (floating stick)' },
  { action: 'Aim', btn: null, kbm: 'Mouse', xbox: 'Right stick', ps: 'Right stick', switch: 'Right stick', touch: 'Drag the Strike button' },
  row('Strike', 'Attack', 'LMB / K'),
  row('Heavy (hold to charge)', 'Heavy', 'RMB / L'),
  row('Dodge roll', 'Dodge'),
  row('Guard / parry', 'Block'),
  row('Lantern art I', 'Art1'),
  row('Lantern art II', 'Art2'),
  row('Lantern art III', 'Art3'),
  row('Interact / revive', 'Interact'),
  row('Flask', 'Flask'),
  row('Use quick item', 'Item'),
  row('Next quick item', 'ItemNext', 'T / Mouse wheel'),
  { ...row('Shutter lantern', 'Lantern'), xbox: 'D↓ / R3', ps: 'D↓ / R3', switch: 'D↓ / RS' },
  row('Call Pip', 'PetCmd'),
  row('Journal', 'Journal', 'Tab / J'),
  row('Pause', 'Pause'),
];
