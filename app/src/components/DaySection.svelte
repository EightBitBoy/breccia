<script lang="ts">
  import { fromAction } from 'svelte/attachments'
  import { linkDisplay } from '../lib/linkDisplay.svelte'
  import type { Action } from 'svelte/action'
  import type { BlockId, JournalDay, PageView } from '../lib/types'
  import Outline from './Outline.svelte'
  import LinkColorMenu from './LinkColorMenu.svelte'

  let {
    day,
    page,
    folded,
    editingId,
    selected,
    onedit,
    ontoggle,
    onopen,
    onstart,
    onsetcolor,
    onsetdue,
    index,
    style,
    measure,
  }: {
    day: JournalDay
    /** The day's page; null while it is not loaded yet. */
    page: PageView | null
    folded: Set<number>
    editingId: number | null
    selected: number[]
    onedit: (id: number, shift: boolean) => void
    ontoggle: (id: number) => void
    onopen: (key: string) => void
    onstart: (key: string) => void
    /** Give the page `key` a color, or remove it with null (from a right-click on a link or tag). */
    onsetcolor: (key: string, color: string | null) => void
    /** Set the task `id`'s due date, or remove it with null (from a right-click on a task row). */
    onsetdue: (id: BlockId, due: string | null) => void
    /** The feed's row, position and size registration (set by `JournalFeed`). */
    index?: number
    style?: string
    measure?: Action<HTMLElement, void>
  } = $props()

  const register: Action<HTMLElement, void> = (node) => measure?.(node)
</script>

<section class="day" data-testid="day" data-day={day.key} data-index={index} {style} {@attach fromAction(register)}>
  <div class="ptitle">
    <h2 class="day-title-h"><button class="day-title" data-testid="day-title" onclick={() => onopen(day.key)}>{day.title}</button></h2>
  </div>
  {#if page}
    {#if page.preambleHtml}
      <div class="preamble">{@html linkDisplay.apply(page.preambleHtml)}</div>
    {/if}
    <LinkColorMenu targets={page.targets ?? []} blocks={page.blocks} {onsetcolor} {onsetdue}>
      <Outline
        blocks={page.blocks}
        pageKey={day.key}
        {folded}
        {editingId}
        {selected}
        {onedit}
        {ontoggle}
        onstart={() => onstart(day.key)}
      />
    </LinkColorMenu>
  {:else}
    <div class="day-loading">…</div>
  {/if}
</section>
