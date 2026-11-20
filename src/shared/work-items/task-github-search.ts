import { getTaskPresetQuery } from './task-preset-query'
import { hasExplicitTaskScope, parseTaskQuery, serializeTaskQuery } from './task-query'
import { getDefaultTaskView, type TaskView } from './task-view-state'
import type { TaskViewPresetId } from '../ui-chrome/ui-chrome-types'
export type GitHubTaskKind = 'issues' | 'prs'

export function isPRFocusedTaskView(preset: TaskViewPresetId | null, query: string): boolean {
  const parsed = parseTaskQuery(query)
  if (parsed.scope === 'issue') {
    return false
  }
  if (preset === 'prs' || preset === 'my-prs' || preset === 'review') {
    return true
  }
  return (
    parsed.scope === 'pr' ||
    parsed.state === 'merged' ||
    parsed.draft ||
    parsed.reviewRequested !== null ||
    parsed.reviewedBy !== null
  )
}

export function normalizeGitHubTaskPreset(
  preset: TaskViewPresetId | null | undefined
): TaskViewPresetId {
  // Legacy mixed All defaults now open Issues; split tabs must not mix row kinds.
  return !preset || preset === 'all' ? 'issues' : preset
}

export function getGitHubTaskKind(preset: TaskViewPresetId | null, query: string): GitHubTaskKind {
  return isPRFocusedTaskView(preset, query) ? 'prs' : 'issues'
}

export function getDefaultPresetForGitHubTaskKind(kind: GitHubTaskKind): TaskViewPresetId {
  return kind === 'prs' ? 'prs' : 'issues'
}

/**
 * Read a GitHub search query back into the panel's view.
 *
 * Used when a GitHub-only filter (its PR dropdowns, the search box) changes the query: the panel
 * must follow, or the next view change would overwrite the filter the person just chose. A query
 * axis that is absent keeps the fallback's value, because a bare free-text search says nothing
 * about state or involvement and must not silently reset them. `merged` is a closed change, which
 * is the only state the panel has.
 */
export function taskViewFromGitHubQuery(
  preset: TaskViewPresetId | null,
  query: string,
  fallback: TaskView = getDefaultTaskView()
): TaskView {
  const parsed = parseTaskQuery(query)
  const kind =
    parsed.scope === 'pr'
      ? 'change'
      : parsed.scope === 'issue'
        ? 'issue'
        : getGitHubTaskKind(preset, query) === 'prs'
          ? 'change'
          : fallback.kind
  const state =
    parsed.state === 'closed' || parsed.state === 'merged'
      ? 'closed'
      : parsed.state === 'open'
        ? 'open'
        : fallback.state
  const hasWhoQualifier =
    parsed.assignee !== null ||
    parsed.authors.length > 0 ||
    parsed.reviewRequested !== null ||
    parsed.reviewedBy !== null
  if (!hasWhoQualifier) {
    return { state, kind, involvement: fallback.involvement }
  }
  const mine =
    parsed.assignee?.toLowerCase() === '@me' ||
    parsed.reviewRequested?.toLowerCase() === '@me' ||
    parsed.authors.some((author) => author.toLowerCase() === '@me')
  return { state, kind, involvement: mine ? 'mine' : 'all' }
}

/**
 * Write the panel's view into a GitHub search query.
 *
 * The panel owns state/kind/involvement; GitHub only owns the syntax for them. Free text,
 * labels and reviewer qualifiers stay as the person typed them, and the `@me` qualifier this
 * function owns is the only one it clears, so a typed `author:someone` survives a view change.
 */
export function applyTaskViewToGitHubQuery(query: string, view: TaskView): string {
  const parsed = parseTaskQuery(query)
  parsed.scope = view.kind === 'change' ? 'pr' : 'issue'
  parsed.state = view.state
  parsed.authors = parsed.authors.filter((author) => author.toLowerCase() !== '@me')
  if (parsed.assignee?.toLowerCase() === '@me') {
    parsed.assignee = null
  }
  if (view.involvement === 'mine') {
    // Why: a change's "mine" is authorship, an issue's is assignment — the same split the presets use.
    if (view.kind === 'change') {
      parsed.authors = ['@me', ...parsed.authors]
    } else {
      parsed.assignee = '@me'
    }
  }
  return serializeTaskQuery(parsed)
}

export function scopeGitHubTaskSearch(query: string, kind: GitHubTaskKind): string {
  const trimmed = query.trim()
  if (!trimmed) {
    return getTaskPresetQuery(getDefaultPresetForGitHubTaskKind(kind))
  }
  if (hasExplicitTaskScope(trimmed)) {
    return trimmed
  }
  const parsed = parseTaskQuery(trimmed)
  const inferredKind = parsed.scope === 'pr' ? 'prs' : parsed.scope === 'issue' ? 'issues' : kind
  return `${inferredKind === 'prs' ? 'is:pr' : 'is:issue'} ${trimmed}`
}
