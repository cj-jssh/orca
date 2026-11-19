import type { TaskRow } from './task-row'

/**
 * One provider's contribution to the merged list: a page of rows already sorted newest
 * first, plus where that page came from. A provider sorts its own rows because only it
 * knows what its timestamps mean.
 */
export type TaskRowPage = {
  provider: string
  rows: readonly TaskRow[]
  /** Cursor for the provider's next page; null when this page was the last. */
  nextCursor: string | null
}

/**
 * A provider's live position in the merge. The panel keeps one per linked source and
 * advances it when the merged list needs more rows.
 */
export type TaskRowCursor = {
  provider: string
  /** Rows fetched but not yet handed to the merged list. */
  buffered: readonly TaskRow[]
  /** Cursor for the next fetch; null once the provider is exhausted. */
  nextCursor: string | null
}

/**
 * Cursors are merged by comparing their heads, so each one must be internally sorted.
 * A provider that returns an unsorted page would otherwise corrupt the merge silently,
 * so the sort is enforced here rather than trusted. Ties keep the provider's own order.
 */
function sortNewestFirst(rows: readonly TaskRow[]): TaskRow[] {
  return [...rows].sort((a, b) => timeOf(b) - timeOf(a))
}

export function createTaskRowCursor(page: TaskRowPage): TaskRowCursor {
  return {
    provider: page.provider,
    buffered: sortNewestFirst(page.rows),
    nextCursor: page.nextCursor
  }
}

/** Timestamps arrive as ISO strings; an unparseable one sorts last instead of poisoning the merge. */
function timeOf(row: TaskRow): number {
  const parsed = Date.parse(row.updatedAt)
  return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed
}

/**
 * Merge already-sorted cursors into one list, newest first.
 *
 * Why not "fetch everything and sort": each source's size is unbounded, so a full fetch
 * grows with the number of sources. The merge only needs the head of each cursor, and
 * the caller asks a provider for its next page when its buffer empties.
 *
 * `take` bounds the output. Rows beyond it stay buffered on their cursor, so the next
 * call continues where this one stopped instead of re-fetching.
 */
export function mergeTaskRowCursors(
  cursors: readonly TaskRowCursor[],
  take: number
): { rows: TaskRow[]; cursors: TaskRowCursor[]; exhaustedProviders: string[] } {
  const working = cursors.map((cursor) => ({
    ...cursor,
    // Re-sort defensively: the merge compares heads, so an unsorted buffer breaks it.
    buffered: sortNewestFirst(cursor.buffered)
  }))
  const rows: TaskRow[] = []
  // Why: two sources can report the same work (a repo path and an account view); the row id is its identity.
  const seen = new Set<string>()

  while (rows.length < take) {
    let bestIndex = -1
    let bestTime = Number.NEGATIVE_INFINITY
    for (let index = 0; index < working.length; index += 1) {
      const head = working[index].buffered[0]
      if (!head) {
        continue
      }
      const time = timeOf(head)
      // Ties break on provider order so the merged list is stable across renders.
      if (bestIndex === -1 || time > bestTime) {
        bestIndex = index
        bestTime = time
      }
    }
    if (bestIndex === -1) {
      break
    }
    const [head, ...rest] = working[bestIndex].buffered
    working[bestIndex] = { ...working[bestIndex], buffered: rest }
    if (!seen.has(head.id)) {
      seen.add(head.id)
      rows.push(head)
    }
  }

  return {
    rows,
    cursors: working,
    exhaustedProviders: working
      .filter((cursor) => cursor.buffered.length === 0 && cursor.nextCursor === null)
      .map((cursor) => cursor.provider)
  }
}

/**
 * Which providers still owe rows. The panel fetches from exactly these, so an exhausted
 * source stops being asked instead of returning empty pages forever.
 */
export function getProvidersNeedingMoreRows(cursors: readonly TaskRowCursor[]): string[] {
  return cursors
    .filter((cursor) => cursor.buffered.length === 0 && cursor.nextCursor !== null)
    .map((cursor) => cursor.provider)
}

/**
 * Filter cursors to the sources the person selected. An empty selection means "all
 * linked sources", matching how the source filter reads in the chrome.
 */
export function filterTaskRowCursors(
  cursors: readonly TaskRowCursor[],
  selectedProviders: readonly string[]
): TaskRowCursor[] {
  if (selectedProviders.length === 0) {
    return [...cursors]
  }
  const allowed = new Set(selectedProviders)
  return cursors.filter((cursor) => allowed.has(cursor.provider))
}
