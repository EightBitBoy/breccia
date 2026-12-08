// The one block editor and everything that keeps it in step with the core:
// which block is edited, mounting the editor in its slot, running commands
// (and locking the editor while one changes the text), and what an output
// does to the editor. App.svelte owns the page; this owns the editor.
import { tick } from 'svelte'
import { EditorSelection } from '@codemirror/state'
import { errorCode, errorMessage } from '../api'
import { answerOf } from '../lib/answer'
import { cardKey, isCardTask, taskSplitAt } from '../lib/cardKeys'
import type { Client } from '../lib/api'
import type { Action } from '../lib/keys'
import type { Box } from '../lib/linkColor'
import { deleteFocus, ownTextEnd } from '../lib/deleteBlock'
import { UNSENT } from '../lib/notices'
import { restoreRemoved } from '../lib/paste'
import { settleCommand, typedState } from '../lib/settle'
import { utf16ToUtf8, utf8ToUtf16 } from '../lib/offsets'
import { afterOutput, afterRefresh, blockCommand, heldDelete, kindOf, mapCaret, type Step } from '../lib/sync'
import { visible } from '../lib/tree'
import type { BlockId, BlockView, Command, NameView, Notice, Output, StateView } from '../lib/types'
import { mountEditor, type BlockEditor, type EditorHooks } from './blockEditor'
import { linkSource } from './complete'
import { createCaretMenu, type MenuView, type Slash } from './menu'
import { createSlash } from './slash'
import { finishSplit, splitFailed, type SplitHost, type Splitting } from './split'

export interface EditorEnv {
  client: Client
  /** Every editable block now, in visible order (page outline; linked references are appended). */
  blocks(): BlockView[]
  /** The blocks up/down walk through from `id`; defaults to `blocks()` (the feed stops at an unloaded day). */
  order?(id: BlockId): BlockView[]
  /** The page key a block belongs to, for undo/redo; null if unknown. */
  pageOf(id: BlockId): string | null
  states(): StateView[]
  /** The names used as `#tag` (the sidebar's Tags), offered by the `#` completion. */
  tags?(): NameView[]
  notify(n: Notice): void
  /** Draws a caret menu (the slash menu or the link completion), or hides it with null. */
  showMenu(which: CaretMenuKind, m: MenuView | null): void
  /** Opens the date picker; a pick calls `onpick` with the day's key, closing it calls nothing. */
  pickDate?(onpick: (key: string) => void): void
  /**
   * `Ctrl D` in block `id`: opens the due calendar at the caret's box (viewport pixels), or tells why not (no task).
   * Its pick goes back through `setDue`.
   */
  pickDue?(id: BlockId, caret: Box): void
  selectWithNeighbour(id: BlockId, dir: -1 | 1): void
  /**
   * The open card's blocks on a board (its task first, depths relative to it, folded ones too), or null when no card
   * is open: there the keys that would take a block out of the task do nothing (`cardKey`, §7.6).
   */
  card?(): readonly BlockView[] | null
  /** Whether the refusal of `cmd` with error `code` stays unshown (after an internal error); never asked for typed text. */
  quiet?(code: string | null, cmd: Command): boolean
  /** Test seams; default to mountEditor and the `[data-block-id="…"] .editor-slot` lookup. */
  mount?: typeof mountEditor
  slot?(id: BlockId): HTMLElement | null
}

export type CaretMenuKind = 'slash' | 'link'

const PASTE_STALE = 'Paste skipped; the text is still on the clipboard.'
const PASTE_SKIPPED ='Paste skipped while a change is being saved; the text is still on the clipboard.'
/** The core's message for a block changed on disk while being edited. */
const CHANGED_ON_DISK = 'This block changed on disk while you were editing it.'
/** Error codes of a `block.setText` whose text the core never took: the block is gone, or the session was recovered. */
const UNSENT_CODES = new Set<string | null>(['unknownBlock', 'recovered', 'stale'])

