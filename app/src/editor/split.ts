// A split (Enter inside a block) in flight: the typed text follows the caret.
// While the core splits the block, the old editor keeps taking keys; when the
// answer arrives, what was typed at the split caret moves to the new block and
// the keys pressed meanwhile are replayed there.
import type { Action } from '../lib/keys'
import { carryOver, type Held } from '../lib/sync'
import type { BlockId, BlockView, Output } from '../lib/types'
import type { BlockEditor } from './blockEditor'

export interface Splitting {
  id: BlockId
  /** The text and caret at the split. */
  t0: string
  c: number
  /** The old editor's text, if it was destroyed before the output arrived. */
  t1?: string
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
    if (kept !== s.t0.slice(0, s.c)) h.setTextDebounced(s.id, kept)
    if (nb) {
      if (here) await h.edit(nb.id, 0)
      return
    }
    // The new block is not shown (a reference's root split off a sibling outside
    // it): what was typed at the typing place still goes there, and the old
    // editor stops showing the part that moved.
    const fresh = out.focus && out.page?.blocks.find((b) => b.id === out.focus!.id)
    if (fresh && r.kind === 'carry' && r.d) h.setTextDebounced(fresh.id, carried(s, r, fresh.text).text)
    if (here) h.editor!.ed.setText(kept, Math.min(h.editor!.ed.cursor16(), kept.length))
    return
  }
  const m: Moved = { s, t1, d: r.d, ...carried(s, r, nb.text) }
  const text = m.text
  if (r.d) h.setTextDebounced(nb.id, text)
  if (!here) return
  await h.edit(nb.id, Math.min(caretIn(m, h.editor!.ed.cursor16()), text.length), text)
  // The carried text may end in a query (`[[Pro`): a fresh editor would wait for the next key.
  // Outline keys pressed during the split close the menus anyway.
  if (r.d && !s.queued.length) h.refreshMenus()
  replay(h, s.queued.map((q) => ({ a: q.a, at: caretIn(m, q.at) })))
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

/** The split was refused; returns whether the refusal is handled (inside a fence). */
export function splitFailed(h: SplitHost, s: Splitting, code: string | null): boolean {
  if (h.splitting === s) h.splitting = null
  const { t1, here } = textAfter(h, s)
  const ed = here ? h.editor!.ed : null
  if (code !== 'insideFence') {
    if (t1 !== s.t0) h.setTextDebounced(s.id, t1)
    return false
  }
  // Inside a fence, Enter is a newline at the split caret.
  const at = t1.startsWith(s.t0.slice(0, s.c)) ? s.c : (ed?.cursor16() ?? t1.length)
  const text = t1.slice(0, at) + '\n' + t1.slice(at)
  h.setTextDebounced(s.id, text)
  if (ed) {
    const caret = ed.cursor16()
    ed.setText(text, caret >= at ? caret + 1 : caret)
    replay(h, s.queued.map((q) => ({ a: q.a, at: q.at >= at ? q.at + 1 : q.at })))
  }
  return true
}

/** Runs actions pressed during a split, in order, at their carets in the current editor. */
export function replay(h: SplitHost, queue: Queued[]) {
  if (!h.editor || !queue.length) return
  let resume = h.editor.ed.cursor16()
  while (queue.length && h.editor && !h.splitting) {
    const { a, at } = queue.shift()!
    const ed = h.editor.ed
    ed.setText(ed.text(), Math.max(0, at))
    if (a === 'deleteBack' || a === 'deleteForward') {
      // Backspace at the start of the new block merges it, as it would have. The
      // merge locks the editor; keys after it are dropped, as during any lock.
      if (a === 'deleteBack' && at <= 0) {
        h.act(h.editor.id, 'merge')
        return
      }
      const before = ed.text().length
      ed.deleteChar(a === 'deleteForward')
      // A delete before the user's caret moves it left.
      if (at < resume || (a === 'deleteBack' && at === resume)) resume += ed.text().length - before
      continue
    }
    h.act(h.editor.id, a)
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
  h.editor?.ed.setText(h.editor.ed.text(), resume)
}
