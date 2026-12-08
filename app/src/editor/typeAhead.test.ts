// Typing ahead of the core: letters and Enters typed faster than the core answers the splits (#102). A fake core
// keeps the rows and answers one queued entry at a time, so each test picks when the answers come.
import { describe, expect, test } from 'vitest'
import type { Client } from '../lib/api'
import { emptyOutput } from '../lib/emptyOutput.testing'
import type { BlockView, Command, Output } from '../lib/types'
import type { BlockEditor, EditorHooks } from './blockEditor'
import { EditorHost } from './host.svelte'
import { fakeMount } from './mount.testing'

type Entry = { cmd: Command; res: (o: Output) => void; rej: (e: unknown) => void } | { id: number; text: string }

/**
 * A core holding rows `{ id, text }` (ASCII, so UTF-8 offsets equal UTF-16 ones) behind a FIFO, as `lib/api.ts` sends.
 * A split trims the new row's leading and the old row's trailing spaces and tabs, as the core does.
 */
function fakeCore() {
  const rows: { id: number; text: string }[] = [{ id: 1, text: '' }]
  let next = 2
  const pending = new Map<number, string>()
  const fifo: Entry[] = []
  const flushPending = () => {
    for (const [id, text] of pending) fifo.push({ id, text })
    pending.clear()
  }
  let ed!: BlockEditor
  let hooks!: EditorHooks
  const blocks = (): BlockView[] =>
    rows.map((r) => ({ id: r.id, depth: 0, text: r.text, html: '', state: null, finished: false, hasChildren: false }))
  const client = {
    busy: () => false,
    unanswered: () => [],
    run(cmd: Command) {
      // The pending text goes first, as `run` does.
      flushPending()
      return new Promise<Output>((res, rej) => fifo.push({ cmd, res, rej }))
    },
    setTextDebounced(id: number, text: string) {
      pending.set(id, text)
    },
    flush() {
      flushPending()
      return Promise.resolve()
    },
    cancel(id: number) {
      pending.delete(id)
    },
    setGeneration() {},
  } as unknown as Client
  const host = new EditorHost(
    {
      client,
      blocks,
      pageOf: () => 'p',
      states: () => [],
      notify() {},
      showMenu() {},
      selectWithNeighbour() {},
      mount: fakeMount({ mounted: (e, h) => ((ed = e), (hooks = h)) }),
      slot: () => ({}) as HTMLElement,
    } as unknown as ConstructorParameters<typeof EditorHost>[0],
    new Set(),
  )
  /** Lets the host's background steps run: they chain promises only, so one task boundary drains them. */
  const settle = () => new Promise((r) => setTimeout(r, 0))
  /** Answers the first entry; `refuse` refuses a split with that code. */
  const serve = async (refuse?: string) => {
    const e = fifo.shift()
    if (!e) return
    if (!('cmd' in e)) {
      const r = rows.find((x) => x.id === e.id)
      if (r) r.text = e.text
    } else if (e.cmd.type !== 'block.split') {
      e.res(emptyOutput())
    } else if (refuse) {
      e.rej({ code: refuse, message: refuse })
    } else {
      const cmd = e.cmd
      const i = rows.findIndex((r) => r.id === cmd.id)
      const t = rows[i].text
      const nb = { id: next++, text: t.slice(cmd.at).replace(/^[ 	]+/, '') }
      rows[i] = { id: cmd.id, text: t.slice(0, cmd.at).replace(/[ 	]+$/, '') }
      rows.splice(i + 1, 0, nb)
      const out = emptyOutput({ focus: { id: nb.id, at: 0 } })
      e.res(out)
      host.apply(cmd, out, true)
    }
    await settle()
  }
  /** Answers the entries up to the first split; `refuse` refuses it with that code. */
  const answerSplit = async (refuse?: string) => {
    while (fifo.length && !('cmd' in fifo[0])) await serve()
    await serve(refuse)
  }
  /** Answers everything, including the text still pending. */
  const drain = async () => {
    flushPending()
    while (fifo.length) {
      await serve()
      flushPending()
    }
  }
  return {
    host,
    rows,
    serve,
    answerSplit,
    drain,
    ed: () => ed,
    hooks: () => hooks,
    /** A letter typed, then Enter. */
    pair(letter: string) {
      ed.insert(letter)
      hooks.onAction('split', { cursor16: ed.cursor16() })
    },
    texts: () => rows.map((r) => r.text),
  }
}

