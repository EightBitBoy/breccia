// A split (Enter inside a block) in flight: the typed text follows the caret.
// While the core splits the block, the old editor keeps taking keys; when the
// answer arrives, what was typed at the split caret moves to the new block and
// the keys pressed meanwhile are replayed there: in the editor, or, when the user
// has left the block, on the stored text (`replayStored`).
import type { Action } from '../lib/keys'
import { carryOver, mapCaret, type Held } from '../lib/sync'
import type { BlockId, BlockView, Output } from '../lib/types'
import type { BlockEditor } from './blockEditor'

export interface Splitting {
  id: BlockId
  /** The text and caret at the split. */
  t0: string
  c: number
  /** The old editor's text, if it was destroyed before the output arrived. */
  t1?: string
  /**
   * Set with `t1`, or without it when the user leaves while the new row's editor opens: ends the block's hold
   * (`SplitHost.hold`) with its text, null for the text the core shows.
   */
  release?: (text: string | null) => void
  /** Actions pressed meanwhile, with the caret in the old editor. */
  queued: Queued[]
  /**
   * Where the user types while this split runs: the split caret `c` for a fresh split, the user's caret for one
   * replayed from the queue (the text between `c` and it was typed before this `Enter`'s split was sent).
   */
  at: number
}

/** An outline key, or a delete held for the new block, pressed during a split. */
export type Queued = { a: Action | Held; at: number }

/** What the split code needs from the editor host (`EditorHost` passes an adapter over its state). */
export interface SplitHost {
  /** The split in flight; set by the host when it sends `block.split`. */
  splitting: Splitting | null
  /** The block being edited, or null. */
  readonly editingId: BlockId | null
  /** The mounted editor and its block, or null. */
  readonly editor: { id: BlockId; ed: BlockEditor } | null
  blockOf(id: BlockId): BlockView | undefined
  setTextDebounced(id: BlockId, text: string): void
  edit(id: BlockId, cursor16: number, text?: string): Promise<void>
  act(id: BlockId, a: Action): void
  /** Lets the caret menus look for a query in the editor's text now. */
  refreshMenus(): void
  /**
   * Sends `block.split` for block `id`, whose text is `text` (already handed to `setTextDebounced`), at the UTF-16
   * caret `at16`, without an editor: its answer opens no editor and moves no caret. Resolves the new row and the text of
   * block `id` after the split (`before`, null if not found), `'fence'` when refused inside a fence, null for any other
   * refusal (shown as any refused command) or a new row not found.
   */
  splitStored(id: BlockId, text: string, at16: number): Promise<{ id: BlockId; text: string; before: string | null } | 'fence' | null>
  /**
   * Sends the command `act` sends for `a` on block `id` (under the open card's rule), without an editor. Resolves the
   * block's text after the answer, or null when nothing was sent, the command was refused or the block is not found.
   */
  actStored(id: BlockId, a: Action): Promise<string | null>
  /**
   * Holds block `id` while its split runs without its editor: a click into it opens it once the hold ends, on the
   * text given to the returned function (null: the text the core shows).
   */
  hold(id: BlockId): (text: string | null) => void
  /** Sends the pending text and waits for every command sent so far to be answered. */
  flush(): Promise<void>
  /** Counts the notes folders opened: block ids of an earlier one mean other blocks. */
  readonly folder: number
}

/** The old block's text now: the live editor, or what it held when it went. */
function textAfter(h: SplitHost, s: Splitting): { t1: string; here: boolean } {
  const here = h.editor?.id === s.id && h.editingId === s.id
  return { t1: s.t1 ?? (here ? h.editor!.ed.text() : s.t0), here }
}

