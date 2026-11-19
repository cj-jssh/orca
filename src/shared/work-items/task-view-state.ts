import type { TaskProvider } from './task-providers'

/** The panel's tabs. There is no "all states" tab: closed and open are the two views. */
export type TaskState = 'open' | 'closed'

/** What kind of work a row is. Every repo-backed host has both, under its own names. */
export type TaskViewKind = 'issue' | 'change'

/** Whose work the panel shows: everything in the selected repositories, or the person's own. */
export type TaskInvolvement = 'all' | 'mine'

/**
 * The task panel is one panel. Linked sources are summarized together, so the view
 * belongs to the panel, not to a provider — it is not indexed by provider.
 *
 * Every axis is scoped to the repositories selected in the panel. There is no
 * account-wide scope: "assigned to me" means "in the selected repositories, the rows
 * that involve me", which is a filter, not a second data source.
 */
export type TaskView = {
  state: TaskState
  kind: TaskViewKind
  involvement: TaskInvolvement
}

/**
 * `kind` is a projection for GitHub, whose list kind follows the search query
 * (`is:pr` switches it), and state for the others. A provider states which, so the
 * panel knows whether to write the kind back or re-derive it.
 */
export type TaskViewKindSource = 'state' | 'projected'

export type TaskProviderViews = {
  /** The kinds this provider can supply rows for. Capability, not a panel. */
  kinds: readonly TaskViewKind[]
  kindSource: TaskViewKindSource
}

const ISSUE_AND_CHANGE: readonly TaskViewKind[] = ['issue', 'change']

/** Which kinds each provider can answer. The panel reads this instead of branching on the name. */
export const TASK_PROVIDER_VIEWS: Record<TaskProvider, TaskProviderViews> = {
  github: { kinds: ISSUE_AND_CHANGE, kindSource: 'projected' },
  gitlab: { kinds: ISSUE_AND_CHANGE, kindSource: 'state' },
  // CNB lists issues only, so it has no change kind.
  cnb: { kinds: ['issue'], kindSource: 'state' }
}

/**
 * Which clauses make up "involves me". A person's own work is what they created, what
 * is assigned to them, or — once closed — what they closed. Open rows have no closer,
 * so the third clause is listed only for closed to keep the intent explicit.
 *
 * This is the shared meaning; each provider translates a clause into its own syntax
 * (GitHub `author:@me`, GitLab `author_username`, CNB `authors`).
 */
export type TaskMineClause = 'author' | 'assignee' | 'closer'

export function getTaskMineClauses(state: TaskState): readonly TaskMineClause[] {
  return state === 'closed' ? ['author', 'assignee', 'closer'] : ['author', 'assignee']
}

/** The view the panel opens to when nothing was saved, or when the saved one is not offered. */
export function getDefaultTaskView(): TaskView {
  return { state: 'open', kind: 'issue', involvement: 'all' }
}

export function areTaskViewsEqual(a: TaskView, b: TaskView): boolean {
  return a.state === b.state && a.kind === b.kind && a.involvement === b.involvement
}

export function isTaskViewKindOffered(provider: TaskProvider, kind: unknown): boolean {
  return TASK_PROVIDER_VIEWS[provider].kinds.includes(kind as TaskViewKind)
}

/** A view before it is validated: any axis may be absent or stale. */
export type TaskViewInput = {
  state?: TaskState | null
  kind?: TaskViewKind | null
  involvement?: TaskInvolvement | null
}

/**
 * Keep a saved view only if the provider can still answer its kind; otherwise fall
 * back per axis. Repairs a profile saved before a kind was removed.
 */
export function normalizeTaskView(
  provider: TaskProvider,
  view: TaskViewInput | null | undefined
): TaskView {
  const fallback = getDefaultTaskView()
  if (!view) {
    return fallback
  }
  return {
    state: view.state === 'closed' ? 'closed' : 'open',
    kind: isTaskViewKindOffered(provider, view.kind) ? (view.kind as TaskViewKind) : fallback.kind,
    involvement: view.involvement === 'mine' ? 'mine' : 'all'
  }
}
