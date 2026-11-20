import type { TaskPageResumeRestorationModel } from '../use-task-page-resume-restoration'
import { useEffect, useMemo, useRef } from 'react'
import { listCnbIssues } from '@/lib/work-items/cnb/cnb-issue-client'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { getRepoExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { getCnbRepoBySlug, type CnbTaskItem } from './task-page-cnb-issues'
import { rowsRequiredPerSourceForPage } from '../../../../../shared/work-items/task-page-pagination'

type CnbLoadingInput = Pick<
  TaskPageResumeRestorationModel,
  | 'taskSource'
  | 'selectedReposKey'
  | 'cnbEligibleRepos'
  | 'cnbFilter'
  | 'cnbScope'
  | 'cnbRefreshNonce'
  | 'taskPage'
  | 'taskPageSize'
  | 'visibleTaskProviders'
  | 'setCnbItems'
  | 'setCnbLoading'
  | 'setCnbError'
>

export function useTaskPageCnbLoading<Model extends CnbLoadingInput>(model: Model): Model {
  const {
    taskSource,
    selectedReposKey,
    cnbEligibleRepos,
    cnbFilter,
    cnbScope,
    cnbRefreshNonce,
    taskPage,
    taskPageSize,
    visibleTaskProviders,
    setCnbItems,
    setCnbLoading,
    setCnbError
  } = model
  // Why the prefix: the merged list sorts across sources, so showing page N needs this
  // source's rows up to (N+1)*pageSize.
  const cnbFetchLimit = rowsRequiredPerSourceForPage(taskPage, taskPageSize)
  // Why the key: the fetched paths are the query, so the array identity must not restart the effect.
  const cnbRepoPathsKey = useMemo(
    () => cnbEligibleRepos.map((repo) => repo.path).join('\u0000'),
    [cnbEligibleRepos]
  )
  const cnbReposRef = useRef<readonly Repo[]>(cnbEligibleRepos)
  cnbReposRef.current = cnbEligibleRepos

  useEffect(() => {
    // Why: a source hidden under Integrations is not loaded at all, so it costs nothing.
    if (!visibleTaskProviders.includes('cnb')) {
      return
    }
    const repos = cnbReposRef.current
    // Why: a personal issue list is token-scoped, so it needs no selected project to answer.
    if (cnbScope === 'repo' && repos.length === 0) {
      setCnbItems([])
      setCnbLoading(false)
      setCnbError(null)
      return
    }
    let stale = false
    setCnbLoading(true)
    setCnbError(null)
    const bySlug = getCnbRepoBySlug(repos)
    void listCnbIssues({
      repoPaths: cnbScope === 'repo' ? repos.map((repo) => repo.path) : [],
      state: cnbFilter === 'all' ? undefined : cnbFilter,
      mine: cnbScope === 'mine',
      // Why the prefix: the merged list sorts across sources, so showing page N needs
      // this source's rows up to (N+1)*pageSize.
      pageSize: cnbFetchLimit
    })
      .then((result) => {
        if (stale) {
          return
        }
        const items: CnbTaskItem[] = result.issues.map((issue) => {
          // Why the slug: a personal list spans repositories, so each row names its own project.
          const repo = issue.repoSlug ? bySlug.get(issue.repoSlug) : undefined
          return {
            ...issue,
            repoId: repo?.id ?? null,
            ...(repo ? { repoHostId: getRepoExecutionHostId(repo) } : {}),
            repoPath: repo?.path ?? null
          }
        })
        setCnbItems(items)
        setCnbError(result.error)
      })
      .catch((error: unknown) => {
        if (!stale) {
          setCnbItems([])
          setCnbError(error instanceof Error ? error.message : String(error))
        }
      })
      .finally(() => {
        if (!stale) {
          setCnbLoading(false)
        }
      })
    return () => {
      stale = true
    }
  }, [
    taskSource,
    selectedReposKey,
    cnbRepoPathsKey,
    cnbFilter,
    cnbScope,
    cnbRefreshNonce,
    taskPage,
    taskPageSize,
    visibleTaskProviders,
    setCnbItems,
    setCnbError,
    setCnbLoading
  ])

  return model
}
export type TaskPageCnbLoadingModel = ReturnType<
  typeof useTaskPageCnbLoading<TaskPageResumeRestorationModel>
>
