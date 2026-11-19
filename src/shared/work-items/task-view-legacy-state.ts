import type { TaskProvider } from './task-providers'
import {
  getDefaultTaskView,
  normalizeTaskView,
  type TaskView,
  type TaskViewKind
} from './task-view-state'

/** The per-provider view variables the task panel stored before views were one type. */
export type LegacyTaskViewState = {
  githubMode?: 'items' | 'project' | null
  gitlabView?: 'issues' | 'mrs' | 'todos' | null
  cnbScope?: 'repo' | 'mine' | null
}

/**
 * Read a stored per-provider view into the shared `TaskView`.
 *
 * The old variables mixed two axes: GitLab's `issues`/`mrs` was a kind while its
 * `todos` was a scope, and GitHub's `project` was a scope while its list kind lived
 * in the search query. Splitting them here is what lets the panel stop branching.
 *
 * GitHub's kind is projected from its search preset rather than stored, so this
 * returns the repo view's kind from the provider default; the caller re-derives it
 * with `taskViewKindFromGitHubQuery`.
 */
export function taskViewFromLegacyState(
  provider: TaskProvider,
  legacy: LegacyTaskViewState | null | undefined
): TaskView {
  if (!legacy) {
    return getDefaultTaskView(provider)
  }
  switch (provider) {
    case 'github':
      return normalizeTaskView(provider, {
        scope: legacy.githubMode === 'project' ? 'account' : 'repo',
        kind: 'issue'
      })
    case 'gitlab':
      return normalizeTaskView(
        provider,
        legacy.gitlabView === 'todos'
          ? { scope: 'account' }
          : { scope: 'repo', kind: legacy.gitlabView === 'mrs' ? 'change' : 'issue' }
      )
    case 'cnb':
      return normalizeTaskView(provider, {
        scope: legacy.cnbScope === 'mine' ? 'account' : 'repo',
        kind: 'issue'
      })
  }
}

/**
 * Write a shared view back into the legacy variables, so an older build reading the
 * same profile still opens where this one left off.
 */
export function legacyStateFromTaskView(
  provider: TaskProvider,
  view: TaskView
): LegacyTaskViewState {
  switch (provider) {
    case 'github':
      return { githubMode: view.scope === 'account' ? 'project' : 'items' }
    case 'gitlab':
      if (view.scope === 'account') {
        return { gitlabView: 'todos' }
      }
      return { gitlabView: view.kind === 'change' ? 'mrs' : 'issues' }
    case 'cnb':
      return { cnbScope: view.scope === 'account' ? 'mine' : 'repo' }
  }
}

/** GitHub's list kind follows its search preset, so the kind is derived, never written back. */
export function taskViewKindFromGitHubQuery(isPullRequestQuery: boolean): TaskViewKind {
  return isPullRequestQuery ? 'change' : 'issue'
}
