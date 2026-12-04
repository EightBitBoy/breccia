import { expect, test } from 'vitest'
import appCssRaw from '../styles/app.css?raw'
import dailiesViewRaw from '../components/DailiesView.svelte?raw'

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

/** Every width, padding, margin and gap declaration of a part of the row, as `selector | property: value`, sorted. */
const rowSizing = (): string[] => {
  const css = appCssRaw.replace(/\/\*[\s\S]*?\*\//g, '')
  const out: string[] = []
  // Innermost blocks only: a block with no brace inside (an at-rule's header is followed by a brace, so it never matches)
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = m[1].trim()
    if (selectors.startsWith('@')) continue
    for (const raw of selectors.split(',')) {
      const selector = raw.trim().replace(/\s+/g, ' ')
      if (selector.includes('::')) continue
      const compounds = selector.split(' ')
      const last = compounds[compounds.length - 1]
      const classes = [...last.replace(/:[\w-]+\([^)]*\)/g, '').matchAll(/\.([\w-]+)/g)].map((c) => c[1])
      const isPart = classes.some((c) =>
        ['daily', 'daily-text', 'daily-edit', 'daily-dots', 'daily-dot', 'daily-streak-slot'].includes(c),
      )
      const isCheckbox = last === "input[type='checkbox']" && compounds.slice(0, -1).some((c) => c === '.daily')
      if (!isPart && !isCheckbox) continue
      for (const decl of m[2].split(';')) {
        const at = decl.indexOf(':')
        if (at < 0) continue
        const prop = decl.slice(0, at).trim()
        if (!/^(width|min-width|max-width|padding.*|margin.*|gap|column-gap)$/.test(prop)) continue
        out.push(`${selector} | ${prop}: ${decl.slice(at + 1).trim().replace(/\s+/g, ' ')}`)
      }
    }
  }
  return out.sort()
}

test('no other rule sets the width, padding or gap of a part of the row', () => {
  expect(rowSizing()).toEqual(
    [
      '.daily | gap: var(--daily-gap)',
      '.daily | padding: 3px 6px',
      ".daily input[type='checkbox'] | margin: 0",
      ".daily input[type='checkbox'] | width: var(--daily-check)",
      '.daily-text | min-width: 0',
      '.daily-text | padding: 2px 4px',
      '.daily .daily-text | min-width: var(--daily-text-min)',
      '.daily .daily-edit | min-width: var(--daily-text-min)',
      '.daily-dots | min-width: var(--daily-dot-w)',
      '.daily-dot | width: var(--daily-dot-w)',
      '.daily-dot | padding: 0',
      '.daily-streak-slot | min-width: var(--daily-streak-w)',
      '.daily-edit | min-width: 0',
      '.daily-edit | padding: 2px 4px',
    ].sort(),
  )
  // The row's sizes are all in app.css: the component adds none of its own
  expect(dailiesViewRaw).not.toContain('<style')
})
