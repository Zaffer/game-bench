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
