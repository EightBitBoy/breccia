import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  addDays,
  daysBetween,
  dayDots,
  dotKey,
  dotLabel,
  dotRefocus,
  dotStop,
  dotStrip,
  dotFocusTo,
  firstDotShown,
  periodDay,
  streak,
  streakLabel,
  DEFAULT_RESET,
  addShown,
  dailiesItem,
  dailyEntries,
  deleteQuestion,
  doneLabel,
  dropPlace,
  editOutcome,
  groups,
  isChecked,
  lastReset,
  moveTarget,
  nextReset,
  parseReset,
  PendingRefocus,
  resetCommit,
  resetProblem,
  stampOf,
  stepTarget,
  tickedTip,
} from './dailies'
import type { DailyView } from './types'

const d = (day: number, h: number, m: number, month = 10) => new Date(2026, month, day, h, m)
const daily = (id: number, checked: string | null = null): DailyView => ({ id, text: `d${id}`, checked, done: [], nested: false })

describe('lastReset', () => {
  it('midnight', () => {
    expect(DEFAULT_RESET).toBe('00:00')
    expect(lastReset(d(18, 7, 42), '00:00')).toBe('2026-11-18 00:00')
    expect(lastReset(d(18, 0, 0), '00:00')).toBe('2026-11-18 00:00')
    expect(lastReset(d(18, 23, 59), '00:00')).toBe('2026-11-18 00:00')
  })
  it('04:00 before and after the reset', () => {
    expect(lastReset(d(18, 3, 59), '04:00')).toBe('2026-11-17 04:00')
    expect(lastReset(d(18, 4, 0), '04:00')).toBe('2026-11-18 04:00')
  })
  it('crosses a month start', () => {
    expect(lastReset(new Date(2026, 11, 1, 1, 0), '04:00')).toBe('2026-11-30 04:00')
  })
  it('stampOf pads', () => {
    expect(stampOf(new Date(2026, 0, 5, 7, 3))).toBe('2026-01-05 07:03')
  })
})

describe('isChecked', () => {
  it('owner example at 04:00', () => {
    expect(isChecked('2026-11-18 01:30', d(18, 3, 59), '04:00')).toBe(true)
    expect(isChecked('2026-11-18 01:30', d(18, 4, 0), '04:00')).toBe(false)
    expect(isChecked('2026-11-17 23:00', d(18, 2, 0), '04:00')).toBe(true)
  })
  it('null is never checked', () => {
    expect(isChecked(null, d(18, 9, 0), '00:00')).toBe(false)
  })
  it('a sleeping PC', () => {
    expect(isChecked('2026-11-17 22:00', d(18, 9, 0), '00:00')).toBe(false)
  })
  it('clock set back or forward', () => {
    expect(isChecked('2026-11-18 08:00', d(17, 23, 0), '00:00')).toBe(true)
    expect(isChecked('2026-11-18 08:00', d(19, 9, 0), '00:00')).toBe(false)
  })
})

describe('nextReset', () => {
  it('is later today or tomorrow', () => {
    expect(nextReset(d(18, 7, 42), '04:00').getTime()).toBe(d(19, 4, 0).getTime())
    expect(nextReset(d(18, 3, 0), '04:00').getTime()).toBe(d(18, 4, 0).getTime())
    expect(nextReset(d(18, 4, 0), '04:00').getTime()).toBe(d(19, 4, 0).getTime())
  })
  it('crosses a month end', () => {
    expect(nextReset(d(30, 12, 0), '00:00').getTime()).toBe(new Date(2026, 11, 1, 0, 0).getTime())
  })
})

describe('groups', () => {
  it('keeps file order in each group', () => {
    const list = [daily(1, '2026-11-18 01:00'), daily(2), daily(3, '2026-11-18 02:00'), daily(4)]
    const g = groups(list, d(18, 9, 0), '00:00')
    expect(g.open.map((x) => x.id)).toEqual([2, 4])
    expect(g.checked.map((x) => x.id)).toEqual([1, 3])
  })
})