export class EditorHost {
  /** The block being edited; the editor itself lives outside Svelte's state. */
  editingId = $state<BlockId | null>(null)
  /** The mounted editor, or null. */
  private mounted: { id: BlockId; slot: HTMLElement; ed: BlockEditor; menus: Record<CaretMenuKind, Slash> } | null = null
  /** The split in flight, or null. */
  private splitting: Splitting | null = null
  /** Text-changing commands in flight that were issued while editing; the editor is locked meanwhile. */
  private locks = 0
  /** Text typed while the editor was locked; it goes in when the lock ends. */
  private lockedText = ''
  /** The editor update the last answer started: a lock ends only after it, or typed text would meet old text. */
  private stepping: Promise<void> = Promise.resolve()
  /** The block being edited when a command was issued. */
  private issuedFrom = new WeakMap<Command, BlockId | null>()
  /** Where the caret goes after a `block.delete` whose answer names no block (`deleteFocus`). */
  private deleteTargets = new WeakMap<Command, { id: BlockId; at: 'end' | 'start' }>()
  /** The last text typed into each block and when (a running count): Keep mine sends it. */
  private typed = new Map<BlockId, { text: string; at: number }>()
  private typings = 0
  /** The configured state keywords, highlighted in the editor. */
  private keywords: string[] = []
  /** The block being edited and its state when its editor opened. */
  private opened: { id: BlockId; state: string | null } | null = null
  /**
   * The blocks being split without their editor (left during a split, or a stored replay's block), each with the
   * promise of its text when that ends (null: the text the core shows). A click into one waits for it.
   */
  private holds = new Map<BlockId, Promise<string | null>>()
  /** Counts `edit` and `leave` calls: an `edit` waiting on a hold opens only if none came after it. */
  private turns = 0
  /** Counts the notes folders opened (`newFolder`). */
  private folder = 0

  constructor(
    private env: EditorEnv,
    /** Session-only folding: the blocks under these are not shown. */
    private folded: Set<BlockId>,
  ) {}

  /** The mounted editor and its block, or null. */
  get editor(): { readonly id: BlockId; readonly ed: BlockEditor } | null {
    return this.mounted
  }

  /** What the split code may touch, over this host's private state. */
  private readonly splitHost: SplitHost = this.makeSplitHost()

  private makeSplitHost(): SplitHost {
    const read = () => this.splitting
    const write = (s: Splitting | null) => void (this.splitting = s)
    const editing = () => this.editingId
    const mounted = () => this.mounted
    const folder = () => this.folder
    return {
      get splitting() {
        return read()
      },
      set splitting(s) {
        write(s)
      },
      get editingId() {
        return editing()
      },
      get editor() {
        return mounted()
      },
      blockOf: (id) => this.blockOf(id),
      setTextDebounced: (id, text) => this.setTextDebounced(id, text),
      edit: (id, cursor16, text) => this.edit(id, cursor16, text),
      act: (id, a) => this.act(id, a),
      refreshMenus: () => this.refreshMenus(),
      splitStored: (id, text, at16) => this.splitStored(id, text, at16),
      actStored: (id, a) => this.actStored(id, a),
      hold: (id) => this.hold(id),
      flush: () => this.env.client.flush(),
      get folder() {
        return folder()
      },
    }
  }

  // ---- commands ---------------------------------------------------------------

  /** Runs a command. Its output is applied by `apply`; `handled` may claim an error code. */
  exec(cmd: Command, handled?: (code: string | null) => boolean): Promise<void> {
    return this.send(cmd, handled, null).then(() => {})
  }

  /**
   * Runs a command and resolves its output, or null when refused. `stored`: a command for that block, which the user
   * has left (`replayStored`); it locks no editor, and as issued from that block its answer opens no editor and moves
   * no caret (`afterOutput`'s rule for a block left while its command ran).
   */
  private send(cmd: Command, handled: ((code: string | null) => boolean) | undefined, stored: BlockId | null): Promise<Output | null> {
    this.issuedFrom.set(cmd, stored ?? this.editingId)
    this.forgetTyped(cmd)
    const lock = stored === null && kindOf(cmd.type) === 'text' && this.mounted !== null
    if (lock) this.setLocks(1)
    return this.env.client
      .run(cmd)
      .then(
        (out) => out,
        (e) => {
          if (!handled?.(errorCode(e))) this.refuseCommand(e, cmd)
          return null
        },
      )
      .finally(() => {
        if (lock) return this.stepping.then(() => this.setLocks(-1))
      })
  }

