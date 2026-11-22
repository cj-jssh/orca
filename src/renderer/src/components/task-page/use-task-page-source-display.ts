import type { TaskPageGitHubCacheReconciliationModel } from './github/cache/use-task-page-github-cache-reconciliation'
import { useMemo } from 'react'
import type { GitHubTaskKind } from '../../../../shared/work-items/task-github-search'
import { getTaskSourceContextSummary } from './source-selection/task-source-context-summary'

type TaskPageSourceDisplayInput = TaskPageGitHubCacheReconciliationModel & {
  activeGithubTaskKind: GitHubTaskKind
}

/** The Tasks source claims (summary, repo link) come from the list's resolved sources once mode and kind are known. */
export function useTaskPageSourceDisplay<Model extends TaskPageSourceDisplayInput>(model: Model) {
  const {
    taskSource,
    sourceOptions,
    selectedRepos,
    githubSourceDisplayState,
    taskSourceRepoContexts,
    taskSourceHostAvailability,
    hostLabelById,
    activeGithubTaskKind
  } = model
  // Why strict kind: Issues and PRs resolve independently; the other kind's repo is not this list's source.
  const githubActiveSources = useMemo(
    () =>
      githubSourceDisplayState.map(
        ({ sources }) => (activeGithubTaskKind === 'prs' ? sources?.prs : sources?.issues) ?? null
      ),
    [activeGithubTaskKind, githubSourceDisplayState]
  )
  // Why the catalog dep: it changes with the language, and the summary's own copy is translated too.
  const taskSourceContextSummary = useMemo(() => {
    const providerLabel =
      sourceOptions.find((source) => source.id === taskSource)?.label ?? taskSource
    return getTaskSourceContextSummary({
      provider: taskSource,
      providerLabel,
      repoContexts: taskSourceRepoContexts,
      // Why: GitLab resolves no list source here, so it makes no repository claim.
      repoIdentities:
        taskSource === 'github'
          ? githubActiveSources.map((source) =>
              source ? { provider: 'github' as const, ...source } : null
            )
          : taskSourceRepoContexts.map(() => null),
      hostAvailability: taskSourceHostAvailability,
      hostLabelById,
      selectedRepoCount: selectedRepos.length
    })
  }, [
    githubActiveSources,
    hostLabelById,
    selectedRepos.length,
    sourceOptions,
    taskSource,
    taskSourceHostAvailability,
    taskSourceRepoContexts
  ])
  return Object.assign(model, {
    taskSourceContextSummary
  })
}
