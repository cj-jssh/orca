/** Row counts the panel offers per page. Kept coarse: a page size is a reading rhythm, not a tuning knob. */
export const TASK_PAGE_SIZE_OPTIONS = [20, 50, 100] as const
export type TaskPageSize = (typeof TASK_PAGE_SIZE_OPTIONS)[number]
export const DEFAULT_TASK_PAGE_SIZE: TaskPageSize = 20

export function normalizeTaskPageSize(value: unknown): TaskPageSize {
  return TASK_PAGE_SIZE_OPTIONS.includes(value as TaskPageSize)
    ? (value as TaskPageSize)
    : DEFAULT_TASK_PAGE_SIZE
}

/**
 * How many rows each source must supply so page N can be shown correctly.
 *
 * Why the whole prefix and not "page N of each source": the merged list is globally
 * sorted, so the row at position `N*pageSize` can come from any source's early rows.
 * Every row in positions `0..(N+1)*pageSize` is guaranteed to be within that same
 * prefix of its own source, so asking each source for the prefix is both sufficient
 * and necessary.
 */
export function rowsRequiredPerSourceForPage(page: number, pageSize: number): number {
  const safePage = Number.isFinite(page) && page > 0 ? Math.trunc(page) : 0
  const safeSize = Number.isFinite(pageSize) && pageSize > 0 ? Math.trunc(pageSize) : 1
  return (safePage + 1) * safeSize
}

/** The window of a merged list that page N shows, plus whether a further page exists. */
export function sliceMergedPage(args: {
  rows: readonly unknown[]
  page: number
  pageSize: number
  /** True when any source had more rows than the prefix this page needed. */
  anySourceHasMore: boolean
}): { start: number; end: number; hasNextPage: boolean } {
  const start = args.page * args.pageSize
  const end = start + args.pageSize
  return {
    start,
    end,
    // Why: a source with rows past this page's prefix means a next page can still be filled.
    hasNextPage: args.anySourceHasMore || args.rows.length > end
  }
}

/** Total pages to show in the pager; grows as sources report more. */
export function totalPagesForMergedList(args: {
  rows: number
  pageSize: number
  anySourceHasMore: boolean
}): number {
  const filled = Math.ceil(args.rows / args.pageSize)
  // Why: a source that has more rows than were fetched implies at least one more page.
  return Math.max(1, args.anySourceHasMore ? filled + 1 : filled)
}
