// The "Set to" list on a task's state chip (spec §7.2): a right-click on the chip lists the other states.

import type { Box } from './linkColor'
import type { BlockId, StateView } from './types'

/** Where the list is open: the task, its keyword now, and the chip's box the list hangs from. */
export interface StateMenuAt {
  id: BlockId
  current: string
  box: Box
}

/**
 * The states the list offers: every state in Settings order but `current`. A keyword that is no longer a state leaves
 * them all; there is no "No state" item.
 */
export function stateChoices(states: readonly StateView[], current: string): StateView[] {
  return states.filter((s) => s.keyword !== current)
}

/** The name an item is announced by. */
export function stateItemLabel(keyword: string): string {
  return `Set to ${keyword}`
}
