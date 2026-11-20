import { useEffect, useMemo } from 'react'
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
    taskView,
    taskPage,
    taskPageSize,
    allLoadedTypeFilteredItems,
    totalPages: githubTotalPages,
    currentPage: githubCurrentPage,
    githubPageSize,
    handleLoadNextPage,
    gitlabItems,
    cnbItems,
    gitlabLoading,
    cnbLoading,
    githubListPending
  } = model

  const pages = useTaskSourcePages(
    {
      taskSource,
      taskSourceFilter,
      allLoadedGitHubItems: allLoadedTypeFilteredItems,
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

  // Why: showing page N needs each source's whole prefix up to (N+1)*pageSize, so a page
  // change must pull more from every linked source rather than only re-slicing what is held.
  const requiredRowsPerSource = rowsRequiredPerSourceForPage(taskPage, taskPageSize)
  useEffect(() => {
    // GitHub loads one page per call, so a jump to page N needs N loaded pages first.
    if (!linkedProviders.includes('github')) {
      return
    }
    const loadedRows = (githubCurrentPage + 1) * githubPageSize
    if (loadedRows >= requiredRowsPerSource) {
      return
    }
    void handleLoadNextPage(githubCurrentPage + 1)
  }, [
    githubCurrentPage,
    githubPageSize,
    handleLoadNextPage,
    linkedProviders,
    requiredRowsPerSource
  ])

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
    providersWithMoreRows: typeof aggregated.providersWithMore
    aggregatedTotalPages: typeof aggregated.totalPages
    aggregatedHasNextPage: typeof aggregated.hasNextPage
  }
  nextModel.aggregatedRows = aggregated.rows
  nextModel.aggregatedLoading = aggregated.loading
  nextModel.linkedTaskProviders = linkedProviders
  nextModel.providersWithMoreRows = aggregated.providersWithMore
  nextModel.aggregatedTotalPages = aggregated.totalPages
  nextModel.aggregatedHasNextPage = aggregated.hasNextPage
  return nextModel
}

export type TaskPageAggregationModel = ReturnType<typeof useTaskPageAggregation>
