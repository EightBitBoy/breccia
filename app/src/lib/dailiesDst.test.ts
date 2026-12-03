import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { addDays, dayDots, daysBetween, isChecked, nextReset } from './dailies'

let oldTz: string | undefined

beforeAll(() => {
  oldTz = process.env.TZ
  process.env.TZ = 'Europe/Berlin'
})
afterAll(() => {
  if (oldTz === undefined) delete process.env.TZ
  else process.env.TZ = oldTz
})

describe('summer time', () => {
  it('runs in Europe/Berlin', () => {
    expect(new Date(2026, 2, 29, 2, 30).getHours()).toBe(3)
  })
  it('a reset inside the spring gap moves forward', () => {
    const n = nextReset(new Date(2026, 2, 29, 1, 0), '02:30')
    expect(n.getTime()).toBe(new Date(2026, 2, 29, 3, 30).getTime())
    expect(n.getHours()).toBe(3)
    expect(n.getMinutes()).toBe(30)
  })
  it('after the gap a check from before it is not checked', () => {
    expect(isChecked('2026-03-29 01:50', new Date(2026, 2, 29, 3, 10), '02:30')).toBe(false)
  })
})

describe('end of summer time', () => {
  it('the first 02:30 is the next reset', () => {
    const start = new Date(Date.UTC(2026, 9, 25, 0, 0)) // 02:00 CEST, first pass
    const n = nextReset(new Date(2026, 9, 25, 1, 0), '02:30')
    expect(n.getTime()).toBe(start.getTime() + 30 * 60_000)
  })
  it('a check at the second 02:45 counts at the second 02:50', () => {
    const second245 = new Date(Date.UTC(2026, 9, 25, 1, 45))
    expect(second245.getHours()).toBe(2)
    expect(isChecked('2026-10-25 02:45', new Date(Date.UTC(2026, 9, 25, 1, 50)), '02:30')).toBe(true)
  })
})

describe('day arithmetic across summer time', () => {
  it('addDays never skips or repeats a day', () => {
    expect(addDays('2026-03-29', -1)).toBe('2026-03-28')
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26')
  })
  it('daysBetween counts whole days over the spring change', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2)
  })
  it('dayDots on 30 Mar 2026', () => {
    const d = { id: 1, text: 'x', checked: null, done: [], nested: false }
    expect(dayDots(d, new Date(2026, 2, 30, 9, 0), '00:00', 3).map((x) => x.day)).toEqual([
      '2026-03-28', '2026-03-29', '2026-03-30',
    ])
  })
})
