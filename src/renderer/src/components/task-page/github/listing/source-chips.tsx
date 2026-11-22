import type { TaskPageComposerActionsModel } from '../../use-task-page-composer-actions'
import { hasUpstreamCandidateDivergence, hasDivergentSources } from '../../task-page-draft-storage'
import IssueSourceIndicator from '@/components/github/IssueSourceIndicator'
import IssueSourceSelector from '@/components/github/IssueSourceSelector'
import { repoMatchesHostIdentity } from '@/store/repos/repo-host-identity'
import React from 'react'

/**
 * GitHub's origin/upstream divergence chips.
 *
 * When a repository's origin and upstream both serve work items, these name which one a
 * row came from and let the person switch — they disambiguate rows rather than filter
 * them, so they are the only per-repo control left in the panel row.
 */
export function TaskPageGitHubSourceChips({
  model
}: {
  model: TaskPageComposerActionsModel
}): React.JSX.Element | null {
  const { selectedRepos, githubSourceDisplayState, setIssueSourcePreference } = model
  // Why: show the source-slug chip only when the selector can't render (no upstream to toggle); otherwise it duplicates the selector.
  const rows = githubSourceDisplayState.filter(
    (s) => hasUpstreamCandidateDivergence(s) || hasDivergentSources(s)
  )
  if (rows.length === 0) {
    return null
  }
  return (
    <>
      {rows.map((s) => {
        // Why the host: a twin's rows share the id (and maybe the path); each row has its own preference.
        const repo = selectedRepos.find((r) => repoMatchesHostIdentity(r, s.repoId, s.hostId))
        const showRepoBadgeLabel = selectedRepos.length > 1 && repo
        const selectorRenderable = hasUpstreamCandidateDivergence(s)
        // Why: render the indicator standalone — it has its own chip styles, so nesting it in our chip would double-border it.
        if (!selectorRenderable && hasDivergentSources(s)) {
          return (
            <IssueSourceIndicator
              key={s.sourceKey}
              issues={s.sources.issues}
              prs={s.sources.prs}
              localRepo={
                showRepoBadgeLabel && repo
                  ? {
                      displayName: repo.displayName,
                      color: repo.badgeColor
                    }
                  : undefined
              }
            />
          )
        }
        if (!selectorRenderable || !repo) {
          return null
        }
        return (
          <IssueSourceSelector
            key={s.sourceKey}
            preference={repo.issueSourcePreference}
            origin={s.sources.originCandidate}
            upstream={s.sources.upstreamCandidate}
            issueSource={s.sources.issues}
            onChange={(next) => {
              void setIssueSourcePreference(repo.id, repo.path, next, s.hostId)
            }}
          />
        )
      })}
    </>
  )
}
