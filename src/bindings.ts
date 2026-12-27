// Bind physical keys so movement on alternate layouts still follows key
// positions. Only game actions can be remapped. Escape always opens the map.
export const defaultKeys = {
  north: 'KeyW',
  west: 'KeyA',
  south: 'KeyS',
  east: 'KeyD',
  fireUp: 'ArrowUp',
  fireLeft: 'ArrowLeft',
  fireDown: 'ArrowDown',
  fireRight: 'ArrowRight',
  roll: 'Space',
  grenade: 'KeyG',
  strike: 'KeyQ',
  reload: 'KeyR',
  map: 'KeyM',
}

export type KeyAction = keyof typeof defaultKeys
export type Bindings = Record<KeyAction, string>
export const keyActions = Object.keys(defaultKeys) as KeyAction[]
export const moveKeys = keyActions.slice(0, 4)
export const fireKeys = keyActions.slice(4, 8)

const symbols: Record<string, string> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Space: 'Space',
  ShiftLeft: 'LShft',
  ShiftRight: 'RShft',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  BracketLeft: '[',
  BracketRight: ']',
  Minus: '−',
  Equal: '=',
  Semicolon: ';',
  Quote: "'",
  Backquote: '`',
}
export function canBind(code: unknown): code is string {
  return (
    typeof code === 'string' && (Object.hasOwn(symbols, code) || /^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(code))
  )
}
export function keyName(code: string) {
  return symbols[code] ?? code.replace(/^(Key|Digit)/, '').replace('Numpad', 'N')
}
export function readKeys(raw?: Partial<Bindings>): Bindings {
  if (!raw) return { ...defaultKeys }
  const codes = keyActions.map((action) => raw[action])
  if (!codes.every(canBind) || new Set(codes).size !== keyActions.length) return { ...defaultKeys }
  return Object.fromEntries(keyActions.map((action) => [action, raw[action]])) as Bindings
}

export function assignKey(keys: Bindings, action: KeyAction, code: string) {
  if (!canBind(code)) return keys
  const occupied = keyActions.find((k) => keys[k] === code)
  const next = { ...keys, [action]: code }
  if (occupied) next[occupied] = keys[action]
  return next
}

export function actionsByCode(keys: Bindings) {
  const result = new Map<string, KeyAction>([
    ['ShiftLeft', 'roll'],
    ['KeyE', 'grenade'],
    ['KeyP', 'map'],
  ])
  for (const action of keyActions) result.set(keys[action], action)
  return result
}