  /** `SplitHost.splitStored`: a split of block `id`, which the user has left, at `at16` in its text `text`. */
  private async splitStored(id: BlockId, text: string, at16: number): Promise<{ id: BlockId; text: string; before: string | null } | 'fence' | null> {
    // A stored block is a new row, never an open card's task: its split is a plain one (`cardKey`).
    let fence = false
    const cmd: Command = { type: 'block.split', id, at: utf16ToUtf8(text, at16) }
    const out = await this.send(cmd, (code) => (fence = code === 'insideFence'), id)
    if (fence) return 'fence'
    const nid = out?.focus?.id
    const find = (bid: BlockId) => out?.page?.blocks.find((x) => x.id === bid) ?? this.blockOf(bid)
    const b = nid === undefined ? undefined : find(nid)
    return b ? { id: b.id, text: b.text, before: find(id)?.text ?? null } : null
  }

  /** `SplitHost.actStored`: outline key `a` for block `id`, which the user has left. */
  private async actStored(id: BlockId, a: Action): Promise<string | null> {
    if (cardKey(a, id, this.env.card?.() ?? null) === 'none') return null
    const c = this.commandOf(id, a)
    if (!c) return null
    const out = await this.send(c.cmd, c.handled, id)
    if (!out) return null
    return (out.page?.blocks.find((x) => x.id === id) ?? this.blockOf(id))?.text ?? null
  }

  /** `SplitHost.hold`: holds block `id` until the returned function gives its text. */
  private hold(id: BlockId): (text: string | null) => void {
    let end!: (text: string | null) => void
    const p = new Promise<string | null>((r) => (end = r))
    this.holds.set(id, p)
    return (text) => {
      if (this.holds.get(id) === p) this.holds.delete(id)
      end(text)
    }
  }

  /**
   * A command that changes a block's text without typing (undo, redo, a state change) makes what was typed into it
   * stale: "Keep mine" must not send it back. An undo or redo names no block, so every block's is forgotten.
   */
  private forgetTyped(cmd: Command) {
    switch (cmd.type) {
      case 'history.undo':
      case 'history.redo':
        this.typed.clear()
        break
      case 'blocks.setState':
        for (const id of cmd.ids) this.typed.delete(id)
        break
      case 'block.cycleState':
      case 'block.stepState':
      case 'block.setDue':
        this.typed.delete(cmd.id)
        break
    }
  }

  private setLocks(delta: number) {
    this.locks += delta
    const typed = this.locks === 0 ? this.lockedText : ''
    if (this.locks === 0) this.lockedText = ''
    if (!this.mounted) return
    this.mounted.ed.setEditable(this.locks === 0)
    if (this.locks !== 0) return
    this.mounted.ed.focus()
    // The answer is applied by now: what was typed meanwhile follows it, at the caret.
    if (typed && this.editingId !== null) this.mounted.ed.insert(typed)
  }

  private refuse(e: unknown) {
    this.env.notify({ kind: 'refused', message: errorMessage(e) })
  }

  /**
   * Shows why `cmd` failed. Text sent to a block that is gone, or that met an internal error or the reload after it
   * (`recovered`, `stale`), is shown to copy, never dropped.
   */
  private refuseCommand(e: unknown, cmd: Command) {
    const code = errorCode(e)
    if (cmd.type !== 'block.setText' || !UNSENT_CODES.has(code)) {
      if (cmd.type !== 'block.setText' && this.env.quiet?.(code, cmd)) return
      return this.refuse(e)
    }
    this.env.notify({
      kind: 'conflict',
      page: this.env.pageOf(cmd.id) ?? '',
      block: cmd.id,
      mine: cmd.text,
      theirs: null,
      message: UNSENT,
    })
  }

  /**
   * Settles a conflict noticed at `since` (`typingMark`): block `id` gets `text`.
   * With `show` (Use theirs) pending typing is dropped and the editor of that
   * block shows `text` too. Else (Keep mine) text typed into the block after
   * the notice wins over the older `text`, whether or not the editor is still
   * open (a click on the notice leaves the block first).
   */
  async resolveConflict(id: BlockId, text: string, show: boolean, since: number) {
    const typed = this.typed.get(id)
    if (show) this.env.client.cancel(id)
    else if (typed && typed.at > since) text = typed.text
    let ok = true
    await this.exec({ type: 'block.setText', id, text }, () => ((ok = false), false))
    const editor = this.mounted
    if (!ok || editor?.id !== id || this.splitting) return
    const now = editor.ed.text()
    if (now === text) return
    if (show) editor.ed.setText(text, mapCaret(now, editor.ed.cursor16(), text))
    else this.setTextDebounced(id, now)
  }

