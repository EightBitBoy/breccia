import { expect, test } from 'vitest'
import appCssRaw from '../styles/app.css?raw'

// Whitespace collapsed, so a re-wrapped rule does not break a test.
const appCss = appCssRaw.replace(/\s+/g, ' ')

/** The body of the first rule whose selector is exactly `selector`. */
const ruleBody = (selector: string): string => {
  const at = appCss.indexOf(`${selector} {`)
  expect(at, `no rule ${selector}`).toBeGreaterThanOrEqual(0)
  const start = appCss.indexOf('{', at) + 1
  return appCss.slice(start, appCss.indexOf('}', start))
}

/** The value of a custom property declared in the `.daily {` rule, as a number of `unit`. */
const part = (body: string, name: string, unit: 'px' | 'em'): number => {
  const m = body.match(new RegExp(`${name}: (\\d+(?:\\.\\d+)?)${unit};`))
  expect(m, `${name} in ${unit} on .daily`).not.toBeNull()
  return Number(m![1])
}

test('the narrow-row width is the sum of the row parts', () => {
  const daily = ruleBody('.daily')
  const gap = part(daily, '--daily-gap', 'px')
  const check = part(daily, '--daily-check', 'px')
  const textMin = `${part(daily, '--daily-text-min', 'em')}em`
  const dot = part(daily, '--daily-dot-w', 'px')
  const streak = part(daily, '--daily-streak-w', 'px')

  expect(daily).toContain('gap: var(--daily-gap);')
  const checkbox = ruleBody(".daily input[type='checkbox']")
  expect(checkbox).toContain('width: var(--daily-check);')
  expect(checkbox).toContain('height: var(--daily-check);')
  expect(ruleBody('.daily .daily-text, .daily .daily-edit')).toContain('min-width: var(--daily-text-min);')
  expect(ruleBody('.daily-dot')).toContain('width: var(--daily-dot-w);')
  expect(ruleBody('.daily-dots')).toContain('min-width: var(--daily-dot-w);')
  expect(ruleBody('.daily-streak-slot')).toContain('min-width: var(--daily-streak-w);')

  expect(appCss).toContain(`@container daily (width < calc(${textMin} + ${check + 3 * gap + dot + streak}px))`)
})