describe('dailyEntries', () => {
  const g = { open: [daily(2), daily(4)], checked: [daily(1), daily(3)] }
  const keys = (doneOpen: boolean, allDone = false, gr = g) => dailyEntries(gr, allDone, doneOpen).map((e) => e.key)
  it('collapsed: the open dailies, then the Done header; the ticked ones are hidden', () => {
    expect(keys(false)).toEqual([2, 4, 'fold'])
  })
  it('expanded: the ticked ones follow the header', () => {
    expect(keys(true)).toEqual([2, 4, 'fold', 1, 3])
  })
  it('the header counts the ticked ones and says whether it is open', () => {
    const fold = dailyEntries(g, false, true).find((e) => e.key === 'fold')
    expect(fold).toMatchObject({ count: 2, open: true })
  })
  it('no header without ticked dailies', () => {
    expect(keys(true, false, { open: g.open, checked: [] })).toEqual([2, 4])
  })
  it('all done: the note comes before the header', () => {
    expect(keys(false, true, { open: [], checked: g.checked })).toEqual(['done', 'fold'])
  })
  it('the label', () => {
    expect(doneLabel(1)).toBe('Done (1)')
    expect(doneLabel(3)).toBe('Done (3)')
  })
})

describe('addShown', () => {
  it('hidden until the + opens it', () => {
    expect(addShown([daily(1)], false)).toBe(false)
    expect(addShown([daily(1)], true)).toBe(true)
  })
  it('shown at once with no dailies, but not before the list has loaded', () => {
    expect(addShown([], false)).toBe(true)
    expect(addShown(null, false)).toBe(false)
  })
})

describe('editOutcome', () => {
  const row = { ...daily(1), text: 'Water the plants' }
  it('a changed text is saved, trimmed', () => {
    expect(editOutcome(row, '  Water the roses ')).toEqual({ kind: 'edit', text: 'Water the roses' })
  })
  it('an unchanged text changes nothing', () => {
    expect(editOutcome(row, 'Water the plants ')).toEqual({ kind: 'none' })
  })
  it('an emptied text asks to delete the daily', () => {
    expect(editOutcome(row, '')).toEqual({ kind: 'delete' })
    expect(editOutcome(row, '   ')).toEqual({ kind: 'delete' })
  })
})

describe('moveTarget', () => {
  // file order 1..5; open group is 1, 3, 5
  const list = [1, 2, 3, 4, 5].map((i) => daily(i))
  const group = [1, 3, 5]
  it('to the first place', () => {
    expect(moveTarget(list, group, 5, 0)).toBe(1)
  })
  it('to a middle place', () => {
    expect(moveTarget(list, group, 5, 1)).toBe(3)
  })
  it('to the last place goes before the next daily after the group, or null', () => {
    expect(moveTarget(list, [1, 3], 1, 1)).toBe(4)
    expect(moveTarget(list, group, 1, 2)).toBe(null)
  })
  it('nothing changes', () => {
    expect(moveTarget(list, group, 3, 1)).toBeUndefined()
    expect(moveTarget(list, group, 5, 2)).toBeUndefined()
    expect(moveTarget(list, group, 1, 0)).toBeUndefined()
    expect(moveTarget(list, [1], 1, 0)).toBeUndefined()
  })
  it('a place past the end of the group is the end', () => {
    expect(moveTarget(list, group, 5, 9)).toBeUndefined()
    expect(moveTarget(list, group, 1, 9)).toBe(null)
    expect(moveTarget(list, [1, 3], 1, 9)).toBe(4)
  })
  it('a negative place is the start', () => {
    expect(moveTarget(list, group, 5, -3)).toBe(1)
  })
  it('an id outside the group is not guarded (the view only moves a daily within its own group)', () => {
    expect(moveTarget(list, group, 2, 0)).toBe(1)
  })
})

