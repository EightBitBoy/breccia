<script lang="ts">
  // The "Set to" list on a task's state chip (spec §7.2): a right-click on the chip (TODO, DOING, …) opens it at the
  // chip, headed "Set to", with every other state in Settings order, each in its color (`stateChoices`). A pick sets
  // the task's state. A pick, Esc or a click outside closes it, and the focus goes back where it was before the
  // right-click, unless a click outside put it elsewhere or that element is gone; when nothing held it, nothing holds
  // it afterwards (as the task menu does).
  import { DropdownMenu } from 'bits-ui'
  import { stateChoices, stateItemLabel, type StateMenuAt } from '../lib/stateMenu'
  import type { BlockId, StateView } from '../lib/types'

  let {
    at,
    states,
    focus = null,
    onpick,
    onclose,
  }: {
    /** Where the list is open, or null when it is closed. */
    at: StateMenuAt | null
    /** The states as they are in Settings now. */
    states: StateView[]
    /** Where the focus was before the right-click, or null when nothing held it. */
    focus?: HTMLElement | null
    /** A state was picked for the task `id`. */
    onpick: (id: BlockId, keyword: string) => void
    /** The list asks to close (a pick, Esc, a click outside). */
    onclose: () => void
  } = $props()

  const choices = $derived(at ? stateChoices(states, at.current) : [])
  /** The chip's box, as the list's anchor. */
  const anchor = $derived.by(() => {
    if (!at) return null
    const { left, top, right, bottom } = at.box
    return { getBoundingClientRect: () => new DOMRect(left, top, right - left, bottom - top) }
  })

  /** The list closed: the focus goes back, unless something else took it. */
  function focusBack() {
    const active = document.activeElement
    const onZone = active instanceof HTMLElement && active.matches('.link-zone')
    const free = !active || active === document.body || onZone || !!active.closest('[data-state-menu]')
    if (!free) return
    if (focus?.isConnected) focus.focus({ preventScroll: true })
    else if (onZone) active.blur()
  }
</script>

<DropdownMenu.Root open={at !== null} onOpenChange={(open) => open || onclose()}>
  <DropdownMenu.Portal>
    <DropdownMenu.Content
      class="menu state-menu"
      data-testid="state-menu"
      data-state-menu=""
      customAnchor={anchor}
      side="bottom"
      align="start"
      sideOffset={4}
      collisionPadding={8}
      onCloseAutoFocus={(e) => {
        e.preventDefault()
        focusBack()
      }}
    >
      {#if at}
        {const id = $derived(at.id)}
        <DropdownMenu.Group>
          <DropdownMenu.GroupHeading class="menu-heading">Set to</DropdownMenu.GroupHeading>
          {#each choices as s (s.keyword)}
            <DropdownMenu.Item
              class="menu-item"
              data-testid="state-menu-item"
              data-state={s.keyword}
              aria-label={stateItemLabel(s.keyword)}
              onSelect={() => onpick(id, s.keyword)}
            >
              <span class="st" data-color={s.color}>{s.keyword}</span>
            </DropdownMenu.Item>
          {/each}
        </DropdownMenu.Group>
      {/if}
    </DropdownMenu.Content>
  </DropdownMenu.Portal>
</DropdownMenu.Root>
