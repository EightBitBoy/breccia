<script lang="ts">
  import { fromAction } from 'svelte/attachments'
  import type { BlockView } from '../lib/types'
  import { visible } from '../lib/tree'
  import { emptyPageText } from '../lib/emptyPage'
  import { washRows } from '../lib/pageColors'
  import BlockRow from './BlockRow.svelte'
  import { linkTarget } from '../lib/dnd'

  let {
    blocks,
    folded,
    editingId,
    selected,
    flash = null,
    hasFile = false,
    pageKey = null,
    onedit,
    ontoggle,
    onstart,
  }: {
    /** All of the page's blocks; folded subtrees are left out here. */
    blocks: BlockView[]
    folded: Set<number>
    editingId: number | null
    /** The selected blocks (multi-select). */
    selected: number[]
    /** A block to highlight briefly. */
    flash?: number | null
    /** Whether the page has a file (a moved page's file may be empty); the journal feed leaves it out. */
    hasFile?: boolean
    /** The page's key: an empty page's start line takes a link dragged from the sidebar. */
    pageKey?: string | null
    onedit: (id: number, shift: boolean) => void
    ontoggle: (id: number) => void
    onstart: () => void
  } = $props()

  const shown = $derived(visible(blocks, folded))
  /** Page color washes over the shown rows; only journal blocks have a topic, so other pages get none. */
  const washes = $derived(washRows(shown))
</script>

{#if blocks.length === 0}
  <button
    class="start"
    data-testid="start-writing"
    onclick={onstart}
    {@attach fromAction(linkTarget, () => pageKey === null ? null : { page: pageKey })}>{emptyPageText(hasFile)}</button
  >
{:else}
  <div class="outline">
    {#each shown as b, i (b.id)}
      <BlockRow
        block={b}
        editing={b.id === editingId}
        selected={selected.includes(b.id)}
        folded={folded.has(b.id)}
        flash={b.id === flash}
        wash={washes[i]}
        linkDrops
        {onedit}
        {ontoggle}
      />
    {/each}
  </div>
{/if}