/** The split's output arrived: carry the typed text over and replay the queued keys. */
export async function finishSplit(h: SplitHost, s: Splitting, out: Output) {
  h.splitting = null
  const { t1, here } = textAfter(h, s)
  const r = carryOver(s.t0, s.c, t1, s.at)
  const nb = out.focus ? h.blockOf(out.focus.id) : undefined
  if (r.kind === 'keep' || !nb) {
    // The user edited before the caret: the old block keeps their text.
    const kept = r.kind === 'keep' ? r.text : t1.slice(0, s.c)
    const send = kept !== s.t0.slice(0, s.c)
    if (send) h.setTextDebounced(s.id, kept)
    const fresh = !nb && out.focus ? out.page?.blocks.find((b) => b.id === out.focus!.id) : undefined
    // A stored replay on the new row may still merge into this block: a click into it waits for that replay.
    const replays = fresh && r.kind === 'carry'
    if (!replays) s.release?.(send ? kept : null)
    if (nb) {
      if (here) await h.edit(nb.id, 0)
      return
    }
    // The new block is not shown (a reference's root split off a sibling outside
    // it): what was typed at the typing place still goes there, the keys pressed
    // meanwhile are replayed on it, and the old editor stops showing the part that moved.
    if (here) h.editor!.ed.setText(kept, Math.min(h.editor!.ed.cursor16(), kept.length))
    if (replays) {
      const m: Moved = { s, t1, d: r.d, ...carried(s, r, fresh.text) }
      if (r.d) h.setTextDebounced(fresh.id, m.text)
      replayIn(h, fresh.id, m, send ? kept : null)
    }
    return
  }
  const m: Moved = { s, t1, d: r.d, ...carried(s, r, nb.text) }
  const text = m.text
  if (r.d) h.setTextDebounced(nb.id, text)
  // The user left the block before the answer: the keys pressed meanwhile apply to the stored text. A click back into
  // this block waits for that replay, which may merge into it.
  if (!here) return replayIn(h, nb.id, m, null)
  s.release?.(null)
  await h.edit(nb.id, Math.min(caretIn(m, h.editor!.ed.cursor16()), text.length), text)
  // Left (or clicked elsewhere) while the new row's editor opened: the keys go on without it.
  if (h.editor?.id !== nb.id || h.editingId !== nb.id) {
    // A click back into the row before waits for a stored merge into it; a click into the row already opened it and must not wait.
    if (h.editingId !== s.id) s.release = h.hold(s.id)
    return replayIn(h, nb.id, m, null)
  }
  // The carried text may end in a query (`[[Pro`): a fresh editor would wait for the next key.
  // Outline keys pressed during the split close the menus anyway.
  if (r.d && !s.queued.length) h.refreshMenus()
  replay(h, queueIn(m))
}

/**
 * The keys pressed during the split `m.s`, with their carets in the new row, for the editor there. A key left of the
 * split caret (pressed after an earlier queued `Enter`, left of it) belongs to the row before, which has no editor now,
 * and a key on a blank the core trimmed off the new row has no place there: the replay ends at either, and the keys
 * after it are dropped.
 */
function queueIn(m: Moved): Queued[] {
  const queue: Queued[] = []
  for (const q of m.s.queued) {
    if (q.at < m.s.c || onTrimmed(q.a, q.at, (i) => trimmedIn(m, i))) break
    queue.push({ a: q.a, at: caretIn(m, q.at) })
  }
  return queue
}

/**
 * Replays the keys pressed during the split `m.s` on the stored text of the new row `id`, without an editor. A key
 * left of the split caret goes to the row before, at its own caret, when that row's text is known and not being edited;
 * else (or on a blank the core trimmed off either row) the replay ends at it. The row before stays held (`s.release`)
 * until the replay ends, then opens on `text` (null: the text the core shows), unless the replay worked on it.
 */
function replayIn(h: SplitHost, id: BlockId, m: Moved, text: string | null) {
  const s = m.s
  // The row before as shown; only a shown text that is the split one (the old text up to the split caret, its blanks
  // trimmed) gives a key its place.
  const shown = h.editingId === s.id ? undefined : h.blockOf(s.id)?.text
  const before = shown !== undefined && shown.length <= s.c && s.t0.startsWith(shown) ? shown : undefined
  const keys: { q: Queued; old: boolean }[] = []
  for (const q of s.queued) {
    if (q.at >= s.c && !onTrimmed(q.a, q.at, (i) => trimmedIn(m, i))) keys.push({ q, old: false })
    else if (q.at < s.c && before !== undefined && q.at < before.length) keys.push({ q, old: true })
    else break
  }
  // With a key for the row before, the carets run over both rows' texts, the row before first.
  const two = keys.some((k) => k.old)
  const offset = two ? before!.length : 0
  const rows: Row[] = [{ id, text: m.text, known: true }]
  if (two) rows.unshift({ id: s.id, text: before!, known: true })
  const queue = keys.map(({ q, old }) => ({ a: q.a, at: old ? q.at : offset + caretIn(m, q.at) }))
  const held = s.release ? { id: s.id, release: s.release, text } : undefined
  void replayStored(h, rows, queue, held).catch((e) => console.error('stored replay failed', e))
}

