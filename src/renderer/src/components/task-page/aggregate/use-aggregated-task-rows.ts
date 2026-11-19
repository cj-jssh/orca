import { useMemo } from 'react'
import type { TaskProvider } from '../../../../../shared/work-items/task-providers'
import type { TaskRow } from '../../../../../shared/work-items/task-row'
import {
  createTaskRowCursor,
  filterTaskRowCursors,
  mergeTaskRowCursors,
  type TaskRowCursor
} from '../../../../../shared/work-items/task-row-merge'
import type { TaskInvolvement, TaskState, TaskViewKind } from '../../../../../shared/work-items/task-view-state'

/**
 * One provider's rows for the panel's current view. Providers hand over their own
 * already-fetched page; the panel does not know how each one got it.
 */
export type TaskSourcePage = {
  provider: TaskProvider
  rows: readonly TaskRow[]
  /** Null when this provider has nothing further to offer for this view. */
  nextCursor: string | null
  /** The provider's own loading flag, surfaced so the panel can dim its rows. */
  loading: boolean
}

export type TaskSourcePages = Partial<Record<TaskProvider, TaskSourcePage>>

/**
 * Rows already fetched per provider, for the view they belong to. A page is only valid
 * for the view it was fetched under, so the caller passes the view it is rendering and
 * the hook never mixes a stale page into a new view.
 */
export type AggregatedTaskRows = {
  rows: readonly TaskRow[]
  /** True while any contributing provider is still loading its first page. */
  loading: boolean
  /** Providers with more to offer; the panel asks exactly these for another page. */
  providersWithMore: readonly TaskProvider[]
}

/**
 * Merge the linked sources' rows into one list for the panel's view.
 *
 * `take` bounds the visible list. Each provider keeps its own buffered page, so the
 * merged list never fetches everything just to sort it — it reads each source's head
 * and continues from where it stopped.
 */
export function aggregateTaskRows(args: {
  pages: TaskSourcePages
  /** Providers the person filtered to; empty means all linked sources. */
  selectedProviders: readonly TaskProvider[]
  view: { state: TaskState; kind: TaskViewKind; involvement: TaskInvolvement }
  take: number
}): AggregatedTaskRows {
  const linked = (Object.keys(args.pages) as TaskProvider[])
    .map((provider) => args.pages[provider])
    .filter((page): page is TaskSourcePage => page !== undefined)

  const cursors: TaskRowCursor[] = linked.map((page) =>
    createTaskRowCursor({ provider: page.provider, rows: page.rows, nextCursor: page.nextCursor })
  )
  const visible = filterTaskRowCursors(cursors, args.selectedProviders)
  const merged = mergeTaskRowCursors(visible, args.take)

  const contributing = linked.filter(
    (page) => args.selectedProviders.length === 0 || args.selectedProviders.includes(page.provider)
  )
  return {
    rows: merged.rows,
    // Only a provider that has produced nothing yet should show the skeleton; a refresh
    // over existing rows must not blank the table.
    loading: contributing.some((page) => page.loading && page.rows.length === 0),
    providersWithMore: merged.cursors
      .filter((cursor) => cursor.buffered.length === 0 && cursor.nextCursor !== null)
      .map((cursor) => cursor.provider as TaskProvider)
  }
}

/**
 * The rows of a view the panel is not currently showing, so switching tabs does not
 * re-merge pages fetched for a different view.
 */
export function isPageForView(
  page: TaskSourcePage,
  view: { state: TaskState; kind: TaskViewKind }
): boolean {
  // Why: a provider's rows already encode their state and kind, so the page's own
  // contents decide whether it belongs to this view.
  return page.rows.every((row) => {
    const stateMatches = view.state === 'closed' ? row.state === 'closed' : row.state === 'open'
    const kindMatches = view.kind === 'change' ? row.kind === 'change' : row.kind === 'issue'
    return stateMatches && kindMatches
  })
}

export function useAggregatedTaskRows(args: {
  pages: TaskSourcePages
  selectedProviders: readonly TaskProvider[]
  view: { state: TaskState; kind: TaskViewKind; involvement: TaskInvolvement }
  take: number
}): AggregatedTaskRows {
  const { pages, selectedProviders, view, take } = args
  const selectedKey = [...selectedProviders].sort().join(',')
  return useMemo(
    () => aggregateTaskRows({ pages, selectedProviders, view, take }),
    // Why the key: a new array identity for the same selection must not re-merge.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [pages, selectedKey, view.state, view.kind, view.involvement, take]
  )
}