describe('typing ahead of the splits', () => {
  for (const n of [1, 2, 3, 4, 12]) {
    test(`each letter lands in its own row when answers come after every ${n} key pairs`, async () => {
      const core = fakeCore()
      await core.host.edit(1, 0)
      const letters = 'abcdefghijkl'.split('')
      for (let k = 0; k < letters.length; k++) {
        core.pair(letters[k])
        if ((k + 1) % n === 0) await core.serve()
      }
      await core.drain()
      expect(core.texts()).toEqual([...letters, ''])
    })
  }

  test('typing during a replayed split goes in at the user\'s caret', async () => {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.pair('a')
    core.pair('b')
    core.ed().insert('c')
    await core.answerSplit() // The first split; the second Enter is replayed in the new row.
    expect(core.ed().text()).toBe('bc')
    expect(core.ed().cursor16()).toBe(2)
    expect(core.hooks().caretFloor?.()).toBe(2)
    core.ed().insert('d')
    expect(core.ed().text()).toBe('bcd')
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', 'cd'])
  })

  test('a Backspace at the typing place during a replayed split is held for the new block', async () => {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.pair('a')
    core.pair('b')
    core.ed().insert('c')
    await core.answerSplit()
    // The user typed a, Enter, b, Enter, c, Backspace, d.
    expect(core.hooks().onDelete?.(false, { cursor16: 2 })).toBe(true)
    core.ed().insert('d')
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', 'd'])
  })

  test('a space typed after Enter does not move the letters typed in the new block', async () => {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.pair('a')
    core.pair('b')
    core.ed().insert(' cx')
    core.ed().setText(core.ed().text(), core.ed().cursor16() - 1) // Left: the caret goes before the x.
    await core.answerSplit()
    core.ed().insert('d')
    await core.drain()
    // The new row's leading space is trimmed; the d still goes in where it was typed.
    expect(core.texts()).toEqual(['a', 'b', 'cdx'])
  })

  test('a refused replayed split inside a fence keeps every letter', async () => {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.pair('a')
    core.pair('b')
    core.ed().insert('c')
    await core.answerSplit() // The first split; the second is replayed at the user's caret.
    core.ed().insert('d')
    await core.answerSplit('insideFence')
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b\ncd'])
  })

  /** `foo  bar` split after `foo`: the new row `bar` lost the two spaces; the caret is now between `b` and `a`. */
  async function splitBeforeBlanks() {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.ed().insert('foo  bar')
    core.ed().setText(core.ed().text(), 3)
    core.hooks().onAction('split', { cursor16: 3 })
    core.ed().setText(core.ed().text(), 6)
    return core
  }

  test("a caret moved into the new row's trimmed blanks stays where it was", async () => {
    const core = await splitBeforeBlanks()
    await core.answerSplit()
    expect(core.ed().text()).toBe('bar')
    expect(core.ed().cursor16()).toBe(1)
  })

  test('a queued Enter right of trimmed blanks splits where it was pressed', async () => {
    const core = await splitBeforeBlanks()
    core.hooks().onAction('split', { cursor16: 6 })
    await core.answerSplit()
    await core.drain()
    expect(core.texts()).toEqual(['foo', 'b', 'ar'])
  })

  test('a caret clicked left of a replayed Enter keeps every letter', async () => {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.pair('a')
    core.pair('b')
    core.ed().insert('c')
    await core.answerSplit()
    core.ed().setText(core.ed().text(), 1)
    core.ed().insert('x')
    await core.drain()
    expect(core.texts()).toEqual(['a', 'bx', 'c'])
  })
})