  setTextDebounced(id: BlockId, text: string) {
    this.typed.set(id, { text, at: ++this.typings })
    this.env.client.setTextDebounced(id, text)
  }

  /** Marks now: text typed into a block after it is newer than a notice made now (`resolveConflict`). */
  typingMark(): number {
    return this.typings
  }

  setKeywords(k: string[]) {
    this.keywords = k
  }

  // ---- outputs ------------------------------------------------------------------

  /**
   * Applies an output's editor effects. `shown` says whether App replaced its view
   * with out.page; `before` is the edited block's text in the view it replaced.
   */
  apply(cmd: Command | undefined, out: Output, shown: boolean, before: string | null = null) {
    if (!cmd) return
    // A split ends with its answer, whichever page that shows.
    if (cmd.type === 'block.split' && this.splitting?.id === cmd.id) {
      this.stepping = background(finishSplit(this.splitHost, this.splitting, out))
      return
    }
    if (!shown) return
    // A state the core set (Ctrl Enter, the label, the slash menu) came with its lines: only a later change by hand
    // settles. Unless the block already had another state than when the editor opened (typed by hand before).
    const o = this.opened
    if (o && setsStateOf(cmd, o.id) && before !== null && this.editingId === o.id && typedState(before, this.keywords) === o.state) {
      const b = this.blockOf(o.id)
      if (b) o.state = b.state
    }
    // While a split runs, the old editor's text is the user's, not the core's.
    if (cmd.type === 'block.setText' && this.splitting) return
    if (cmd.type === 'page.get') {
      this.stepping = background(this.refreshed(cmd.key, before))
      return
    }
    const fb = out.focus ? this.blockOf(out.focus.id) : undefined
    const step = afterOutput({
      kind: kindOf(cmd.type),
      editing: this.editingId,
      issuedFrom: this.issuedFrom.get(cmd) ?? null,
      editedText: this.editingId === null ? null : (this.blockOf(this.editingId)?.text ?? null),
      focus: fb && out.focus ? { id: fb.id, cursor16: utf8ToUtf16(fb.text, out.focus.at) } : this.deleteFocusOf(cmd),
      sent: cmd.type === 'block.setText' ? { id: cmd.id, text: cmd.text } : undefined,
      current: this.mounted?.ed.text(),
    })
    this.stepping = background(this.runStep(step, cmd.type === 'block.setText' ? cmd.id : null))
  }

  /** The caret after a `block.delete` the core placed no caret for: the block chosen when the key was pressed (at the end of its own text, before any property lines). */
  private deleteFocusOf(cmd: Command): { id: BlockId; cursor16: number } | null {
    const t = this.deleteTargets.get(cmd)
    const b = t && this.blockOf(t.id)
    return b ? { id: b.id, cursor16: t.at === 'end' ? ownTextEnd(b.text) : 0 } : null
  }

  private async runStep(step: Step, typedIn: BlockId | null) {
    const editor = this.mounted
    switch (step.do) {
      case 'none':
        return this.reconcile(null)
      case 'close':
        return this.close()
      case 'keep':
        // Moving the row in the DOM loses the DOM selection: set it again.
        return this.reconcile(editor ? { text: editor.ed.text(), cursor16: editor.ed.cursor16() } : null, true)
      case 'setText': {
        if (step.extra && typedIn !== null) this.setTextDebounced(typedIn, step.text)
        const cursor16 = editor ? mapCaret(editor.ed.text(), editor.ed.cursor16(), step.text) : step.text.length
        return this.reconcile({ text: step.text, cursor16 }, true)
      }
      case 'edit': {
        const b = this.blockOf(step.id)
        if (!b) return
        const text = b.text + (step.extra ?? '')
        if (step.extra && typedIn !== null) {
          // The typed text moves to the block the caret moved to.
          this.env.client.cancel(typedIn)
          this.typed.delete(typedIn)
          this.setTextDebounced(step.id, text)
        }
        return this.edit(step.id, step.cursor16, text)
      }
    }
  }

