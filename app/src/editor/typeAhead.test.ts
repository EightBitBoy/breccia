// Typing ahead of the core: letters and Enters typed faster than the core answers the splits (#102). A fake core
// keeps the rows and answers one queued entry at a time, so each test picks when the answers come.
import { describe, expect, test } from 'vitest'
import type { Client } from '../lib/api'
import { emptyOutput } from '../lib/emptyOutput.testing'
import type { BlockView, Command, Output, PageView } from '../lib/types'
import type { BlockEditor, EditorHooks } from './blockEditor'
import { EditorHost } from './host.svelte'
import { fakeMount } from './mount.testing'

type Entry = { cmd: Command; res: (o: Output) => void; rej: (e: unknown) => void } | { id: number; text: string }

const utf8 = new TextEncoder()
const fromUtf8 = new TextDecoder()

interface FakeOptions {
  /** The rows at the start; one empty row by default. */
  rows?: { id: number; text: string }[]
  /** The first split's new row is left out of `blocks()`: only that split's `out.page` holds it. */
  hideFirstNew?: boolean
  /** The text the window shows for a row, given the core's (a view not yet updated); the core's by default. */
  view?(id: number, text: string): string
}

/**
 * A core holding rows `{ id, text }` behind a FIFO, as `lib/api.ts` sends; every answer goes through `host.apply`, as
 * the window does. A split cuts at `at` in UTF-8 bytes and trims the new row's leading and the old row's trailing
 * spaces and tabs, as the core does. A merge answers with the caret at the join, `Ctrl Enter` adds `TODO ` with no
 * caret, as the core does; other block commands change nothing here.
 */
