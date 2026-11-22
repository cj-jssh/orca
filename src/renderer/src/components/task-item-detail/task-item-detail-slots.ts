import type { ReactNode } from 'react'
import type { TaskItemDetailRef } from '../../../../shared/work-items/task-item-detail'

/** One tab the page's tab bar renders. `content` is the mounted body of the tab. */
export type TaskItemDetailTab = {
  id: string
  label: string
  icon?: ReactNode
  count?: number
  content: ReactNode
}

/**
 * What a provider contributes to the shared detail page.
 *
 * The page owns the frame — routing, back/close, the tab bar, and a default
 * header/body/footer driven by the provider's neutral adapter. A contribution
 * replaces any region the provider already owns richer machinery for, so its
 * existing components mount inside the same page instead of beside it.
 */
export type TaskItemDetailSlots = {
  /** Replaces the default header strip (back row, identity, actions). */
  header?: ReactNode
  /** Content between the header and the tab bar, e.g. an edit strip. */
  aboveTabs?: ReactNode
  /** The tabs to render. Providers without one still get the default conversation tab. */
  tabs?: readonly TaskItemDetailTab[]
  /** True when the provider's conversation tab posts comments itself. */
  ownsCommentComposer?: boolean
  /** True when the provider's own sections handle close/reopen. */
  ownsStateActions?: boolean
}

export type TaskItemDetailSlotArgs = {
  target: TaskItemDetailRef
  /** Bumped by the page's refresh button, so a contribution rereads with the page. */
  reloadKey: number
  /** Start a workspace from this item; the page's own create-workspace flow. */
  onUse: () => void
}