  /** The shown page `key` was loaded again: the edit in progress stays (§6). */
  private refreshed(key: string, before: string | null) {
    const id = this.editingId
    const editor = this.mounted
    // While a split runs, the old editor's text is the user's; the split's answer settles it.
    if (this.splitting) return this.reconcile(null)
    const step = afterRefresh({
      editing: id,
      editorText: editor && editor.id === id ? editor.ed.text() : null,
      before,
      after: id === null ? null : (this.blockOf(id)?.text ?? null),
    })
    if (step.do !== 'conflict') return this.runStep(step, null)
    this.env.notify({
      kind: 'conflict',
      page: this.env.pageOf(id!) ?? key,
      block: id!,
      mine: step.mine,
      theirs: step.theirs,
      message: CHANGED_ON_DISK,
    })
    return this.reconcile(null)
  }

  /** A background `block.setText` (`cmd`) was refused: show the core's text again. */
  backgroundFailed(e: unknown, cmd: Command) {
    this.refuseCommand(e, cmd)
    const editor = this.mounted
    if (cmd.type !== 'block.setText' || editor?.id !== cmd.id || this.splitting) return
    const b = this.blockOf(cmd.id)
    if (b) editor.ed.setText(b.text, editor.ed.cursor16())
  }

  // ---- the editor -------------------------------------------------------------------

  blockOf(id: BlockId): BlockView | undefined {
    return this.env.blocks().find((b) => b.id === id)
  }

  /** Destroys the editor; a split in flight keeps what the user typed, and holds its block until its answer. */
  private dropEditor() {
    const s = this.splitting
    if (this.mounted && s?.id === this.mounted.id && s.t1 === undefined) {
      s.t1 = this.mounted.ed.text()
      s.release = this.hold(s.id)
    }
    this.destroyEditor()
  }

  private destroyEditor() {
    this.closeMenu()
    this.mounted?.ed.destroy()
    this.mounted = null
  }

  /** Ends editing; sends nothing but the settle of a state typed or removed by hand. */
  close() {
    const text = this.editedText()
    this.lockedText = ''
    this.dropEditor()
    this.editingId = null
    this.settle(text)
  }

  /** The text of the edited block now: the editor's, else the shown block's. */
  private editedText(): string | null {
    const o = this.opened
    if (!o) return null
    if (this.mounted?.id === o.id) return this.mounted.ed.text()
    return this.blockOf(o.id)?.text ?? null
  }

  /**
   * The editor of the block opened at `opened` closed with `text`: if its state changed since it opened,
   * `block.settle` asks the core for the lines that state brings (after the pending typing, as the queue keeps
   * order). A block gone by then is no error.
   */
  private settle(text: string | null) {
    const o = this.opened
    this.opened = null
    if (!o || text === null) return
    const cmd = settleCommand(o.id, o.state, text, this.keywords)
    if (cmd) void this.exec(cmd, (code) => code === 'unknownBlock')
  }

  /**
   * A new notes folder is open: block ids start again, so what was typed into the old folder's blocks is
   * forgotten (Keep mine on a block of the new folder must never send old text).
   */
  newFolder() {
    this.typed.clear()
    this.opened = null
    // A block of the old folder held for a stored replay is not the new folder's block with that id.
    this.folder++
    this.turns++
    this.holds.clear()
  }

  /**
   * Edits block `id` with the caret at `cursor16` (UTF-16); any other editor goes first. A block being split without
   * its editor opens when that ends, on its text then, unless `edit` or `leave` was called meanwhile.
   */
  async edit(id: BlockId, cursor16: number, text?: string) {
    const b = this.blockOf(id)
    if (!b) return
    const held = this.holds.get(id)
    if (held) {
      if (this.editingId !== null) {
        this.close()
        void this.env.client.flush()
      }
      const turn = ++this.turns
      const after = await held
      if (turn !== this.turns) return
      const now = after ?? this.blockOf(id)?.text
      if (now !== undefined) await this.edit(id, Math.min(cursor16, now.length), now)
      return
    }
    this.turns++
    if (this.editingId !== null && this.editingId !== id) {
      const left = this.editedText()
      this.dropEditor()
      void this.env.client.flush()
      this.settle(left)
    }
    if (this.opened?.id !== id) this.opened = { id, state: b.state }
    this.editingId = id
    await this.reconcile({ text: text ?? b.text, cursor16 }, true)
  }