describe('dailiesItem', () => {
  const now = d(18, 9, 0)
  it('null for null and empty', () => {
    expect(dailiesItem(null, now, '00:00', false)).toBeNull()
    expect(dailiesItem([], now, '00:00', false)).toBeNull()
  })
  it('counts the open ones', () => {
    const list = [daily(1, '2026-11-18 01:00'), daily(2), daily(3)]
    expect(dailiesItem(list, now, '00:00', true)).toEqual({
      id: 'dailies',
      side: 'left',
      order: 20,
      text: 'Dailies 2 open',
      action: true,
      pressed: true,
      tip: 'Open Dailies',
      progress: null,
      tone: 'normal',
    })
  })
  it('all done', () => {
    const list = [daily(1, '2026-11-18 01:00')]
    expect(dailiesItem(list, now, '00:00', false)).toEqual({
      id: 'dailies',
      side: 'left',
      order: 20,
      text: 'Dailies ✓',
      action: true,
      pressed: false,
      tip: 'Open Dailies',
      label: 'Dailies: all done',
      progress: null,
      tone: 'normal',
    })
  })
})

describe('parseReset', () => {
  it('accepts H:MM and HH:MM', () => {
    expect(parseReset('4:00')).toBe('04:00')
    expect(parseReset(' 23:59 ')).toBe('23:59')
    expect(parseReset('0:00')).toBe('00:00')
    expect(resetProblem('4:00')).toBeNull()
  })
  it('refuses the rest', () => {
    for (const t of ['24:00', '7:60', '0400', '']) {
      expect(parseReset(t)).toBeNull()
      expect(resetProblem(t)).toBe('Enter a time from 00:00 to 23:59, such as 04:00.')
    }
  })
})

describe('resetCommit', () => {
  it('sends a new time, tidies the same one, and ignores what is no time', () => {
    expect(resetCommit('4:30', '04:00', false)).toEqual({ send: '04:30' })
    expect(resetCommit('4:00', '04:00', false)).toBe('tidy')
    expect(resetCommit('24:00', '04:00', false)).toBeNull()
  })
  it('writes the shown time when the file holds a reset that is no time', () => {
    // The file says "24:00": Breccia reads 00:00 and says so on every load until the file is written.
    expect(resetCommit('00:00', '00:00', true)).toEqual({ send: '00:00' })
    expect(resetCommit('0:00', '00:00', true)).toEqual({ send: '00:00' })
    expect(resetCommit('5:00', '00:00', true)).toEqual({ send: '05:00' })
    expect(resetCommit('nope', '00:00', true)).toBeNull()
  })
})

describe('tickedTip', () => {
  it('names the time for a tick made today, the date too for another day', () => {
    expect(tickedTip('2026-11-18 07:42', d(18, 9, 0))).toBe('Ticked at 07:42')
    expect(tickedTip('2026-11-17 23:05', d(18, 9, 0))).toBe('Ticked on 17 Nov 2026 at 23:05')
    expect(tickedTip('2026-11-19 06:00', d(18, 9, 0))).toBe('Ticked on 19 Nov 2026 at 06:00')
  })
  it('is empty for a daily never ticked', () => {
    expect(tickedTip(null, d(18, 9, 0))).toBe('')
  })
})

describe('deleteQuestion', () => {
  it('names the daily, and the lines under it when there are some', () => {
    expect(deleteQuestion({ id: 1, text: 'Check emails', checked: null, done: [], nested: false })).toBe(
      "Delete the daily 'Check emails'?",
    )
    expect(deleteQuestion({ id: 1, text: 'Check emails', checked: null, done: [], nested: true })).toBe(
      "Delete the daily 'Check emails' and the lines written under it?",
    )
  })
})

describe('dropPlace', () => {
  it('is the place among the other dailies of the group', () => {
    expect(dropPlace([1, 2, 3], 3, 1, false)).toBe(0)
    expect(dropPlace([1, 2, 3], 1, 3, true)).toBe(2)
    expect(dropPlace([1, 2, 3], 1, 3, false)).toBe(1)
    expect(dropPlace([1, 2, 3], 2, 1, true)).toBe(1)
  })
  it('is null over the dragged daily itself or outside the group', () => {
    expect(dropPlace([1, 2, 3], 2, 2, true)).toBeNull()
    expect(dropPlace([1, 2, 3], 2, 9, true)).toBeNull()
  })
})

