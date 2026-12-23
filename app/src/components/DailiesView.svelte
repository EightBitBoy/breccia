<script lang="ts">
  import { fromAction } from 'svelte/attachments'
  // The Dailies view: open dailies in file order, then the checked ones (greyed, struck through), then "Add a daily".
  // A checked row slides to its group; rows are dragged within their group or moved with Alt ↑ / Alt ↓.
  import { onMount, tick } from 'svelte'
  import { flip } from 'svelte/animate'
  import { ContextMenu } from 'bits-ui'
  import {
    addShown,
    dailyEntries,
    deleteQuestion,
    dotKey,
    dotLabel,
    dotRefocus,
    PendingRefocus,
    dotStop,
    dotStrip,
    dotFocusTo,
    firstDotShown,
    editOutcome,
    doneLabel,
    dropPlace,
    moveTarget,
    stepTarget,
    streakLabel,
    tickedTip,
  } from '../lib/dailies'
  import type { DayDot } from '../lib/dailies'
  import type { Dailies } from '../lib/dailies.svelte'
  import { dailyDrag, dailyDrop, watchDailyDrops } from '../lib/dnd'
  import type { BlockId, DailyView } from '../lib/types'

  let {
    dailies,
    onconfirm,
  }: {
    dailies: Dailies
    /** Asks a question in the app's confirm dialog; resolves true for the button `ok`. */
    onconfirm: (message: string, ok: string) => Promise<boolean>
  } = $props()

  type Group = 'open' | 'checked'

  const groups = $derived(dailies.groups)
  /** One keyed list, so a row slides from one group to the other (or into the closed "Done" section). */
  const entries = $derived(dailyEntries(groups, dailies.allDone, dailies.doneOpen))
  const ids = (g: Group) => (g === 'open' ? groups.open : groups.checked).map((d) => d.id)
  const groupOf = (id: BlockId): Group | null =>
    groups.open.some((d) => d.id === id) ? 'open' : groups.checked.some((d) => d.id === id) ? 'checked' : null

  let reduced = $state(false)
  let listEl: HTMLElement | undefined = $state()
  onMount(() => {
    reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!listEl) return
    return watchDailyDrops(listEl, (id, over, after) => {
      const g = groupOf(id)
      if (g === null || groupOf(over) !== g) return
      const group = ids(g)
      const place = dropPlace(group, id, over, after)
      if (place === null) return
      const d = dailies.list?.find((x) => x.id === id)
      const before = moveTarget(dailies.list ?? [], group, id, place)
      if (d && before !== undefined) void dailies.move(d, before)
    })
  })

  /** The daily whose text is being edited, the row as it was when the field opened, and the field's text. */
  let editing = $state<BlockId | null>(null)
  let editRow: DailyView | null = null
  let draft = $state('')

  function rowEl(id: BlockId): HTMLElement | null {
    return listEl?.querySelector<HTMLElement>(`[data-daily="${id}"] .daily-text`) ?? null
  }

  function startEdit(d: DailyView) {
    editing = d.id
    editRow = d
    draft = d.text
  }

  /** Enter or leaving the field saves; an unchanged field changes nothing; an emptied one asks to delete the daily. */
  async function endEdit(save: boolean) {
    const id = editing
    const row = editRow
    if (id === null || row === null) return
    editing = null
    editRow = null
    const old = dailies.list?.find((x) => x.id === id)
    const out = editOutcome(row, draft)
    // The text the field opened with goes along: a daily changed outside meanwhile is refused, not overwritten.
    if (save && old && out.kind === 'edit') void dailies.edit(row, out.text)
    if (save && old && out.kind === 'delete') await askDelete(row)
    await tick()
    rowEl(id)?.focus()
  }

  function editKey(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault()
      void endEdit(true)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      void endEdit(false)
    }
  }

  function focusField(el: HTMLInputElement) {
    el.focus()
    el.select()
  }

  /** The checkbox shows the list's answer, not the click: the click only sends the command. */
  function toggle(e: Event, d: DailyView, group: Group) {
    e.preventDefault()
    void (group === 'open' ? dailies.check(d) : dailies.uncheck(d))
  }

  function rowKey(e: KeyboardEvent, d: DailyView, group: Group) {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || editing !== null) return
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    e.preventDefault()
    e.stopPropagation()
    const before = stepTarget(dailies.list ?? [], ids(group), d.id, e.key === 'ArrowUp' ? -1 : 1)
    if (before !== undefined) void dailies.move(d, before)
  }

  /** Per daily, the dot last focused while the view is open: the row's one Tab stop among its dots. */
  let lastDot = $state(new Map<BlockId, number>())

  /** The strip's dots and the index of the first one that shows whole (a short row clips the oldest dots). */
  function shownFrom(strip: HTMLElement): { dots: HTMLElement[]; first: number } {
    const dots = [...strip.querySelectorAll<HTMLElement>('.daily-dot')]
    const first = firstDotShown(
      strip.getBoundingClientRect().left,
      dots.map((dot) => dot.getBoundingClientRect().left),
    )
    return { dots, first }
  }

  /** The dot a pointer pressed (a mouse click on a half-cut dot keeps the focus there), or the dot the refocus moves
   *  the focus to; the next dot focus, or that dot's blur, clears it. */
  let pointed: HTMLElement | null = null

  /** A focus that lands on a clipped dot (the remembered Tab stop, after the row got shorter) moves on to the first dot
   *  that shows, except on a dot a pointer pressed or the refocus moved it to (`pointed`); that focus stores its own
   *  index. */
  function dotFocus(e: FocusEvent, id: BlockId, i: number) {
    const keep = pointed === e.currentTarget
    pointed = null
    const strip = (e.currentTarget as HTMLElement).closest<HTMLElement>('.daily-dots')
    if (strip) {
      const { dots, first } = shownFrom(strip)
      const to = dotFocusTo(i, first, keep)
      if (to !== i) {
        dots[to]?.focus()
        return
      }
    }
    if (lastDot.get(id) !== i) lastDot = new Map(lastDot).set(id, i)
  }

  /** Arrows, Home and End move between the days that show; with a modifier held they are left to other shortcuts.
   *  Space or Enter on a clipped dot (even with a modifier) moves the focus to the first dot that shows, no click. */
  function dotsKey(e: KeyboardEvent) {
    const { dots, first } = shownFrom(e.currentTarget as HTMLElement)
    const index = dots.indexOf(e.target as HTMLElement)
    if (index < 0) return
    const to = dotKey(e.key, index, dots.length, first, e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
    if (to === null) return
    e.preventDefault()
    dots[to].focus()
  }

  const refocus = new PendingRefocus()

  async function dotClick(e: MouseEvent, d: DailyView, dot: DayDot) {
    const mine =
      document.activeElement === e.currentTarget ? refocus.start(d.id, dot.day, dailies.list) : null
    await dailies.toggleDay(d, dot)
    if (mine) refocus.settled(mine, dailies.list)
  }

  // After each redraw: the answer (a `dailies:changed` event, which may come after the command's answer) can move the
  // row (a tick moves it to the Done section), which drops the focus; it goes back to the same day's dot (also a
  // half-cut one), or to the Done header when the row went into the closed Done section. A click that settles without a
  // new list drops the refocus; a row that left the list sends the focus nowhere.
  $effect(() => {
    void entries
    const r = refocus.current
    if (r === null || !listEl) return
    const dot = listEl.querySelector<HTMLElement>(`[data-daily="${r.id}"] .daily-dot[data-day="${r.day}"]`)
    const fold = listEl.querySelector<HTMLElement>('[data-testid="dailies-fold"]')
    const a = document.activeElement
    const focus = a === null || a === document.body ? 'lost' : a === dot ? 'dot' : 'elsewhere'
    const to = dotRefocus(dailies.list !== r.list, focus, dot !== null, fold !== null, groupOf(r.id) === 'checked')
    if (to === 'wait') return
    refocus.current = null
    if (to === 'dot' && dot) {
      pointed = dot
      dot.focus()
      // a focus that did not take (the dot is gone from the layout) must not leave the pointer mark on it
      if (document.activeElement !== dot) pointed = null
    }
    if (to === 'fold') fold?.focus()
  })

  let addText = $state('')
  /** The + beside the title opened the field (or it took the focus while there were no dailies). */
  let addOpen = $state(false)
  let addEl: HTMLInputElement | undefined = $state()
  const showAdd = $derived(addShown(dailies.list, addOpen))

  async function openAdd() {
    addOpen = true
    await tick()
    addEl?.focus()
  }

  /** Esc, or leaving the field empty, closes it; typed text keeps it open. */
  function closeAdd() {
    addOpen = false
    addText = ''
  }

  /** Enter adds the daily and empties the field, which keeps the focus; refused text comes back. */
  async function addKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      closeAdd()
      return
    }
    if (e.key !== 'Enter') return
    e.preventDefault()
    const text = addText.trim()
    if (text === '') return
    addText = ''
    const ok = await dailies.add(text)
    if (!ok && addText === '') addText = text
  }

  /** The row the context menu was opened on; null elsewhere in the list. */
  let menuFor = $state<DailyView | null>(null)
  /** "Edit" was chosen: the field opens once the menu has closed (it would take the focus back). */
  let editAfterMenu: DailyView | null = null

  // The edit field keeps the browser's text menu (Cut, Copy, Paste): its right-click never reaches `pick`. Any other
  // right-click while a daily is being edited opens no menu.
  function pick(e: MouseEvent) {
    const id = Number((e.target as Element | null)?.closest?.('[data-daily]')?.getAttribute('data-daily'))
    menuFor = dailies.list?.find((x) => x.id === id) ?? null
    if (menuFor === null || editing !== null) {
      menuFor = null
      e.preventDefault()
    }
  }

  async function askDelete(d: DailyView) {
    // `d` is the row the menu was opened on: a daily changed outside while the dialog was open is refused.
    if (await onconfirm(deleteQuestion(d), 'Delete')) await dailies.remove(d)
  }