  editAtEnd(id: BlockId) {
    const b = this.blockOf(id)
    if (b) void this.edit(id, b.text.length)
  }

  /**
   * A link dropped on the edited block (a page dragged from the sidebar): `text` goes in at the place under the
   * window point (`x`, `y`), else at the caret, as if typed; the caret goes after it and the editor takes the focus.
   * While the editor is locked it waits, as a typed key does.
   */
  dropText(x: number, y: number, text: string) {
    const m = this.mounted
    if (!m) return
    m.ed.run((view) => {
      if (view.state.readOnly) {
        this.lockedText += text
        return
      }
      const at = view.posAtCoords({ x, y }) ?? view.state.selection.main.head
      view.dispatch({
        changes: { from: at, insert: text },
        selection: EditorSelection.cursor(at + text.length),
        userEvent: 'input.drop',
        scrollIntoView: true,
      })
      view.focus()
    })
  }

  /** Leaves the block: flushes its text; the output renders it again. */
  leave() {
    // A click into a block being split waits no more.
    this.turns++
    if (this.editingId === null) return
    this.close()
    void this.env.client.flush()
  }

  /**
   * Makes the editor match `editingId` once the DOM has settled: mounts it in the
   * block's slot (again, if the slot was rebuilt), and applies `target` if given.
   */
  async reconcile(target: { text: string; cursor16: number } | null, focus = false) {
    await tick()
    const id = this.editingId
    if (id === null) return this.close()
    const slot = this.env.slot
      ? this.env.slot(id)
      : document.querySelector<HTMLElement>(`[data-block-id="${id}"] .editor-slot`)
    if (!slot) return this.close()
    const editor = this.mounted
    if (editor && editor.id === id && editor.slot === slot) {
      // Focus first: focusing takes the DOM selection, which a moved row has lost.
      if (focus) editor.ed.focus()
      if (target) editor.ed.setText(target.text, target.cursor16)
      return
    }
    // A new block, or Svelte rebuilt the slot: mount (again), keeping the text and caret.
    const keep = editor?.id === id ? editor.ed : null
    const text = target?.text ?? keep?.text() ?? this.blockOf(id)?.text ?? ''
    const cursor16 = target?.cursor16 ?? keep?.cursor16() ?? text.length
    this.destroyEditor()
    const canApply = () => this.locks === 0 && this.splitting === null
    // Link completion goes first: while it has the caret, the slash menu stays closed.
    const link = createCaretMenu(linkSource(
      () => this.pageNames(),
      () => this.env.tags?.() ?? [],
    ), {
      show: (m) => this.env.showMenu('link', m),
      canApply,
    })
    const slash = createSlash({
      states: () => this.env.states(),
      show: (m) => this.env.showMenu('slash', m),
      // `run` sends the pending text (without the `/query`) first.
      setState: (keyword) => void this.exec({ type: 'blocks.setState', ids: [id], keyword }),
      pickDate: () =>
        this.env.pickDate?.((key) => {
          // The block may have been left while the picker was open.
          if (this.mounted?.id !== id) return
          this.mounted.ed.insert(`[[${key}]]`)
          this.mounted.ed.focus()
        }),
      canApply,
      blocked: () => link.active(),
    })
    const ed = (this.env.mount ?? mountEditor)(slot, text, cursor16, this.hooksFor(id), {
      keywords: this.keywords,
      editable: this.locks === 0,
      extensions: [link.extension, slash.extension],
    })
    this.mounted = { id, slot, ed, menus: { link, slash } }
    ed.focus()
  }

  /** The page names for link completion; a failure is shown and offers none. */
  private pageNames(): Promise<NameView[]> {
    return this.env.client.run({ type: 'pages.list' }).then(
      (out) => answerOf(out, 'names') ?? [],
      (e) => {
        this.refuse(e)
        return []
      },
    )
  }

  /** Applies item `i` of the open caret menu `which`. */
  chooseMenu(which: CaretMenuKind, i: number) {
    this.mounted?.menus[which].choose(i)
  }

  refreshMenus() {
    const e = this.mounted
    // Link completion first: while it has the caret, the slash menu stays closed.
    e?.ed.run((v) => {
      e.menus.link.sync(v)
      e.menus.slash.sync(v)
    })
  }