function fakeCore(o: FakeOptions = {}) {
  const rows: { id: number; text: string }[] = (o.rows ?? [{ id: 1, text: '' }]).map((r) => ({ ...r }))
  let next = Math.max(...rows.map((r) => r.id)) + 1
  const hidden = new Set<number>()
  const pending = new Map<number, string>()
  const fifo: Entry[] = []
  /** Every command sent, in order (typing excluded). */
  const sent: Command[] = []
  const flushPending = () => {
    for (const [id, text] of pending) fifo.push({ id, text })
    pending.clear()
  }
  let ed!: BlockEditor
  let hooks!: EditorHooks
  const view = (r: { id: number; text: string }): BlockView => ({
    id: r.id,
    depth: 0,
    text: o.view ? o.view(r.id, r.text) : r.text,
    html: '',
    state: null,
    finished: false,
    hasChildren: false,
  })
  const blocks = (): BlockView[] => rows.filter((r) => !hidden.has(r.id)).map(view)
  const page = () => ({ blocks: rows.map(view) }) as unknown as PageView
  const client = {
    busy: () => false,
    unanswered: () => [],
    run(cmd: Command) {
      sent.push(cmd)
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
  let splits = 0
  /** The core's answer to `cmd`, changing the rows. */
  const answer = (cmd: Command): Output => {
    const i = 'id' in cmd ? rows.findIndex((r) => r.id === cmd.id) : -1
    switch (cmd.type) {
      case 'block.split': {
        const t = utf8.encode(rows[i].text)
        const nb = { id: next++, text: fromUtf8.decode(t.slice(cmd.at)).replace(/^[ \t]+/, '') }
        rows[i] = { id: cmd.id, text: fromUtf8.decode(t.slice(0, cmd.at)).replace(/[ \t]+$/, '') }
        rows.splice(i + 1, 0, nb)
        if (o.hideFirstNew && splits === 0) hidden.add(nb.id)
        splits++
        return emptyOutput({ focus: { id: nb.id, at: 0 }, page: page() })
      }
      case 'block.merge': {
        const prev = rows[i - 1]
        const at = utf8.encode(prev.text).length
        prev.text += rows[i].text
        rows.splice(i, 1)
        return emptyOutput({ focus: { id: prev.id, at }, page: page() })
      }
      case 'block.cycleState':
        rows[i].text = 'TODO ' + rows[i].text
        return emptyOutput({ page: page() })
      default:
        return emptyOutput()
    }
  }
  /** Answers the first entry; `refuse` refuses it with that code. */
  const serve = async (refuse?: string) => {
    const e = fifo.shift()
    if (!e) return
    if (!('cmd' in e)) {
      const r = rows.find((x) => x.id === e.id)
      if (r) r.text = e.text
      host.apply({ type: 'block.setText', id: e.id, text: e.text }, emptyOutput(), true)
    } else if (refuse || (e.cmd.type === 'block.merge' && rows[0].id === e.cmd.id)) {
      const code = refuse ?? 'noPrevious'
      e.rej({ code, message: code })
    } else {
      const out = answer(e.cmd)
      e.res(out)
      host.apply(e.cmd, out, true)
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
    sent,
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

/** `a Enter b Enter c`: the first split is out, the second Enter waits in the queue. */
async function abc(core: ReturnType<typeof fakeCore>, from = 1) {
  await core.host.edit(from, 0)
  core.pair('a')
  core.pair('b')
  core.ed().insert('c')
}

describe('leaving the block while its new rows save (#106)', () => {
  test('Esc during a save keeps the queued Enters', async () => {
    const core = fakeCore()
    await abc(core)
    core.host.leave()
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', 'c'])
    expect(core.host.editingId).toBe(null)
  })

  test('a click on another block during a save keeps the queued Enters and the editing there', async () => {
    const core = fakeCore({ rows: [{ id: 1, text: '' }, { id: 2, text: 'z' }] })
    await abc(core)
    await core.host.edit(2, 1)
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', 'c', 'z'])
    expect(core.host.editingId).toBe(2)
    expect(core.ed().text()).toBe('z')
  })

  test('Esc while a replayed split is saving keeps the rest', async () => {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.pair('a')
    core.pair('b')
    core.pair('c')
    core.ed().insert('d')
    await core.answerSplit()
    core.host.leave()
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', 'c', 'd'])
  })

  test("Esc while the new row's editor opens keeps the queued Enters", async () => {
    const core = fakeCore()
    await abc(core)
    await core.serve() // The text `a`.
    const answered = core.serve() // The split: the new row's editor is opening.
    core.host.leave()
    await answered
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', 'c'])
    expect(core.host.editingId).toBe(null)
  })

  test('a Delete held before leaving still deletes', async () => {
    const core = fakeCore()
    await abc(core)
    expect(core.hooks().onDelete?.(true, { cursor16: 2 })).toBe(true)
    core.host.leave()
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', ''])
  })

  test('a Tab pressed before leaving is sent for its row', async () => {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.pair('a')
    core.pair('b')
    core.hooks().onAction('indent', { cursor16: 2 })
    core.ed().insert('c')
    core.host.leave()
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', 'c'])
    expect(core.sent).toContainEqual({ type: 'blocks.indent', ids: [core.rows[2].id] })
  })

  test('a click back into the row being split opens it after its split', async () => {
    const core = fakeCore()
    await abc(core)
    core.host.leave()
    await core.answerSplit() // The stored split of the second row is now out.
    const second = core.rows[1].id
    const opened = core.host.edit(second, 0)
    await core.drain()
    await opened
    expect(core.texts()).toEqual(['a', 'b', 'c'])
    expect(core.host.editingId).toBe(second)
    expect(core.ed().text()).toBe('b')
    core.ed().insert('x')
    await core.drain()
    expect(core.texts()).toEqual(['a', 'xb', 'c'])
  })

  test('a click back into the row left before its first answer opens it after that answer', async () => {
    const core = fakeCore()
    await abc(core)
    core.host.leave()
    const opened = core.host.edit(1, 1)
    await core.drain()
    await opened
    expect(core.host.editingId).toBe(1)
    expect(core.ed().text()).toBe('a')
    core.ed().insert('x')
    await core.drain()
    expect(core.texts()).toEqual(['ax', 'b', 'c'])
  })

  test('Esc after a click into a row being split keeps the block left', async () => {
    const core = fakeCore()
    await abc(core)
    core.host.leave()
    const opened = core.host.edit(1, 1)
    core.host.leave()
    await core.drain()
    await opened
    expect(core.texts()).toEqual(['a', 'b', 'c'])
    expect(core.host.editingId).toBe(null)
  })

  test('a later click elsewhere wins over a click into a row being split', async () => {
    const core = fakeCore({ rows: [{ id: 1, text: '' }, { id: 2, text: 'z' }] })
    await abc(core)
    core.host.leave()
    const opened = core.host.edit(1, 1)
    await core.host.edit(2, 0)
    await core.drain()
    await opened
    expect(core.texts()).toEqual(['a', 'b', 'c', 'z'])
    expect(core.host.editingId).toBe(2)
    expect(core.ed().text()).toBe('z')
  })

  test('letters outside ASCII split in place after leaving', async () => {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.pair('é')
    core.pair('😀')
    core.ed().insert('c')
    core.host.leave()
    await core.drain()
    expect(core.texts()).toEqual(['é', '😀', 'c'])
  })

  test('a queued Enter inside a fence becomes a newline after leaving', async () => {
    const core = fakeCore()
    await abc(core)
    core.host.leave()
    await core.answerSplit()
    await core.answerSplit('insideFence')
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b\nc'])
  })

  test('a refused stored split ends the replay and keeps the text', async () => {
    const core = fakeCore()
    await abc(core)
    core.host.leave()
    await core.answerSplit()
    await core.answerSplit('unknownBlock')
    await core.drain()
    expect(core.texts()).toEqual(['a', 'bc'])
    expect(core.host.editingId).toBe(null)
  })

  test('a new row the window does not show still gets the typed text and the queued Enters', async () => {
    const core = fakeCore({ hideFirstNew: true })
    await abc(core)
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', 'c'])
  })

  for (const leave of ['click', 'Esc'] as const) {
    test(`a merge sent after a ${leave} leaves the editor where the user went`, async () => {
      const core = fakeCore({ rows: [{ id: 1, text: '' }, { id: 2, text: 'z' }] })
      await core.host.edit(1, 0)
      core.pair('a')
      // Backspace at the new row's start: a merge, held for the new row; `b` goes in after the join.
      expect(core.hooks().onDelete?.(false, { cursor16: 1 })).toBe(true)
      core.ed().insert('b')
      if (leave === 'click') await core.host.edit(2, 1)
      else core.host.leave()
      await core.drain()
      expect(core.texts()).toEqual(['ab', 'z'])
      expect(core.sent.filter((c) => c.type === 'block.merge')).toHaveLength(1)
      expect(core.host.editingId).toBe(leave === 'click' ? 2 : null)
    })
  }

  test('a click back into the row a stored merge goes into opens it on the merged text', async () => {
    const core = fakeCore({ rows: [{ id: 1, text: '' }, { id: 2, text: 'z' }] })
    await core.host.edit(1, 0)
    core.pair('a')
    expect(core.hooks().onDelete?.(false, { cursor16: 1 })).toBe(true)
    core.ed().insert('b')
    core.host.leave()
    const opened = core.host.edit(1, 1)
    await core.drain()
    await opened
    expect(core.texts()).toEqual(['ab', 'z'])
    expect(core.host.editingId).toBe(1)
    expect(core.ed().text()).toBe('ab')
    core.ed().insert('x')
    await core.drain()
    expect(core.texts()).toEqual(['axb', 'z'])
  })

  test('a click back into the row a stored merge goes into opens it on the merged text when the new row is not shown', async () => {
    const core = fakeCore({ rows: [{ id: 1, text: '' }, { id: 2, text: 'z' }], hideFirstNew: true })
    await core.host.edit(1, 0)
    core.pair('a')
    expect(core.hooks().onDelete?.(false, { cursor16: 1 })).toBe(true)
    core.ed().insert('b')
    core.host.leave()
    const opened = core.host.edit(1, 1)
    await core.drain()
    await opened
    expect(core.texts()).toEqual(['ab', 'z'])
    expect(core.host.editingId).toBe(1)
    expect(core.ed().text()).toBe('ab')
  })

  test("Esc while the new row's editor opens holds the row a stored merge goes into", async () => {
    const core = fakeCore({ rows: [{ id: 1, text: '' }, { id: 2, text: 'z' }] })
    await core.host.edit(1, 0)
    core.pair('a')
    expect(core.hooks().onDelete?.(false, { cursor16: 1 })).toBe(true)
    core.ed().insert('b')
    await core.serve() // The text `a`.
    const answered = core.serve() // The split: the new row's editor is opening.
    core.host.leave()
    await answered
    const opened = core.host.edit(1, 1)
    await core.drain()
    await opened
    expect(core.texts()).toEqual(['ab', 'z'])
    expect(core.host.editingId).toBe(1)
    expect(core.ed().text()).toBe('ab')
    core.ed().insert('x')
    await core.drain()
    expect(core.texts()).toEqual(['axb', 'z'])
  })

  test('a click into the row before while the new row opens is not held', async () => {
    const core = fakeCore({ rows: [{ id: 1, text: '' }, { id: 2, text: 'z' }] })
    await core.host.edit(1, 0)
    core.pair('a')
    expect(core.hooks().onDelete?.(false, { cursor16: 1 })).toBe(true)
    core.ed().insert('b')
    await core.serve()
    const answered = core.serve()
    core.host.leave()
    const opened = core.host.edit(1, 1)
    let openedEarly = false
    void opened.then(() => (openedEarly = true))
    await Promise.resolve()
    await Promise.resolve()
    await answered
    await core.drain()
    await opened
    expect(core.texts().join('').split('a')).toHaveLength(2)
    expect(core.texts().join('').split('b')).toHaveLength(2)
    expect(core.texts().join('').split('z')).toHaveLength(2)
    expect(core.host.editingId).toBe(1)
    expect(openedEarly).toBe(true)
  })

  for (const key of ['undo', 'redo'] as const) {
    test(`${key === 'undo' ? 'an undo' : 'a redo'} pressed during a split and then left is not sent, so it cannot touch typing elsewhere`, async () => {
      const core = fakeCore({ rows: [{ id: 1, text: '' }, { id: 2, text: 'z' }] })
      await core.host.edit(1, 0)
      core.pair('a')
      core.ed().insert('b')
      core.hooks().onAction(key, { cursor16: 2 })
      await core.host.edit(2, 1)
      core.ed().insert('q')
      await core.drain()
      expect(core.texts()).toEqual(['a', 'b', 'zq'])
      expect(core.sent.filter((c) => c.type === 'history.undo' || c.type === 'history.redo')).toEqual([])
      expect(core.host.editingId).toBe(2)
    })
  }

  test('Ctrl Enter pressed before a click is sent for its row and keeps the clicked block edited', async () => {
    const core = fakeCore({ rows: [{ id: 1, text: '' }, { id: 2, text: 'z' }] })
    await core.host.edit(1, 0)
    core.pair('a')
    core.pair('b')
    core.hooks().onAction('cycleState', { cursor16: 2 })
    core.ed().insert('c')
    await core.host.edit(2, 1)
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', 'TODO c', 'z'])
    expect(core.sent).toContainEqual({ type: 'block.cycleState', id: core.rows[2].id })
    expect(core.host.editingId).toBe(2)
  })

  test('Ctrl Enter before a queued Enter keeps the Enter where it was pressed', async () => {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.pair('a')
    core.ed().insert('b')
    core.hooks().onAction('cycleState', { cursor16: 2 })
    core.hooks().onAction('split', { cursor16: 2 })
    core.ed().insert('c')
    core.host.leave()
    await core.drain()
    expect(core.texts()).toEqual(['a', 'TODO b', 'c'])
  })
})

describe('a held delete moves the queued carets after it', () => {
  /** `foo|bar`: Enter, Delete, `→` `→`, Enter: the Delete takes the `b`, the second Enter goes between `a` and `r`. */
  async function fooBar() {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.ed().insert('foobar')
    core.ed().setText(core.ed().text(), 3)
    core.hooks().onAction('split', { cursor16: 3 })
    expect(core.hooks().onDelete?.(true, { cursor16: 3 })).toBe(true)
    core.ed().setText(core.ed().text(), 5)
    core.hooks().onAction('split', { cursor16: 5 })
    return core
  }

  test('in the editor', async () => {
    const core = await fooBar()
    await core.drain()
    expect(core.texts()).toEqual(['foo', 'a', 'r'])
  })

  test('after leaving', async () => {
    const core = await fooBar()
    core.host.leave()
    await core.drain()
    expect(core.texts()).toEqual(['foo', 'a', 'r'])
  })
})

describe('a key pressed left of a queued Enter belongs to the row before it', () => {
  /** `a` Enter, `bc`, Enter between `b` and `c`, then Delete before `b` (left of that Enter). */
  async function deleteLeftOfEnter() {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.pair('a')
    core.ed().insert('bc')
    core.hooks().onAction('split', { cursor16: 2 })
    expect(core.hooks().onDelete?.(true, { cursor16: 1 })).toBe(true)
    return core
  }

  test('after leaving, the Delete takes the letter it was pressed at', async () => {
    const core = await deleteLeftOfEnter()
    core.host.leave()
    await core.drain()
    expect(core.texts()).toEqual(['a', '', 'c'])
  })

  test('in the editor, the replay ends at that key and no other letter is deleted', async () => {
    const core = await deleteLeftOfEnter()
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', 'c'])
  })

  test('left while the replayed split saves, the Delete takes the letter it was pressed at', async () => {
    const core = await deleteLeftOfEnter()
    await core.answerSplit() // The first split; the second Enter is replayed in the new row's editor.
    core.host.leave()
    await core.drain()
    expect(core.texts()).toEqual(['a', '', 'c'])
  })

  test('after leaving, an Enter left of a queued Enter splits the row before it', async () => {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.pair('a')
    core.ed().insert('bc')
    core.hooks().onAction('split', { cursor16: 3 })
    core.hooks().onAction('split', { cursor16: 2 })
    core.host.leave()
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', 'c', ''])
  })

  test('after leaving, a key in blanks the core trimmed ends the replay', async () => {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.pair('a')
    core.ed().insert('b  cd')
    core.hooks().onAction('split', { cursor16: 4 }) // Before `c`: the row before keeps `b`, its blanks trimmed.
    expect(core.hooks().onDelete?.(true, { cursor16: 3 })).toBe(true) // On a trimmed blank.
    core.host.leave()
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', 'cd'])
  })
})

describe('a key on blanks the core trimmed off the new row has no place', () => {
  /** `a` Enter, `b  cd`, Enter after `b`, then Delete on the second blank: the new row's leading blanks are trimmed. */
  async function deleteOnTrimmedBlank() {
    const core = fakeCore()
    await core.host.edit(1, 0)
    core.pair('a')
    core.ed().insert('b  cd')
    core.hooks().onAction('split', { cursor16: 2 })
    expect(core.hooks().onDelete?.(true, { cursor16: 3 })).toBe(true)
    return core
  }

  test('after leaving, the replay ends there and no letter is deleted', async () => {
    const core = await deleteOnTrimmedBlank()
    core.host.leave()
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', 'cd'])
  })

  test('in the editor, the replay ends there and no letter is deleted', async () => {
    const core = await deleteOnTrimmedBlank()
    await core.drain()
    expect(core.texts()).toEqual(['a', 'b', 'cd'])
  })
})

test('a row before whose shown text is not yet the split one gets no key', async () => {
  // The window still shows `bc` for the row the replayed split cut to `b`.
  const core = fakeCore({ view: (id, text) => (id === 2 && text === 'b' ? 'bc' : text) })
  await core.host.edit(1, 0)
  core.pair('a')
  core.ed().insert('bc')
  core.hooks().onAction('split', { cursor16: 2 })
  expect(core.hooks().onDelete?.(true, { cursor16: 1 })).toBe(true)
  await core.answerSplit()
  core.host.leave()
  await core.drain()
  expect(core.texts()).toEqual(['a', 'b', 'c'])
})