describe('stepTarget', () => {
  const list = [daily(1), daily(2), daily(3, '2026-11-18 07:00'), daily(4)]
  const now = d(18, 9, 0)
  const open = groups(list, now, DEFAULT_RESET).open.map((x) => x.id)
  it('moves one place up or down within the group', () => {
    expect(open).toEqual([1, 2, 4])
    expect(stepTarget(list, open, 2, -1)).toBe(1)
    expect(stepTarget(list, open, 1, 1)).toBe(4)
    expect(stepTarget(list, open, 2, 1)).toBeNull()
  })
  it("is undefined at the group's edge", () => {
    expect(stepTarget(list, open, 1, -1)).toBeUndefined()
    expect(stepTarget(list, open, 4, 1)).toBeUndefined()
  })
})

const cases: { at: string; reset: string; day: string }[] = JSON.parse(
  readFileSync(new URL('../../../crates/core/tests/it/period_day_cases.json', import.meta.url), 'utf8'),
)
const dt = (stamp: string) => {
  const [d, t] = stamp.split(' ')
  const [y, mo, da] = d.split('-').map(Number)
  const [h, mi] = t.split(':').map(Number)
  return new Date(y, mo - 1, da, h, mi)
}
const dailyOf = (checked: string | null, done: { from: string; to: string }[]) =>
  ({ id: 1, text: 'x', checked, done, nested: false }) as import('./types').DailyView
const run = (from: string, to: string) => ({ from, to })

describe('periodDay', () => {
  it('has rows', () => expect(cases.length).toBe(8))
  for (const c of cases) {
    it(`${c.at} with reset ${c.reset} is ${c.day}`, () => expect(periodDay(dt(c.at), c.reset)).toBe(c.day))
  }
})

describe('daysBetween', () => {
  it('counts whole days', () => {
    expect(daysBetween('2026-12-01', '2026-12-02')).toBe(1)
    expect(daysBetween('2026-12-02', '2026-12-02')).toBe(0)
    expect(daysBetween('2025-12-31', '2026-01-01')).toBe(1)
  })
})