</script>

<section class="dailies" data-testid="dailies">
  <div class="ptitle">
    <h1>Dailies</h1>
    <button class="daily-new" data-testid="dailies-add-open" title="Add a daily" aria-label="Add a daily" onclick={() => void openAdd()}
      >+</button
    >
  </div>
  {#if dailies.list !== null && dailies.list.length === 0}
    <p class="pempty" data-testid="dailies-empty">
      No dailies yet. Add the things you do every day, such as checking your emails.
    </p>
  {/if}
  <ContextMenu.Root>
    <ContextMenu.Trigger class="daily-zone" oncontextmenu={pick}>
      <div class="daily-list" role="list" aria-label="Dailies" bind:this={listEl}>
        {#each entries as e (e.key)}
          <div class="daily-slot" role="listitem" animate:flip={{ duration: reduced ? 0 : 150 }}>
            {#if e.key === 'done'}
              <p class="dailies-done" data-testid="dailies-done">All done for today</p>
            {:else if e.key === 'fold'}
              <button
                class="daily-fold"
                data-testid="dailies-fold"
                aria-expanded={e.open}
                onclick={() => (dailies.doneOpen = !dailies.doneOpen)}
                ><span class={['tri', { open: e.open }]} aria-hidden="true">▸</span>{doneLabel(e.count)}</button
              >
            {:else if 'd' in e}
              {const d = $derived(e.d)}
              {const group = $derived(e.group)}
              {const strip = $derived(dotStrip(d, dailies.now, dailies.reset, dailies.daysShown))}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div
                class={['daily', { checked: group === 'checked' }]}
                data-testid="daily-row"
                data-daily={d.id}
                data-checked={group === 'checked'}
                title={group === 'checked' ? tickedTip(d.checked, dailies.now) : undefined}
                {@attach fromAction(dailyDrag, () => ({ id: d.id, group, disabled: editing === d.id }))}
                {@attach fromAction(dailyDrop, () => ({ id: d.id, group }))}
                onkeydown={(ev) => rowKey(ev, d, group)}
              >
                <!-- A hint for the pointer: the whole row drags, the handle shows where to take it. -->
                <span class="daily-grip" data-testid="daily-grip" aria-hidden="true" title="Drag to reorder">
                  <svg viewBox="0 0 10 16" width="8" height="13" fill="currentColor">
                    {#each [3, 8, 13] as cy (cy)}<circle cx="2.5" {cy} r="1.4" /><circle cx="7.5" {cy} r="1.4" />{/each}
                  </svg>
                </span>
                <input
                  type="checkbox"
                  data-testid="daily-check"
                  aria-label={d.text}
                  checked={group === 'checked'}
                  onclick={(ev) => toggle(ev, d, group)}
                />
                {#if editing === d.id}
                  <input
                    class="daily-edit"
                    data-testid="daily-edit"
                    spellcheck="false"
                    aria-label="Daily"
                    bind:value={draft}
                    {@attach fromAction(focusField)}
                    onkeydown={editKey}
                    oncontextmenu={(ev) => ev.stopPropagation()}
                    onblur={() => void endEdit(true)}
                  />
                {:else}
                  <button class="daily-text" data-testid="daily-text" onclick={() => startEdit(d)}>{d.text}</button>
                {/if}
                {#if strip}
                  <!-- Oldest day on the left, today on the right; a short row clips the oldest dots (the strip is
                       right-aligned). A click marks the day done or not done (today's dot is the tick). The strip is one
                       Tab stop (yesterday's dot, then the dot last used); the arrows, Home and End move between the days,
                       Space and Enter click. A mouse click on a half-cut dot marks that day and keeps the focus there;
                       the keyboard stops at the first dot that shows. A strip hidden in a narrow row (display: none)
                       has no Tab stop. -->
                  <!-- `draggable` makes the strip the drag source of a press on it, and cancelling that drag keeps a
                       dot click from dragging the row (the row's drag only starts from the row itself). -->
                  {const stop = $derived(dotStop(strip.dots.length, lastDot.get(d.id) ?? null))}
                  <!-- The toolbar itself takes no focus: its dots carry the one Tab stop (a roving tabindex). -->
                  <!-- svelte-ignore a11y_interactive_supports_focus -->
                  <span
                    class="daily-dots"
                    data-testid="daily-dots"
                    role="toolbar"
                    aria-label={`Days of ${d.text}`}
                    draggable="true"
                    ondragstart={(ev) => ev.preventDefault()}
                    onkeydown={dotsKey}
                  >
                    {#each strip.dots as dot, i (dot.day)}
                      <button
                        class={['daily-dot', { done: dot.done, today: dot.today }]}
                        data-testid="daily-dot"
                        data-day={dot.day}
                        data-done={dot.done}
                        data-today={dot.today}
                        tabindex={i === stop ? 0 : -1}
                        aria-pressed={dot.done}
                        aria-label={dotLabel(dot)}
                        title={dotLabel(dot)}
                        onpointerdown={(ev) => (pointed = ev.currentTarget)}
                        onblur={(ev) => {
                          if (pointed === ev.currentTarget) pointed = null
                        }}
                        onfocus={(ev) => dotFocus(ev, d.id, i)}
                        onclick={(ev) => void dotClick(ev, d, dot)}
                      ></button>
                    {/each}
                  </span>
                  <span class="daily-streak-slot">
                    {#if strip.streak > 0}
                      <span class="daily-streak" data-testid="daily-streak" role="img" aria-label={streakLabel(strip.streak)} title={streakLabel(strip.streak)}
                        >{strip.streak}</span
                      >
                    {/if}
                  </span>
                {/if}
              </div>
            {/if}
          </div>
        {/each}
      </div>
    </ContextMenu.Trigger>
    {#if menuFor}
      {const d = $derived(menuFor)}
      <ContextMenu.Portal>
        <ContextMenu.Content
          class="menu"
          data-testid="daily-menu"
          onCloseAutoFocus={(ev) => {
            if (editAfterMenu === null) return
            ev.preventDefault()
            startEdit(editAfterMenu)
            editAfterMenu = null
          }}
        >
          <ContextMenu.Item class="menu-item" data-op="edit" onSelect={() => (editAfterMenu = d)}>Edit</ContextMenu.Item>
          <ContextMenu.Item class="menu-item" data-op="delete" onSelect={() => void askDelete(d)}>Delete</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    {/if}
  </ContextMenu.Root>
  {#if showAdd}
    <input
      class="daily-add"
      data-testid="daily-add"
      placeholder="Add a daily"
      spellcheck="false"
      bind:this={addEl}
      bind:value={addText}
      onfocus={() => (addOpen = true)}
      onblur={() => {
        if (addText.trim() === '') closeAdd()
      }}
      onkeydown={(e) => void addKey(e)}
    />
  {/if}
</section>
