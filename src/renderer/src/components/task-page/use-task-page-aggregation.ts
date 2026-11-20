import { useEffect, useMemo, useRef } from 'react'
import type { TaskPageCnbActionsModel } from './cnb/use-task-page-cnb-actions'
import { useTranslate } from '@/i18n/use-translate'
import type { TaskProvider } from '../../../../shared/work-items/task-providers'
import { rowsRequiredPerSourceForPage } from '../../../../shared/work-items/task-page-pagination'
import { useAggregatedTaskRows } from './aggregate/use-aggregated-task-rows'
import { useTaskSourcePages } from './aggregate/use-task-source-pages'

/**
 * The merged view of every linked source.
 *
 * This stage only combines what the providers already fetched; each keeps its own
 * pipeline. It exists as its own link in the chain so the merge can be reasoned about
 * and tested without the GitHub/GitLab/CNB state machines around it.
 */
export function useTaskPageAggregation(model: TaskPageCnbActionsModel) {
  const t = useTranslate()
  const {
    taskSource,
    taskSourceFilter,
    visibleTaskProviders,
    taskView,
    taskPage,
    taskPageSize,
    allLoadedItems,
    totalPages: githubTotalPages,
    currentPage: githubCurrentPage,
    gitlabItems,
    cnbItems,
    gitlabLoading,
    cnbLoading,
    githubListPending,
    githubPageSize,
    handleLoadNextPage
  } = model

  const pages = useTaskSourcePages(
    {
      taskSource,
      taskSourceFilter,
      visibleTaskProviders,
      kind: taskView.kind,
      // Why: the merged table renders this kind, so GitHub's rows must be filtered to it too.
      allLoadedGitHubItems: allLoadedItems,
      gitlabItems,
      cnbItems,
      githubLoading: githubListPending,
      gitlabLoading,
      cnbLoading,
      // Why: a GitHub page the pipeline has not loaded yet still counts as rows it owes.
      githubHasMore: githubTotalPages > githubCurrentPage + 1,
      // Why: the GitLab and CNB loaders fetch a single bounded page, so their "more" is
      // only known once a page-sized result came back. They report it themselves below.
      gitlabHasMore: gitlabItems.length >= taskPageSize,
      cnbHasMore: cnbItems.length >= taskPageSize
    },
    t
  )

  const linkedProviders = useMemo(
    () => Object.keys(pages) as TaskProvider[],
    [pages]
  )
  // Why a key and not the array: the array is rebuilt every render, so anything keyed on it
  // would re-enter on every parent render.
  const linkedProvidersKey = linkedProviders.join(',')

  // Why: showing page N needs each source's prefix up to (N+1)*pageSize. GitLab and CNB
  // refetch when taskPage/taskPageSize change, but GitHub pages explicitly, so the panel
  // asks it for the next page while the loaded prefix is short of what this page needs.
  // The guard is a ref, not state: a failed load must not retrigger on every render.
  const requiredRowsPerSource = rowsRequiredPerSourceForPage(taskPage, taskPageSize)
  const githubLoadedRows = (githubCurrentPage + 1) * githubPageSize
  const githubNeedsMore =
    linkedProviders.includes('github') &&
    githubLoadedRows < requiredRowsPerSource &&
    !githubListPending
  const pendingGithubPageRef = useRef<number | null>(null)
  useEffect(() => {
    if (!githubNeedsMore) {
      return
    }
    const nextPage = githubCurrentPage + 1
    // Why: the same page must not be requested twice while its own load is in flight.
    if (pendingGithubPageRef.current === nextPage) {
      return
    }
    pendingGithubPageRef.current = nextPage
    void handleLoadNextPage(nextPage)
  }, [githubCurrentPage, githubNeedsMore, handleLoadNextPage])	
  useEffect(() => {
    // Clear the in-flight marker once that page has landed.
    if (!githubListPending) {
      pendingGithubPageRef.current = null
    }
  }, [githubListPending])

  const aggregated = useAggregatedTaskRows({
    pages,
    selectedProviders: taskSourceFilter,
    view: taskView,
    page: taskPage,
    pageSize: taskPageSize
  })

  const nextModel = model as typeof model & {
    aggregatedRows: typeof aggregated.rows
    aggregatedLoading: typeof aggregated.loading
    linkedTaskProviders: typeof linkedProviders
    linkedTaskProvidersKey: typeof linkedProvidersKey
    providersWithMoreRows: typeof aggregated.providersWithMore
    aggregatedTotalPages: typeof aggregated.totalPages
    aggregatedHasNextPage: typeof aggregated.hasNextPage
  }
  nextModel.aggregatedRows = aggregated.rows
  nextModel.aggregatedLoading = aggregated.loading
  nextModel.linkedTaskProviders = linkedProviders
  nextModel.linkedTaskProvidersKey = linkedProvidersKey
  nextModel.providersWithMoreRows = aggregated.providersWithMore
  nextModel.aggregatedTotalPages = aggregated.totalPages
  nextModel.aggregatedHasNextPage = aggregated.hasNextPage
  return nextModel
}

export type TaskPageAggregationModel = ReturnType<typeof useTaskPageAggregation>
