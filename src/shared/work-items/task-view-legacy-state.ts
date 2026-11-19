import type { TaskProvider } from './task-providers'
import { getDefaultTaskView, normalizeTaskView, type TaskView } from './task-view-state'

/** The per-provider view variables the task panel stored before views were one type. */
export type LegacyTaskViewState = {
  githubMode?: 'items' | 'project' | null
  gitlabView?: 'issues' | 'mrs' | 'todos' | null
  cnbScope?: 'repo' | 'mine' | null
}

/**
 * Read a stored per-provider view into the panel's shared `TaskView`.
 *
 * The old variables mixed three axes: GitLab's `issues`/`mrs` was a kind while its
 * `todos` was an involvement, and GitHub's `project` was a scope the panel no longer
 * has. Splitting them here is what lets the panel stop branching.
 *
 * GitHub's kind is projected from its search preset rather than stored, so this
 * returns the default kind; the caller re-derives it from the query.
 */
export function taskViewFromLegacyState(
  provider: TaskProvider,
  legacy: LegacyTaskViewState | null | undefined
): TaskView {
  if (!legacy) {
    return getDefaultTaskView()
  }
  switch (provider) {
    case 'github':
      return normalizeTaskView(provider, { state: 'open', kind: 'issue', involvement: 'all' })
    case 'gitlab':
      return normalizeTaskView(provider, {
        state: 'open',
        kind: legacy.gitlabView === 'mrs' ? 'change' : 'issue',
        // My Todos was a personal view, so it reads as the person's own involvement.
        involvement: legacy.gitlabView === 'todos' ? 'mine' : 'all'
      })
    case 'cnb':
      return normalizeTaskView(provider, {
        state: 'open',
        kind: 'issue',
        involvement: legacy.cnbScope === 'mine' ? 'mine' : 'all'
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
      return { githubMode: 'items' }
    case 'gitlab':
      return { gitlabView: view.kind === 'change' ? 'mrs' : 'issues' }
    case 'cnb':
      return { cnbScope: view.involvement === 'mine' ? 'mine' : 'repo' }
  }
}

/** GitHub's list kind follows its search preset, so the kind is derived, never written back. */
export function taskViewKindFromGitHubQuery(isPullRequestQuery: boolean): 'issue' | 'change' {
  return isPullRequestQuery ? 'change' : 'issue'
}
