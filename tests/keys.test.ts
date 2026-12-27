import { test, expect } from 'bun:test'
import { defaultKeys, actionsByCode, assignKey, canBind, keyActions, keyName, readKeys } from '../src/bindings'
import { readProfile } from '../src/profile'

test('remapping an occupied key exchanges assignments without changing the defaults', () => {
  for (const action of keyActions) {
    for (const other of keyActions) {
      const keys = assignKey(defaultKeys, action, defaultKeys[other])
      expect(keys[action]).toBe(defaultKeys[other])
      expect(keys[other]).toBe(defaultKeys[action])
      expect(readKeys(keys)).toEqual(keys)
    }
  }
})
test('explicit bindings override secondary shortcuts and an invalid keymap falls back as a whole', () => {
  const keys = assignKey(defaultKeys, 'reload', 'KeyE')
  expect(actionsByCode(keys).get('KeyE')).toBe('reload')
  expect(actionsByCode(keys).get('KeyG')).toBe('grenade')
  expect(actionsByCode(keys).has('KeyR')).toBe(false)
  expect(keyName('Numpad2')).toBe('N2')
  expect(keyName('ArrowUp')).toBe('↑')
  const load = (keys: object) => readProfile({ getItem: () => JSON.stringify({ keys }) }).keys
  expect(load(keys)).toEqual(keys)
  for (const code of ['Escape', 'KeyG', 'F11', 'constructor', '__proto__', '<button>', '', 1, null]) {
    expect(load({ ...keys, roll: code })).toEqual(defaultKeys)
  }
  expect(canBind('Escape')).toBe(false)
  expect(readKeys({ west: 'KeyE' })).toEqual(defaultKeys)
})

test('denied, malformed and stale local storage leave playable defaults', () => {
  const blocked = readProfile({
    getItem() {
      throw new Error('blocked')
    },
  })
  expect(blocked.mode).toBe('regular')
  expect(readProfile({ getItem: () => '{bad json' }).loadout).toBe('carbine')
  const legacy = readProfile({
    getItem: () =>
      JSON.stringify({
        best: -1,
        bestWave: 1.1,
        mission: -2,
        mode: 'retired',
        graphics: 'gone',
        records: { relay: -1 },
        veteran: { relay: true },
        speed: { relay: true },
        range: { smg: -1 },
        loadout: 'gone',
        outfit: 'honor',
        deadzone: 1,
        effects: 33,
        music: -1,
        radio: 0.4,
        swapPad: true,
      }),
  })
  expect(legacy.records).toEqual({})
  expect(legacy.best).toBe(0)
  expect(legacy.bestWave).toBe(0)
  expect(legacy.mission).toBe(0)
  expect(legacy.mode).toBe('regular')
  expect(legacy.graphics).toBe('auto')
  expect(legacy.veteran.relay).toBeFalsy()
  expect(legacy.speed.relay).toBeFalsy()
  expect(legacy.range.smg).toBeUndefined()
  expect(legacy.loadout).toBe('carbine')
  expect(legacy.outfit).toBe('dune')
  expect(legacy.deadzone).toBe(0.19)
  expect(legacy.effects).toBe(0.78)
  expect(legacy.music).toBe(0.56)
  expect(legacy.radio).toBe(0.4)
  expect(legacy.swapPad).toBe(true)
})
