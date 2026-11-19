import { useMemo } from 'react'
import type { TaskProvider } from '../../../../../shared/work-items/task-providers'
import type { TaskRow } from '../../../../../shared/work-items/task-row'
import { gitHubWorkItemToTaskRow } from '../../../lib/work-items/task-row-github'
import {
  cnbIssueToTaskRow,
  gitLabWorkItemToTaskRow
} from '../../../lib/work-items/task-row-gitlab-cnb'
import type { TaskSourcePage, TaskSourcePages } from './use-aggregated-task-rows'
import { formatPRDelta } from '../task-page-pr-delta-summary'
import type { Translate } from '@/i18n/use-translate'

type AggregationInput = {
  taskSource: TaskProvider
  taskSourceFilter: readonly TaskProvider[]
  /** GitHub's current page, already filtered and type-scoped by its own pipeline. */
  filteredWorkItems: readonly Parameters<typeof gitHubWorkItemToTaskRow>[0][]
  gitlabItems: readonly Parameters<typeof gitLabWorkItemToTaskRow>[0][]
  cnbItems: readonly Parameters<typeof cnbIssueToTaskRow>[0][]
  githubLoading: boolean
  gitlabLoading: boolean
  cnbLoading: boolean
}

/**
 * Project each provider's already-fetched rows onto the shared page shape.
 *
 * The panel does not fetch anything here: each provider keeps owning its own pipeline
 * (GitHub's paging and SWR, GitLab's glab calls, CNB's per-repo fan-out). This only
 * normalizes what they produced so the merge layer can combine it.
 *
 * `nextCursor` is null for every source because their loaders page internally — the
 * panel asks them for more through their own controls, not through this page. That is
 * deliberate: wiring a real cursor per source is the remaining step, and claiming one
 * before the loaders expose it would silently truncate the merged list.
 */
export function buildTaskSourcePages(args: AggregationInput, t: Translate): TaskSourcePages {
  const pages: TaskSourcePages = {}

  const githubRows: TaskRow[] = args.filteredWorkItems.map((item) =>
    gitHubWorkItemToTaskRow(item, item.type === 'pr' ? formatPRDelta(item, t) : null)
  )
  pages.github = {
    provider: 'github',
    rows: githubRows,
    nextCursor: null,
    loading: args.githubLoading
  }

  pages.gitlab = {
    provider: 'gitlab',
    rows: args.gitlabItems.map(gitLabWorkItemToTaskRow),
    nextCursor: null,
    loading: args.gitlabLoading
  }

  pages.cnb = {
    provider: 'cnb',
    rows: args.cnbItems.map(cnbIssueToTaskRow),
    nextCursor: null,
    loading: args.cnbLoading
  }

  // Why: only sources the person linked are offered, so an unlinked provider's empty
  // page never makes the merged list look like it lost rows.
  const linked: TaskProvider[] = []
  if (args.filteredWorkItems.length > 0 || args.taskSource === 'github') {
    linked.push('github')
  }
  if (args.gitlabItems.length > 0 || args.taskSource === 'gitlab') {
    linked.push('gitlab')
  }
  if (args.cnbItems.length > 0 || args.taskSource === 'cnb') {
    linked.push('cnb')
  }
  const kept: TaskSourcePages = {}
  for (const provider of linked) {
    kept[provider] = pages[provider]
  }
  return kept
}

export function useTaskSourcePages(args: AggregationInput, t: Translate): TaskSourcePages {
  const { filteredWorkItems, gitlabItems, cnbItems } = args
  const { githubLoading, gitlabLoading, cnbLoading, taskSource, taskSourceFilter } = args
  const filterKey = [...taskSourceFilter].sort().join(',')
  return useMemo(
    () => buildTaskSourcePages(args, t),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the key stands in for the selection's identity
    [filteredWorkItems, gitlabItems, cnbItems, githubLoading, gitlabLoading, cnbLoading, taskSource, filterKey, t]
  )
}

export type { TaskSourcePage }
