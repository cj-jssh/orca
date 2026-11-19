import { useMemo } from 'react'
import type { TaskPageCnbActionsModel } from './cnb/use-task-page-cnb-actions'
import { useTranslate } from '@/i18n/use-translate'
import type { TaskProvider } from '../../../../shared/work-items/task-providers'
import { useAggregatedTaskRows } from './aggregate/use-aggregated-task-rows'
import { useTaskSourcePages } from './aggregate/use-task-source-pages'

/** How many merged rows the panel shows before asking the sources for more. */
const AGGREGATED_ROW_BUDGET = 200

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
    filteredWorkItems,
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
      filteredWorkItems,
      gitlabItems,
      cnbItems,
      githubLoading: githubListPending,
      gitlabLoading,
      cnbLoading
    },
    t
  )

  const linkedProviders = useMemo(
    () => Object.keys(pages) as TaskProvider[],
    [pages]
  )

  const aggregated = useAggregatedTaskRows({
    pages,
    selectedProviders: taskSourceFilter,
    view: taskView,
    take: AGGREGATED_ROW_BUDGET
  })

  const nextModel = model as typeof model & {
    aggregatedRows: typeof aggregated.rows
    aggregatedLoading: typeof aggregated.loading
    linkedTaskProviders: typeof linkedProviders
    providersWithMoreRows: typeof aggregated.providersWithMore
  }
  nextModel.aggregatedRows = aggregated.rows
  nextModel.aggregatedLoading = aggregated.loading
  nextModel.linkedTaskProviders = linkedProviders
  nextModel.providersWithMoreRows = aggregated.providersWithMore
  return nextModel
}

export type TaskPageAggregationModel = ReturnType<typeof useTaskPageAggregation>