/**
 * The new block's text `text` with the carried `r.d` inserted at its typing place. Counted from the end, since the
 * core trims the new block's leading spaces and tabs.
 */
function carried(s: Splitting, r: { d: string; at: number }, text: string): { text: string; pos: number } {
  const after = s.t0.length - s.c - r.at
  const pos = Math.max(0, text.length - after)
  return { text: text.slice(0, pos) + r.d + text.slice(pos), pos }
}

/** A split moved to the new row: the old editor's text `t1`, the carried text `d`, the new row's `text` with `d` at `pos`. */
interface Moved {
  s: Splitting
  t1: string
  d: string
  text: string
  pos: number
}

/**
 * Where an old-editor caret `x` is in the new row. The core trims the new row's leading spaces and tabs, so a caret
 * right of the typing place is counted from the end; one inside the carried text moves with it; one left of it keeps
 * its distance from it, down to the row's start.
 */
function caretIn(m: Moved, x: number): number {
  const { s, t1, d, text, pos } = m
  if (x >= s.at + d.length) return Math.max(pos + d.length, text.length - (t1.length - x))
  if (x >= s.at) return pos + (x - s.at)
  return Math.max(0, pos - (s.at - x))
}

/**
 * Whether character `i` of the old editor's text `m.t1` is a blank the core trimmed off the start of the new row, or
 * may be one (the new row is not the end of the old text).
 */
function trimmedIn(m: Moved, i: number): boolean {
  const { s, d, text, pos } = m
  if (i >= s.at && i < s.at + d.length) return false
  const j = i < s.at ? i : i - d.length
  const kept = text.slice(0, pos) + text.slice(pos + d.length)
  const rest = s.t0.slice(s.c)
  return j >= s.c && (!rest.endsWith(kept) || j < s.c + rest.length - kept.length)
}

/**
 * Whether key `a` at caret `x` acts on a character `trimmed` says the core trimmed: then it has no exact place. A
 * delete takes that character; `Enter` falls between two of them. Other keys act on the row, wherever the caret is.
 */
function onTrimmed(a: Action | Held, x: number, trimmed: (i: number) => boolean): boolean {
  if (a === 'deleteForward') return trimmed(x)
  if (a === 'deleteBack') return trimmed(x - 1)
  if (a === 'split') return trimmed(x - 1) && trimmed(x)
  return false
}

/** The split was refused; returns whether the refusal is handled (inside a fence). */
export function splitFailed(h: SplitHost, s: Splitting, code: string | null): boolean {
  if (h.splitting === s) h.splitting = null
  const { t1, here } = textAfter(h, s)
  const ed = here ? h.editor!.ed : null
  if (code !== 'insideFence') {
    if (t1 !== s.t0) h.setTextDebounced(s.id, t1)
    s.release?.(t1)
    return false
  }
  // Inside a fence, Enter is a newline at the split caret.
  const at = t1.startsWith(s.t0.slice(0, s.c)) ? s.c : (ed?.cursor16() ?? t1.length)
  const text = t1.slice(0, at) + '\n' + t1.slice(at)
  h.setTextDebounced(s.id, text)
  const queue = s.queued.map((q) => ({ ...q }))
  shift(queue, at, at, 1)
  if (ed) {
    ed.setText(text, moved(ed.cursor16(), at, at, 1))
    replay(h, queue)
  } else {
    // The user left the block before the answer: the keys pressed meanwhile apply to the stored text.
    void replayStored(h, [{ id: s.id, text, known: true }], queue).catch((e) => console.error('stored replay failed', e))
    s.release?.(text)
  }
  return true
}

/** Where caret `x` is after the text `[from, to)` was replaced by `n` characters. */
function moved(x: number, from: number, to: number, n: number): number {
  if (x >= to) return x - (to - from) + n
  return x > from ? from : x
}

/**
 * Moves the queued carets past an edit of the text they point into: a held delete, or a fence's newline. They were
 * taken in the old editor, where that edit had not happened.
 */
function shift(queue: Queued[], from: number, to: number, n: number) {
  for (const q of queue) q.at = moved(q.at, from, to, n)
}