  /** The notes changed outside the window: an open link completion lists the page names and aliases again. */
  reloadNames() {
    this.mounted?.menus.link.reload()
  }

  closeMenu() {
    this.mounted?.menus.link.close()
    this.mounted?.menus.slash.close()
  }

  private hooksFor(id: BlockId): EditorHooks {
    return {
      onChange: (text) => {
        // During a split the typed text is carried over when its output arrives.
        if (this.splitting?.id !== id) this.setTextDebounced(id, text)
      },
      onLockedText: (text) => void (this.lockedText += text),
      onAction: (a, ctx) => {
        // Any outline key moves things: the menu would sit at stale coordinates.
        this.closeMenu()
        if (a === 'leave') return this.leave()
        if (this.locks > 0) return
        if (this.splitting?.id === id) this.splitting.queued.push({ a, at: ctx.cursor16 })
        else this.act(id, a)
      },
      onDelete: (forward, ctx) => {
        // During a split, a delete at the new block's part waits for the new block.
        const s = this.splitting
        if (s?.id !== id || this.locks > 0) return false
        const held = heldDelete(forward ? 'Delete' : 'Backspace', ctx.cursor16, s.at)
        if (!held) return false
        s.queued.push({ a: held, at: ctx.cursor16 })
        return true
      },
      // During a split, the text before the typing place is the old block's, or text typed before a replayed Enter.
      caretFloor: () => (this.splitting?.id === id ? this.splitting.at : null),
      onOutlinePaste: (text) => {
        // The editor changed under the paste: the text stays in the clipboard.
        if (this.mounted?.id !== id) return this.env.notify({ kind: 'refused', message: PASTE_STALE })
        // The editor is locked or a split runs: the text stays in the clipboard.
        if (this.locks > 0 || this.splitting) return this.env.notify({ kind: 'refused', message: PASTE_SKIPPED })
        const ed = this.mounted.ed
        // A selection goes first; it comes back if the core refuses the paste.
        const { from, to } = ed.selection()
        const removed = ed.text().slice(from, to)
        ed.insert('')
        const at = utf16ToUtf8(ed.text(), ed.cursor16())
        // In an open card, pasted lines go under the task (§7.6).
        const under = isCardTask(id, this.env.card?.() ?? null)
        const cmd: Command = under ? { type: 'block.paste', id, at, text, under } : { type: 'block.paste', id, at, text }
        void this.exec(cmd, () => {
          if (removed) this.putBack(id, from, removed)
          return false // The refusal is still shown.
        })
      },
    }
  }

  /** Puts `slice` back into block `id` at `at` (UTF-16): in the editor if it is still there, and to the core. */
  private putBack(id: BlockId, at: number, slice: string) {
    const ed = this.mounted?.id === id ? this.mounted.ed : null
    const base = ed ? ed.text() : this.blockOf(id)?.text
    if (base === undefined) return
    const r = restoreRemoved(base, at, slice)
    this.setTextDebounced(id, r.text)
    ed?.setText(r.text, r.cursor16)
  }

  // ---- actions ------------------------------------------------------------------

  /** Sets (or with null removes) block `id`'s due date; pending typing goes first, and the editor shows the core's text. */
  setDue(id: BlockId, due: string | null): Promise<void> {
    return this.exec({ type: 'block.setDue', id, due })
  }

