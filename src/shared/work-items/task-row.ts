/**
 * The shared row model. Every source is a repository host, so every row has the same
 * concepts: an identifier, a title, a state, who owns it, when it changed, and the
 * actions the row offers.
 *
 * There is deliberately no per-provider escape hatch: a fact reaches a cell only by
 * being normalized into one of these fields. If a fact cannot be expressed here it
 * does not belong in the shared table — the provider either normalizes it, or the
 * model grows a field for the whole class of hosts.
 */

/** Whether the row is an issue or a change (PR/MR). */
export type TaskRowKind = 'issue' | 'change'

/** Whether the row is still open. Closed is the only terminal state the panel filters on. */
export type TaskRowState = 'open' | 'closed'

/** Who owns the row. `null` when the host reported no one. */
export type TaskRowPerson = {
  label: string
  avatarUrl: string | null
}

/** A badge the title cell may show beside the title. */
export type TaskRowBadge =
  | { kind: 'label'; text: string }
  | { kind: 'draft' }
  | { kind: 'attached-workspace'; text: string }
  /** Change only: added/removed line counts, already formatted. */
  | { kind: 'delta'; text: string }

/** Review state of a change, as the review column shows it. */
export type TaskRowReview = {
  /** `approved`, `changes-requested`, `review-required` or null when the host has no opinion. */
  decision: 'approved' | 'changes-requested' | 'review-required' | null
  /** Everyone the change waits on, already resolved to display names. */
  requestedFrom: readonly TaskRowPerson[]
  /** Reviewers who already answered, most recent first. */
  answeredBy: readonly TaskRowPerson[]
}

/** Combined check status of a change. */
export type TaskRowChecks = {
  total: number
  passing: number
  failing: number
  pending: number
  /** `success`, `failure`, `pending`, `neutral`, or null when the host reports no checks. */
  status: 'success' | 'failure' | 'pending' | 'neutral' | null
}

/** Merge readiness of a change. */
export type TaskRowMerge = {
  /** Whether the host considers it mergeable; null when it has not computed an answer. */
  mergeable: boolean | null
  /** Whether the viewer may merge it right now. */
  canMerge: boolean
}

/**
 * One row of the task table, from any source. The columns read only these fields.
 */
export type TaskRow = {
  /** Stable identity within a provider, used as the React key. */
  id: string
  /** Which source produced this row. */
  provider: string
  kind: TaskRowKind
  number: number
  title: string
  state: TaskRowState
  /** Who the row is assigned to; `null` when nobody. */
  assignee: TaskRowPerson | null
  /** ISO timestamp the host last changed the row. */
  updatedAt: string
  url: string
  /** Repositories this row belongs to, when the host reports it. */
  repoId: string | null
  badges: readonly TaskRowBadge[]
  /** Change-only facts; null for issues. */
  change: {
    review: TaskRowReview
    checks: TaskRowChecks
    merge: TaskRowMerge
  } | null
}

/** What a cell needs beyond the row itself: host state and the row's actions. */
export type TaskRowContext = {
  /** The repository row this task came from, already resolved by the provider. */
  repoLabel: string | null
  /** True while the list is refreshing, so cells can dim without unmounting. */
  stale: boolean
}

/**
 * The columns the shared table renders, keyed by kind. Providers cannot add, remove
 * or reorder these — they only fill the cells for the kind they are showing.
 */
export type TaskColumnId =
  | 'id'
  | 'title'
  | 'state'
  | 'assignee'
  | 'review'
  | 'checks'
  | 'merge'
  | 'updated'
  | 'actions'

export const TASK_COLUMNS: Record<TaskRowKind, readonly TaskColumnId[]> = {
  issue: ['id', 'title', 'state', 'assignee', 'updated', 'actions'],
  change: ['id', 'title', 'review', 'checks', 'merge', 'updated', 'actions']
}

/** Grid template per kind, so the header and body cannot drift apart. */
export const TASK_COLUMN_GRID: Record<TaskRowKind, string> = {
  issue: 'grid-cols-[72px_minmax(320px,1fr)_84px_100px_92px_122px]',
  change: 'grid-cols-[72px_minmax(360px,2fr)_132px_128px_132px_92px_158px]'
}

export function getTaskColumns(kind: TaskRowKind): readonly TaskColumnId[] {
  return TASK_COLUMNS[kind]
}

export function getTaskColumnGrid(kind: TaskRowKind): string {
  return TASK_COLUMN_GRID[kind]
}
