import type { TaskPageResumeRestorationModel } from '../use-task-page-resume-restoration'
import { useEffect } from 'react'
import { translate } from '@/i18n/i18n'
import { readIpcErrorDetail } from '@/runtime/errors/ipc-error'
import { knownUnreachableRuntimeHostError } from '@/runtime/hosts/connections/runtime-host-connection-state'
import { GITLAB_WEB_RPC_METHODS } from '@/web/preload-api/gitlab/web-gitlab-routes'
import {
  gitLabApiFor,
  type GitLabCapabilityChecks
} from '@/runtime/repository-gitlab/gitlab-owner-api'
import { mapSettledWithConcurrency } from '../../../../../shared/concurrency/map-with-concurrency'
import type { Repo } from '../../../../../shared/repository/repo-types'
import type { TaskSourceContext } from '../../../../../shared/work-items/task-source-context'
import { getRepoExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import type { GitLabWorkItem } from '../../../../../shared/gitlab/gitlab-types'
import { getTaskPageRepoSourceContext } from '../../../lib/work-items/task-repo-source-context'
import { rowsRequiredPerSourceForPage } from '../../../../../shared/work-items/task-page-pagination'

// Leave headroom below the runtime RPC foreground concurrency of eight for sidebar and other callers.
export const GITLAB_TASK_FETCH_CONCURRENCY = 6

/** What a GitLab call needs to route to the repo row that answered. */
export type GitLabTaskRepoSelector = {
  repoPath: string
  repoId?: string | null
  sourceContext?: TaskSourceContext | null
  repoOwnerExecutionHostId?: string
}

// Rows and errors belong to the query that loaded them, so a changed filter never shows the previous filter's rows.
export function gitLabListQueryKey(
  view: string,
  filter: string,
  involvement: string | null,
  reposKey: string
): string {
  return JSON.stringify([view, filter, view === 'mrs' ? involvement : null, reposKey])
}

function gitLabTaskRepoSelector(repo: Repo): GitLabTaskRepoSelector {
  return {
    repoPath: repo.path,
    repoId: repo.id,
    sourceContext: getTaskPageRepoSourceContext(repo, 'gitlab'),
    repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
  }
}

type GitLabLoadingInput = Pick<
  TaskPageResumeRestorationModel,
  | 'selectedRepos'
  | 'selectedReposKey'
  | 'taskSource'
  | 'setGitlabItems'
  | 'setGitlabLoading'
  | 'setGitlabError'
  | 'gitlabRefreshNonce'
  | 'gitlabView'
  | 'activeGitlabFilter'
  | 'gitlabMRInvolvement'
  | 'involvementMine'
  | 'gitlabItems'
  | 'gitlabError'
  | 'gitlabLoading'
  | 'displayedGitLabItems'
  | 'gitlabListQueryKey'
  | 'setGitlabListQueryKey'
  | 'unreachableTaskSourceHostIds'
  | 'unreachableTaskSourceHostKey'
  | 'recheckUnreachableTaskSourceHosts'
  | 'taskPage'
  | 'taskPageSize'
  | 'visibleTaskProviders'
>

export function useTaskPageGitLabLoading<Model extends GitLabLoadingInput>(model: Model): Model {
  const {
    selectedRepos,
    selectedReposKey,
    taskSource,
    setGitlabItems,
    setGitlabLoading,
    setGitlabError,
    gitlabRefreshNonce,
    gitlabView,
    activeGitlabFilter,
    gitlabMRInvolvement,
    involvementMine,
    gitlabListQueryKey,
    setGitlabListQueryKey,
    unreachableTaskSourceHostIds,
    unreachableTaskSourceHostKey,
    recheckUnreachableTaskSourceHosts,
    taskPage,
    taskPageSize,
    visibleTaskProviders
  } = model
  // Why the prefix: the merged list sorts across sources, so showing page N needs this
  // source's rows up to (N+1)*pageSize rather than a single fixed page.
  const gitLabFetchLimit = rowsRequiredPerSourceForPage(taskPage, taskPageSize)
  const currentListQueryKey = gitLabListQueryKey(
    gitlabView,
    activeGitlabFilter,
    involvementMine ? 'mine' : null,
    selectedReposKey
  )
  // Fetch issues and MRs separately so a failure stays scoped to its tab.
  useEffect(() => {
    // Why: a source hidden under Integrations is not loaded at all, so it costs nothing.
    if (!visibleTaskProviders.includes('gitlab')) {
      // Why converge: the render-time pending marker below compares query keys; a hidden
      // source never fetches, so without this it would report loading forever.
      setGitlabLoading(false)
      return
    }
    // Exclude folder workspaces without project remotes; read each repo on the host holding its GitLab sign-in.
    const eligibleRepos = selectedRepos
    if (eligibleRepos.length === 0) {
      setGitlabItems([])
      setGitlabListQueryKey(currentListQueryKey)
      setGitlabLoading(false)
      setGitlabError(null)
      return
    }
    let stale = false
    // One answer per runtime and capability for this refresh, so N projects on one server probe it once.
    const capabilityChecks: GitLabCapabilityChecks = new Map()
    setGitlabLoading(true)
    setGitlabError(null)
    const fetchItems =
      gitlabView === 'issues'
        ? (repo: (typeof eligibleRepos)[0]) => {
            const selector = gitLabTaskRepoSelector(repo)
            return gitLabApiFor(selector)
              .listIssues({
                ...selector,
                state: activeGitlabFilter,
                // Why: the panel's "mine" is the same filter for every source; GitLab spells it as an assignee.
                assignee: involvementMine ? '@me' : undefined,
                // Why the prefix: the merged list sorts across sources, so showing page N
                // needs this source's rows up to (N+1)*pageSize, not just one page.
                limit: gitLabFetchLimit
              })
              .then((result) => {
                const typed = result as {
                  items: GitLabWorkItem[]
                  error?: {
                    type?: string
                    message: string
                  }
                }
                // Non-GitLab repos in mixed selections return not_found; omit them without a false failure banner.
                const error = typed.error?.type === 'not_found' ? undefined : typed.error
                return {
                  repo,
                  items: typed.items,
                  error
                }
              })
          }
        : (repo: (typeof eligibleRepos)[0]) => {
            const selector = gitLabTaskRepoSelector(repo)
            const list = (state: 'opened' | 'closed' | 'merged') =>
              gitLabApiFor(selector, { capabilityChecks })
                .listMRs({
                  ...selector,
                  state,
                  ...(gitlabMRInvolvement ? { involvement: gitlabMRInvolvement } : {}),
                  page: 1,
                  perPage: gitLabFetchLimit
                })
                .then((result) => {
                  const typed = result as {
                    items: GitLabWorkItem[]
                    error?: {
                      type?: string
                      message: string
                    }
                  }
                  // Non-GitLab repos in mixed selections return not_found; omit them without a false failure banner.
                  const error = typed.error?.type === 'not_found' ? undefined : typed.error
                  return { items: typed.items, error }
                })
            // Why two requests when closed: GitLab reports `merged` as its own state, so the
            // panel's closed view (closed + merged) is the union of both lists. Filtering an
            // `all` page instead would let opened MRs consume the page's row budget.
            const request =
              activeGitlabFilter === 'closed'
                ? Promise.all([list('closed'), list('merged')]).then(([closed, merged]) => ({
                    items: [...closed.items, ...merged.items],
                    error: closed.error ?? merged.error
                  }))
                : list(activeGitlabFilter)
            return request.then(({ items, error }) => ({ repo, items, error }))
          }
    recheckUnreachableTaskSourceHosts()
    const isOnUnreachableHost = (repo: Repo): boolean => {
      const hostId = getTaskPageRepoSourceContext(repo, 'gitlab')?.hostId
      return hostId !== undefined && unreachableTaskSourceHostIds.has(hostId)
    }
    void mapSettledWithConcurrency(eligibleRepos, GITLAB_TASK_FETCH_CONCURRENCY, (repo) =>
      // Why: a stale selection's results are discarded below, so skip the repos not yet started.
      stale
        ? Promise.resolve({ repo, items: [], error: undefined })
        : isOnUnreachableHost(repo)
          ? Promise.reject(
              knownUnreachableRuntimeHostError(
                gitlabView === 'issues'
                  ? GITLAB_WEB_RPC_METHODS.listIssues
                  : GITLAB_WEB_RPC_METHODS.listMRs
              )
            )
          : fetchItems(repo)
    )
      .then((results) => {
        if (stale) {
          return
        }
        const merged: GitLabWorkItem[] = []
        const errs: string[] = []
        for (const r of results) {
          if (r.status !== 'fulfilled') {
            errs.push(
              readIpcErrorDetail(r.reason) ??
                translate(
                  'auto.components.TaskPage.gitlabLoadFailed',
                  'Could not load GitLab work items. Refresh to try again.'
                )
            )
            continue
          }
          // Why the host: a twin's two rows share the id, so only the stamp names the row that answered.
          const repoHostId = getRepoExecutionHostId(r.value.repo)
          for (const item of r.value.items) {
            merged.push({
              ...item,
              repoId: r.value.repo.id,
              repoHostId
            })
          }
          if (r.value.error) {
            errs.push(r.value.error.message)
          }
        }
        merged.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
        setGitlabItems(merged)
        setGitlabListQueryKey(currentListQueryKey)
        // Show failures only when no usable rows remain; mixed selections may include non-GitLab repos.
        if (errs.length > 0 && merged.length === 0) {
          setGitlabError(errs[0])
        }
      })
      .finally(() => {
        if (!stale) {
          setGitlabLoading(false)
        }
      })
    return () => {
      stale = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- selectedReposKey covers every selectedRepos field read above (see its GitHub-scoped-context note); keying off the array ref would re-run on every parent render.
  }, [
    taskSource,
    gitlabView,
    activeGitlabFilter,
    gitlabMRInvolvement,
    involvementMine,
    gitlabRefreshNonce,
    selectedReposKey,
    unreachableTaskSourceHostKey,
    // Why: a page change raises the prefix this source must supply, so it refetches.
    gitLabFetchLimit,
    setGitlabError,
    setGitlabItems,
    setGitlabLoading,
    setGitlabListQueryKey
  ])

  if (visibleTaskProviders.includes('gitlab') && gitlabListQueryKey !== currentListQueryKey) {
    model.gitlabItems = []
    model.displayedGitLabItems = []
    model.gitlabError = null
    model.gitlabLoading = true
  }
  return model
}
