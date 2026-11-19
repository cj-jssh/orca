import type { TaskProvider } from './task-providers'

/** What kind of work a repo-scoped row is. Every repo-backed host has both, under its own names. */
export type TaskViewKind = 'issue' | 'change'

/**
 * A provider's view is either repo-scoped and split by kind, or the connected
 * account's own single view.
 *
 * Why not `scope × kind` as a product: an account view has no kind. GitLab's My
 * Todos, GitHub's Projects and CNB's assigned-to-me are one view each, so modelling
 * them as "account scope, some kind" would claim sub-views that do not exist.
 */
export type TaskView =
  | { scope: 'repo'; kind: TaskViewKind }
  | { scope: 'account'; kind: null }

export type TaskViewScope = TaskView['scope']

/**
 * `kind` is a projection for GitHub, whose list kind follows the search query
 * (`is:pr` switches it), and state for the others. A provider states which, so the
 * panel knows whether to write the kind back or re-derive it.
 */
export type TaskViewKindSource = 'state' | 'projected'

export type TaskProviderViews = {
  /** Every view this provider offers, in the order the chrome should show them. */
  views: readonly TaskView[]
  kindSource: TaskViewKindSource
}

const repoIssue: TaskView = { scope: 'repo', kind: 'issue' }
const repoChange: TaskView = { scope: 'repo', kind: 'change' }
const accountView: TaskView = { scope: 'account', kind: null }

/**
 * Which views each provider offers. The panel reads this instead of branching on
 * the provider name.
 */
export const TASK_PROVIDER_VIEWS: Record<TaskProvider, TaskProviderViews> = {
  github: { views: [repoIssue, repoChange, accountView], kindSource: 'projected' },
  gitlab: { views: [repoIssue, repoChange, accountView], kindSource: 'state' },
  // CNB lists issues only, so it has no change kind.
  cnb: { views: [repoIssue, accountView], kindSource: 'state' }
}

/** The view a provider opens to when nothing was saved, or when the saved one is not offered. */
export function getDefaultTaskView(provider: TaskProvider): TaskView {
  return TASK_PROVIDER_VIEWS[provider].views[0] ?? repoIssue
}

export function areTaskViewsEqual(a: TaskView, b: TaskView): boolean {
  return a.scope === b.scope && a.kind === b.kind
}

export function isTaskViewOffered(provider: TaskProvider, view: TaskView): boolean {
  return TASK_PROVIDER_VIEWS[provider].views.some((offered) => areTaskViewsEqual(offered, view))
}

export function getTaskViewKinds(provider: TaskProvider): readonly TaskViewKind[] {
  return TASK_PROVIDER_VIEWS[provider].views.flatMap((view) =>
    view.scope === 'repo' ? [view.kind] : []
  )
}

/** A view before it is validated: either axis may be absent or stale. */
export type TaskViewInput = {
  scope?: TaskViewScope | null
  kind?: TaskViewKind | null
}

/**
 * Keep a saved view only if the provider still offers it; otherwise fall back to the
 * provider's default. Repairs a profile saved before a view was removed.
 */
export function normalizeTaskView(
  provider: TaskProvider,
  view: TaskViewInput | null | undefined
): TaskView {
  if (!view) {
    return getDefaultTaskView(provider)
  }
  if (view.scope === 'account') {
    const account = { scope: 'account', kind: null } as const
    return isTaskViewOffered(provider, account) ? account : getDefaultTaskView(provider)
  }
  if (view.scope === 'repo') {
    const repo = { scope: 'repo', kind: view.kind ?? 'issue' } as TaskView
    return isTaskViewOffered(provider, repo) ? repo : getDefaultTaskView(provider)
  }
  return getDefaultTaskView(provider)
}
