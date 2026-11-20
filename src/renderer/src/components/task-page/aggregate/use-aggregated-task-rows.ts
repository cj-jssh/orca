import { useMemo } from 'react'
import type { TaskProvider } from '../../../../../shared/work-items/task-providers'
import type { TaskRow } from '../../../../../shared/work-items/task-row'
import {
  createTaskRowCursor,
  filterTaskRowCursors,
  mergeTaskRowCursors,
  type TaskRowCursor
} from '../../../../../shared/work-items/task-row-merge'
import {
  rowsRequiredPerSourceForPage,
  sliceMergedPage,
  totalPagesForMergedList
} from '../../../../../shared/work-items/task-page-pagination'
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
  /**
   * True when the provider holds more rows than it returned. The pager uses this to
   * know a further page exists before fetching it.
   */
  hasMore?: boolean
}

export type TaskSourcePages = Partial<Record<TaskProvider, TaskSourcePage>>

export type AggregatedTaskRows = {
  /** The rows of the requested page only. */
  rows: readonly TaskRow[]
  /** True while any contributing provider is still loading its first page. */
  loading: boolean
  /** Providers with more to offer; the panel asks exactly these for another page. */
  providersWithMore: readonly TaskProvider[]
  totalPages: number
  hasNextPage: boolean
}

/**
 * Merge the linked sources' rows into the page the panel asked for.
 *
 * Why each source supplies the whole prefix up to this page, instead of its own page N:
 * the merged list is globally sorted, so the row at position `page*pageSize` can come
 * from any source's early rows. Fetching each source's prefix of
 * `(page+1)*pageSize` rows is both sufficient and necessary to sort that window
 * correctly.
 */
export function aggregateTaskRows(args: {
  pages: TaskSourcePages
  /** Providers the person filtered to; empty means all linked sources. */
  selectedProviders: readonly TaskProvider[]
  view: { state: TaskState; kind: TaskViewKind; involvement: TaskInvolvement }
  page: number
  pageSize: number
}): AggregatedTaskRows {
  const linked = (Object.keys(args.pages) as TaskProvider[])
    .map((provider) => args.pages[provider])
    .filter((page): page is TaskSourcePage => page !== undefined)

  const cursors: TaskRowCursor[] = linked.map((page) =>
    createTaskRowCursor({ provider: page.provider, rows: page.rows, nextCursor: page.nextCursor })
  )
  const visible = filterTaskRowCursors(cursors, args.selectedProviders)
  const prefixes = linked.filter(
    (page) => args.selectedProviders.length === 0 || args.selectedProviders.includes(page.provider)
  )

  const required = rowsRequiredPerSourceForPage(args.page, args.pageSize)
  const merged = mergeTaskRowCursors(visible, required)
  const window = sliceMergedPage({
    rows: merged.rows,
    page: args.page,
    pageSize: args.pageSize,
    anySourceHasMore: prefixes.some((page) => page.hasMore === true)
  })

  return {
    rows: merged.rows.slice(window.start, window.end),
    // Only a provider that has produced nothing yet should show the skeleton; a refresh
    // over existing rows must not blank the table.
    loading: prefixes.some((page) => page.loading && page.rows.length === 0),
    providersWithMore: merged.cursors
      .filter((cursor) => cursor.buffered.length === 0 && cursor.nextCursor !== null)
      .map((cursor) => cursor.provider as TaskProvider),
    totalPages: totalPagesForMergedList({
      rows: Math.max(merged.rows.length, window.end),
      pageSize: args.pageSize,
      anySourceHasMore: window.hasNextPage && merged.rows.length <= window.end
    }),
    hasNextPage: window.hasNextPage
  }
}

export function useAggregatedTaskRows(args: {
  pages: TaskSourcePages
  selectedProviders: readonly TaskProvider[]
  view: { state: TaskState; kind: TaskViewKind; involvement: TaskInvolvement }
  page: number
  pageSize: number
}): AggregatedTaskRows {
  const { pages, selectedProviders, view, page, pageSize } = args
  const selectedKey = [...selectedProviders].sort().join(',')
  return useMemo(
    () => aggregateTaskRows({ pages, selectedProviders, view, page, pageSize }),
    // Why the key: a new array identity for the same selection must not re-merge.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [pages, selectedKey, view.state, view.kind, view.involvement, page, pageSize]
  )
}