  /**
   * `Ctrl D` in block `id`: the typed text goes to the core first, so whether the block is a task is decided on the
   * text as typed (a keyword typed a moment ago counts), then the due calendar opens at the caret.
   */
  private async pickDue(id: BlockId) {
    await this.env.client.flush()
    const ed = this.mounted?.id === id ? this.mounted.ed : null
    if (!ed || this.editingId !== id) return
    const at: { caret?: Box } = {}
    ed.run((v) => {
      const r = v.coordsAtPos(v.state.selection.main.head) ?? v.contentDOM.getBoundingClientRect()
      at.caret = { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
    })
    if (at.caret) this.env.pickDue?.(id, at.caret)
  }

  /**
   * Starts a split of block `id` at the caret; one split at a time. With `under` (an open card's task) the new block
   * is its first child, and at the start or inside the state keyword the task line stays whole (`taskSplitAt`).
   */
  private split(id: BlockId, ed: BlockEditor, under: boolean) {
    // A second one would orphan what was typed during the first.
    if (this.splitting) return
    ed.insert('') // A selection goes first.
    const t0 = ed.text()
    const c = under ? taskSplitAt(t0, ed.cursor16(), this.keywords) : ed.cursor16()
    const s: Splitting = { id, t0, c, at: c, queued: [] }
    const at = utf16ToUtf8(s.t0, s.c)
    const cmd: Command = under ? { type: 'block.split', id, at, under } : { type: 'block.split', id, at }
    void this.exec(cmd, (code) => splitFailed(this.splitHost, s, code))
    this.splitting = s
  }

  /** An outline key pressed in the editor of block `id`. */
  act(id: BlockId, a: Action) {
    const ed = this.mounted?.id === id ? this.mounted.ed : null
    if (!ed) return
    // An open card keeps its text inside the task.
    const rule = cardKey(a, id, this.env.card?.() ?? null)
    if (rule === 'none') return
    switch (a) {
      case 'split':
        this.split(id, ed, rule === 'splitUnder')
        return
      case 'merge':
      case 'indent':
      case 'outdent':
      case 'moveUp':
      case 'moveDown':
      case 'cycleState':
      case 'removeState':
      case 'undo':
      case 'redo': {
        const c = this.commandOf(id, a)
        if (c) void this.exec(c.cmd, c.handled)
        return
      }
      case 'focusPrev':
      case 'focusNext': {
        const shown = visible(this.env.order?.(id) ?? this.env.blocks(), this.folded)
        const i = shown.findIndex((b) => b.id === id)
        const next = shown[a === 'focusPrev' ? i - 1 : i + 1]
        if (i >= 0 && next) void this.edit(next.id, a === 'focusPrev' ? next.text.length : 0)
        return
      }
      case 'leave':
        this.leave()
        return
      case 'extendUp':
      case 'extendDown':
        this.env.selectWithNeighbour(id, a === 'extendUp' ? -1 : 1)
        return
      case 'deleteBlock': {
        // The caret target among the shown rows of the block's own page (a feed shows several days).
        const page = this.env.pageOf(id)
        const rows = visible(this.env.order?.(id) ?? this.env.blocks(), this.folded).filter((b) => this.env.pageOf(b.id) === page)
        const { cmd } = this.commandOf(id, a)!
        this.deleteTargets.set(cmd, deleteFocus(rows, id))
        void this.exec(cmd)
        return
      }
      case 'setDue':
        void this.pickDue(id)
        return
    }
  }

  /**
   * The command outline key `a` sends for block `id` that needs no editor, with the refusal it claims; null for the
   * other keys, and for undo or redo off any page. `act` sends it from the editor, `actStored` for a block left.
   */
  private commandOf(id: BlockId, a: Action): { cmd: Command; handled?: (code: string | null) => boolean } | null {
    switch (a) {
      case 'merge':
        return { cmd: { type: 'block.merge', id }, handled: (code) => code === 'noPrevious' }
      case 'indent':
      case 'outdent':
      case 'moveUp':
      case 'moveDown':
        return { cmd: { type: blockCommand[a], ids: [id] } }
      case 'cycleState':
        return { cmd: { type: 'block.cycleState', id } }
      case 'removeState':
        // The slash menu's route: the core removes the keyword and the lines that come with it.
        return { cmd: { type: 'blocks.setState', ids: [id], keyword: null } }
      case 'undo':
      case 'redo': {
        const page = this.env.pageOf(id)
        return page === null ? null : { cmd: { type: a === 'undo' ? 'history.undo' : 'history.redo', page } }
      }
      case 'deleteBlock':
        return { cmd: { type: 'block.delete', id } }
      default:
        return null
    }
  }
}

/** Whether `cmd` sets block `id`'s state through the core (which writes the lines that state brings). */
function setsStateOf(cmd: Command, id: BlockId): boolean {
  if (cmd.type === 'block.cycleState' || cmd.type === 'block.stepState') return cmd.id === id
  return cmd.type === 'blocks.setState' && cmd.ids.includes(id)
}

/** Editor updates run after `apply` returns; their failures are logged, never unhandled. */
function background(p: Promise<unknown>): Promise<void> {
  return p.then(
    () => {},
    (e) => console.error('editor update failed', e),
  )
}