describe('addDays', () => {
  it('adds and subtracts days', () => {
    expect(addDays('2026-12-01', 1)).toBe('2026-12-02')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})

describe('dayDots', () => {
  const done = [run('2026-11-24', '2026-11-24'), run('2026-11-26', '2026-11-28'), run('2026-12-01', '2026-12-01')]
  const now = dt('2026-12-02 09:00')
  it('shows ten days, today last', () => {
    const dots = dayDots(dailyOf(null, done), now, '00:00', 10)
    expect(dots.map((x) => x.day)[0]).toBe('2026-11-23')
    expect(dots.at(-1)).toEqual({ day: '2026-12-02', done: false, today: true })
    expect(dots.length).toBe(10)
    expect(dots.filter((x) => x.done).map((x) => x.day)).toEqual([
      '2026-11-24', '2026-11-26', '2026-11-27', '2026-11-28', '2026-12-01',
    ])
  })
  it('fills today when ticked', () => {
    expect(dayDots(dailyOf('2026-12-02 08:00', done), now, '00:00', 10).at(-1)?.done).toBe(true)
  })
  it('ignores a done run holding today when not ticked', () => {
    const d = dailyOf(null, [run('2026-12-01', '2026-12-02')])
    expect(dayDots(d, now, '00:00', 3).at(-1)?.done).toBe(false)
  })
  it('is empty for 0 days', () => expect(dayDots(dailyOf(null, done), now, '00:00', 0)).toEqual([]))
  it('ends on yesterday at 01:30 with reset 04:00', () => {
    expect(dayDots(dailyOf(null, done), dt('2026-12-02 01:30'), '04:00', 3).at(-1)?.day).toBe('2026-12-01')
  })
  it("a plain checked date after today shows today's dot done at once", () => {
    const now = new Date(2026, 11, 2, 1, 0)
    const d = dailyOf('2026-12-02 00:00', [run('2026-12-02', '2026-12-02')])
    expect(dayDots(d, now, '04:00', 3).at(-1)).toEqual({ day: '2026-12-01', done: true, today: true })
    expect(streak(d, now, '04:00')).toBe(1)
  })
})

describe('streak', () => {
  const now = dt('2026-12-02 09:00')
  it('counts a very long run from the run itself', () => {
    expect(streak(dailyOf(null, [run('2000-01-01', '2026-12-01')]), now, '00:00')).toBe(9832)
    expect(streak(dailyOf('2026-12-02 08:00', [run('2000-01-01', '2026-12-01')]), now, '00:00')).toBe(9833)
  })
  const r = [run('2026-11-26', '2026-12-01')]
  it('counts from yesterday when not ticked', () => expect(streak(dailyOf(null, r), now, '00:00')).toBe(6))
  it('counts today when ticked', () => expect(streak(dailyOf('2026-12-02 08:00', r), now, '00:00')).toBe(7))
  it('is 0 after a gap', () => expect(streak(dailyOf(null, [run('2026-11-26', '2026-11-30')]), now, '00:00')).toBe(0))
  it('is 1 with only today', () => expect(streak(dailyOf('2026-12-02 08:00', []), now, '00:00')).toBe(1))
  it('uses runs beyond the shown days', () =>
    expect(streak(dailyOf(null, [run('2026-10-23', '2026-12-01')]), now, '00:00')).toBe(40))
})

describe('dotStrip', () => {
  const now = dt('2026-12-02 09:00')
  const r = [run('2026-11-26', '2026-12-01')]
  it('is null when no days are shown, whatever the streak', () =>
    expect(dotStrip(dailyOf(null, r), now, '00:00', 0)).toBeNull())
  it('holds the dots and the streak', () => {
    const s = dotStrip(dailyOf(null, r), now, '00:00', 3)
    expect(s?.dots.map((x) => x.day)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02'])
    expect(s?.streak).toBe(6)
  })
})

describe('labels', () => {
  it('names a dot', () => {
    expect(dotLabel({ day: '2026-11-30', done: true, today: false })).toBe('Mon 30 Nov: done')
    expect(dotLabel({ day: '2026-12-01', done: false, today: false })).toBe('Tue 1 Dec: missed')
    expect(dotLabel({ day: '2026-12-02', done: true, today: true })).toBe('Today: done')
  })
  it('names a streak', () => {
    expect(streakLabel(1)).toBe('1 day in a row')
    expect(streakLabel(12)).toBe('12 days in a row')
  })
})

describe('dotKey', () => {
  it('moves between the days and stops at the ends', () => {
    expect(dotKey('ArrowLeft', 0, 10)).toBe(0)
    expect(dotKey('ArrowLeft', 5, 10)).toBe(4)
    expect(dotKey('ArrowRight', 5, 10)).toBe(6)
    expect(dotKey('ArrowRight', 9, 10)).toBe(9)
    expect(dotKey('Home', 5, 10)).toBe(0)
    expect(dotKey('End', 2, 10)).toBe(9)
  })
  it('leaves other keys to the browser and the row', () => {
    expect(dotKey('a', 2, 10)).toBeNull()
    expect(dotKey('ArrowUp', 2, 10)).toBeNull()
    expect(dotKey(' ', 2, 10)).toBeNull()
    expect(dotKey('Enter', 2, 10)).toBeNull()
  })
  it('stops at the first dot that shows in a short row', () => {
    expect(dotKey('ArrowLeft', 3, 10, 3)).toBe(3)
    expect(dotKey('ArrowLeft', 5, 10, 3)).toBe(4)
    expect(dotKey('Home', 7, 10, 3)).toBe(3)
    expect(dotKey('ArrowLeft', 1, 10, 3)).toBe(3)
    expect(dotKey('End', 4, 10, 3)).toBe(9)
    expect(dotKey('Home', 0, 1, 0)).toBe(0)
    expect(dotKey('ArrowLeft', 0, 1, 0)).toBe(0)
  })
  it(
    'moves Space and Enter on a hidden dot to the first dot that shows, and leaves them alone on a dot that shows',
    () => {
      expect(dotKey(' ', 1, 10, 3)).toBe(3)
      expect(dotKey('Enter', 0, 10, 3)).toBe(3)
      expect(dotKey(' ', 4, 10, 3)).toBeNull()
      expect(dotKey('Enter', 3, 10, 3)).toBeNull()
    },
  )
  it('with a modifier held moves only Space and Enter off a hidden dot', () => {
    expect(dotKey(' ', 1, 10, 3, true)).toBe(3)
    expect(dotKey('Enter', 2, 10, 3, true)).toBe(3)
    expect(dotKey(' ', 4, 10, 3, true)).toBeNull()
    expect(dotKey('ArrowLeft', 5, 10, 3, true)).toBeNull()
    expect(dotKey('Home', 5, 10, 3, true)).toBeNull()
    expect(dotKey('End', 5, 10, 3, true)).toBeNull()
  })
})

describe('firstDotShown', () => {
  it('is the first dot whose left edge is inside the strip, with half a pixel of slack', () => {
    expect(firstDotShown(100, [58, 72, 86, 100, 114])).toBe(3)
    expect(firstDotShown(100, [97, 111])).toBe(1)
    expect(firstDotShown(100, [99.6, 113.6])).toBe(0)
    expect(firstDotShown(100, [50])).toBe(0)
  })
})

describe('dotFocusTo', () => {
  it('keeps a clipped dot a pointer pressed, and moves any other focus to the first dot that shows', () => {
    expect(dotFocusTo(2, 3, true)).toBe(2)
    expect(dotFocusTo(2, 3, false)).toBe(3)
    expect(dotFocusTo(5, 3, false)).toBe(5)
    expect(dotFocusTo(0, 0, false)).toBe(0)
  })
})

describe('dotStop', () => {
  it('is yesterday until a dot was used, then the dot last used', () => {
    expect(dotStop(10, null)).toBe(8)
    expect(dotStop(1, null)).toBe(0)
    expect(dotStop(10, 3)).toBe(3)
    expect(dotStop(5, 7)).toBe(3)
  })
})

describe('dotRefocus', () => {
  it('waits for the answer while the dot keeps the focus or has lost it with the list unchanged and the dot gone', () => {
    expect(dotRefocus(false, 'dot', true, false, false)).toBe('wait')
    expect(dotRefocus(false, 'lost', false, false, false)).toBe('wait')
  })
  it('gives the focus back to the dot when the redrawn list dropped it', () => {
    expect(dotRefocus(true, 'lost', true, true, true)).toBe('dot')
    expect(dotRefocus(false, 'lost', true, false, false)).toBe('dot')
  })
  it('falls back to the Done header when the row went into the closed Done section', () => {
    expect(dotRefocus(true, 'lost', false, true, true)).toBe('fold')
  })
  it('is done when the dot kept the focus through the answer, the focus went elsewhere, or nothing is left', () => {
    expect(dotRefocus(true, 'dot', true, false, false)).toBe('done')
    expect(dotRefocus(false, 'elsewhere', true, true, false)).toBe('done')
    expect(dotRefocus(true, 'elsewhere', true, true, false)).toBe('done')
    expect(dotRefocus(true, 'lost', false, false, false)).toBe('done')
    expect(dotRefocus(true, 'lost', false, true, false)).toBe('done')
  })
})

describe('PendingRefocus', () => {
  it('a click that settles with no new list drops it', () => {
    const a: DailyView[] = []
    const p = new PendingRefocus()
    const r = p.start(1, '2026-11-04', a)
    expect(p.current).toBe(r)
    p.settled(r, a)
    expect(p.current).toBeNull()
  })
  it('a click whose answer brought a list keeps it for the redraw', () => {
    const a: DailyView[] = []
    const b: DailyView[] = []
    const p = new PendingRefocus()
    const r = p.start(1, '2026-11-04', a)
    p.settled(r, b)
    expect(p.current).toBe(r)
  })
  it('an older click settling leaves a newer one', () => {
    const a: DailyView[] = []
    const p = new PendingRefocus()
    const r1 = p.start(1, '2026-11-04', a)
    const r2 = p.start(1, '2026-11-05', a)
    p.settled(r1, a)
    expect(p.current).toBe(r2)
  })
})
