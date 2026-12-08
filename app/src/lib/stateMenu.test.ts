import { expect, test } from 'vitest'
import { stateChoices, stateItemLabel } from './stateMenu'
import type { StateView } from './types'

function st(keyword: string, color: string, finished = false): StateView {
  return { keyword, color, finished, inCycle: true }
}

const defaults = [st('TODO', 'grey'), st('DOING', 'amber'), st('WAITING', 'violet'), st('DONE', 'green', true)]
const keys = (states: StateView[]) => states.map((s) => s.keyword)

test('the list holds every other state in Settings order, the current one left out', () => {
  expect(keys(stateChoices(defaults, 'TODO'))).toEqual(['DOING', 'WAITING', 'DONE'])
  expect(keys(stateChoices(defaults, 'DONE'))).toEqual(['TODO', 'DOING', 'WAITING'])
})

test('a current keyword that is no longer a state leaves every state in the list', () => {
  expect(keys(stateChoices(defaults, 'LATER'))).toEqual(['TODO', 'DOING', 'WAITING', 'DONE'])
})

test('the list follows the order the states have in Settings now', () => {
  const reordered = [defaults[3], defaults[0], defaults[1], defaults[2]]
  expect(keys(stateChoices(reordered, 'DOING'))).toEqual(['DONE', 'TODO', 'WAITING'])
})

test('the items keep their states, colors included', () => {
  expect(stateChoices(defaults, 'TODO')[0]).toEqual(st('DOING', 'amber'))
})

test('an item is named after the state it sets', () => {
  expect(stateItemLabel('DOING')).toBe('Set to DOING')
})