/** Runs actions pressed during a split, in order, at their carets in the current editor. */
export function replay(h: SplitHost, queue: Queued[]) {
  if (!h.editor || !queue.length) return
  // Stops when the editor goes to another block (a key that moved the caret there, a click): the keys left were not
  // pressed there.
  const start = h.editor.id
  let resume = h.editor.ed.cursor16()
  while (queue.length && h.editor?.id === start && !h.splitting) {
    const { a, at } = queue.shift()!
    const ed = h.editor.ed
    ed.setText(ed.text(), Math.max(0, at))
    if (a === 'deleteBack' || a === 'deleteForward') {
      // Backspace at the start of the new block merges it, as it would have. The
      // merge locks the editor; keys after it are dropped, as during any lock.
      if (a === 'deleteBack' && at <= 0) {
        h.act(start, 'merge')
        return
      }
      const before = ed.text().length
      const c = ed.cursor16()
      ed.deleteChar(a === 'deleteForward')
      const n = before - ed.text().length
      const from = a === 'deleteForward' ? c : c - n
      // The delete moves the carets right of it: the user's, and the queued ones.
      shift(queue, from, from + n, 0)
      resume = moved(resume, from, from + n, 0)
      continue
    }
    h.act(start, a)
    // The block is being deleted: keys after it are dropped, as after a merge.
    if (a === 'deleteBlock') return
    const s = h.splitting as Splitting | null
    if (s) {
      // A replayed split queues the rest; its carets are already in this editor. The user goes on typing at their
      // caret, which may be right of the split caret.
      s.queued.push(...queue)
      s.at = Math.max(s.c, resume)
      h.editor?.ed.setText(h.editor.ed.text(), resume)
      return
    }
  }
  if (h.editor?.id === start) h.editor.ed.setText(h.editor.ed.text(), resume)
}

/**
 * Keys that end a stored replay unsent: those that need the editor the user left (to another block, a selection, the
 * due date calendar), and undo and redo, which act on the page's last change: by then that may be typing elsewhere.
 */
const NOT_STORED: ReadonlySet<Action | Held> = new Set<Action>([
  'focusPrev',
  'focusNext',
  'extendUp',
  'extendDown',
  'setDue',
  'leave',
  'undo',
  'redo',
])
/** Keys whose answer changes the block's text: a stored replay goes on with the text the core answers. */
const SETS_STATE: ReadonlySet<Action | Held> = new Set<Action>(['cycleState', 'removeState'])
/** Keys after which the block's text is not known (merged, deleted): a stored replay sends them and ends. */
const LAST: ReadonlySet<Action | Held> = new Set<Action>(['merge', 'deleteBlock'])

/** The length of the character before `at` in `t`: a surrogate pair is one character. */
function charBefore(t: string, at: number): number {
  if (at <= 0) return 0
  return at >= 2 && isLow(t.charCodeAt(at - 1)) && isHigh(t.charCodeAt(at - 2)) ? 2 : 1
}

/** The length of the character after `at` in `t`: a surrogate pair is one character. */
function charAfter(t: string, at: number): number {
  if (at >= t.length) return 0
  return isHigh(t.charCodeAt(at)) && isLow(t.charCodeAt(at + 1)) ? 2 : 1
}

const isHigh = (c: number) => c >= 0xd800 && c <= 0xdbff
const isLow = (c: number) => c >= 0xdc00 && c <= 0xdfff

/** A row a stored replay works on: its block and text (`known` false: not known, and never given a key). */
export interface Row {
  id: BlockId
  text: string
  known: boolean
}

/**
 * Where caret `x` is among `rows`, whose texts follow each other: the last row starting at or before it (so a caret
 * between two rows is at the start of the later one, where `Enter` put it), and its start.
 */
function locate(rows: Row[], x: number): { k: number; start: number } {
  let k = 0
  let start = 0
  let at = 0
  rows.forEach((r, i) => {
    if (at <= x) {
      k = i
      start = at
    }
    at += r.text.length
  })
  return { k, start }
}

/**
 * Runs the keys pressed during a split on the stored text of `rows` (already handed to `setTextDebounced`), when the
 * user has left them (`Esc`, a click elsewhere). Carets are in the rows' texts taken one after another (UTF-16), and a
 * key goes to the row its caret is in (`locate`). In order: a held delete edits the text and sends it; a held
 * `Backspace` at a row's start is a merge; `Enter` splits the row: a later caret right of it keeps its distance from
 * the end of the new row, one left of it keeps its place in the row before (one on a blank the core trimmed off that
 * row has no place: the replay ends there); one refused inside a fence is a newline; the other outline keys are sent
 * as in the editor. A key that needs the editor or an undo or redo (both not sent), a merge, a block delete, a refusal or
 * another notes folder ends it. Nothing opens an editor; a click into a row being worked on waits for it (`SplitHost.hold`).
 * `held`: a block already held (the row before the new rows), released when the replay ends, on `text` unless the
 * replay worked on it.
 */
export async function replayStored(
  h: SplitHost,
  rows: Row[],
  queue: Queued[],
  held?: { id: BlockId; release: (text: string | null) => void; text: string | null },
): Promise<void> {
  const folder = h.folder
  const releases = new Map<BlockId, (text: string | null) => void>()
  if (held) releases.set(held.id, held.release)
  const hold = (id: BlockId) => {
    if (!releases.has(id)) releases.set(id, h.hold(id))
  }
  rows.forEach((r) => hold(r.id))
  // Whether the rows' texts are still theirs when the replay ends.
  let known = true
  try {
    while (queue.length) {
      const q = queue.shift()!
      const { k, start } = locate(rows, q.at)
      const row = rows[k]
      const at = Math.max(0, Math.min(q.at - start, row.text.length))
      const text = row.text
      if (q.a === 'deleteBack' || q.a === 'deleteForward') {
        if (q.a === 'deleteBack' && at === 0) {
          // Backspace at the start of a row merges it, as it would have.
          known = false
          await h.actStored(row.id, 'merge')
          return
        }
        const from = q.a === 'deleteBack' ? at - charBefore(text, at) : at
        const to = q.a === 'deleteBack' ? at : at + charAfter(text, at)
        if (from === to) continue
        row.text = text.slice(0, from) + text.slice(to)
        h.setTextDebounced(row.id, row.text)
        shift(queue, start + from, start + to, 0)
        continue
      }
      if (q.a === 'split') {
        const r = await h.splitStored(row.id, text, at)
        if (h.folder !== folder || r === null) return
        if (r === 'fence') {
          // Inside a fence, Enter is a newline at the caret.
          row.text = text.slice(0, at) + '\n' + text.slice(at)
          h.setTextDebounced(row.id, row.text)
          shift(queue, start + at, start + at, 1)
          continue
        }
        const before = r.before ?? ''
        // The core trims the row before's trailing blanks and the new row's leading ones; a text not cut that way
        // gives the keys on its side no place.
        const beforeOk = r.before !== null && text.slice(0, at).startsWith(r.before)
        const rest = text.slice(at)
        const lead = rest.endsWith(r.text) ? rest.length - r.text.length : Infinity
        const delta = before.length + r.text.length - text.length
        for (let n = 0; n < queue.length; n++) {
          const x = queue[n]
          const j = locate(rows, x.at).k
          if (j < k) continue
          if (j > k) {
            x.at += delta
            continue
          }
          const l = x.at - start
          // Right of the split: off the blanks the core trimmed, it keeps its distance from the new row's end.
          if (l >= at && !onTrimmed(x.a, l, (i) => i >= at && i < at + lead)) {
            x.at = start + before.length + Math.max(0, r.text.length - (text.length - l))
            continue
          }
          // Left of it, in the row before: its place there, unless that text is not known or was trimmed.
          if (l < at && beforeOk && l < before.length) continue
          queue.length = n
          break
        }
        rows.splice(k, 1, { id: row.id, text: before, known: row.known && r.before !== null }, { id: r.id, text: r.text, known: true })
        hold(r.id)
        continue
      }
      if (NOT_STORED.has(q.a)) return
      const after = await h.actStored(row.id, q.a as Action)
      if (h.folder !== folder) return
      if (LAST.has(q.a)) {
        known = false
        return
      }
      if (SETS_STATE.has(q.a)) {
        // A state brings its keyword (and lines): the carets keep their place in the text around it.
        if (after === null) return
        for (const x of queue) {
          const j = locate(rows, x.at).k
          if (j === k) x.at = start + mapCaret(text, x.at - start, after)
          else if (j > k) x.at += after.length - text.length
        }
        row.text = after
      }
    }
  } finally {
    // A click into a row opens it on its text once that text is saved.
    await h.flush()
    for (const [id, release] of releases) {
      const row = rows.find((r) => r.id === id)
      if (!known) release(null)
      else if (row) release(row.known ? row.text : null)
      else release(held?.text ?? null)
    }
  }
}
