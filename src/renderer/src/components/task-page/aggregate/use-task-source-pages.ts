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
  /**
   * GitHub's rows across every page it has loaded, not just the current one: the merged
   * list sorts across pages, so a single page would truncate it.
   */
  allLoadedGitHubItems: readonly Parameters<typeof gitHubWorkItemToTaskRow>[0][]
  gitlabItems: readonly Parameters<typeof gitLabWorkItemToTaskRow>[0][]
  cnbItems: readonly Parameters<typeof cnbIssueToTaskRow>[0][]
  githubLoading: boolean
  gitlabLoading: boolean
  cnbLoading: boolean
  /** True when GitHub has pages it has not loaded yet. */
  githubHasMore: boolean
  gitlabHasMore: boolean
  cnbHasMore: boolean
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

  const githubRows: TaskRow[] = args.allLoadedGitHubItems.map((item) =>
    gitHubWorkItemToTaskRow(item, item.type === 'pr' ? formatPRDelta(item, t) : null)
  )
  pages.github = {
    provider: 'github',
    rows: githubRows,
    nextCursor: args.githubHasMore ? 'more' : null,
    loading: args.githubLoading,
    hasMore: args.githubHasMore
  }

  pages.gitlab = {
    provider: 'gitlab',
    rows: args.gitlabItems.map(gitLabWorkItemToTaskRow),
    nextCursor: args.gitlabHasMore ? 'more' : null,
    loading: args.gitlabLoading,
    hasMore: args.gitlabHasMore
  }

  pages.cnb = {
    provider: 'cnb',
    rows: args.cnbItems.map(cnbIssueToTaskRow),
    nextCursor: args.cnbHasMore ? 'more' : null,
    loading: args.cnbLoading,
    hasMore: args.cnbHasMore
  }

  // Why: only sources the person linked are offered, so an unlinked provider's empty
  // page never makes the merged list look like it lost rows.
  const linked: TaskProvider[] = []
  if (args.allLoadedGitHubItems.length > 0 || args.taskSource === 'github') {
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
  const { allLoadedGitHubItems, gitlabItems, cnbItems } = args
  const { githubLoading, gitlabLoading, cnbLoading, taskSource, taskSourceFilter } = args
  const { githubHasMore, gitlabHasMore, cnbHasMore } = args
  const filterKey = [...taskSourceFilter].sort().join(',')
  return useMemo(
    () => buildTaskSourcePages(args, t),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the key stands in for the selection's identity
    [
      allLoadedGitHubItems,
      gitlabItems,
      cnbItems,
      githubLoading,
      gitlabLoading,
      cnbLoading,
      githubHasMore,
      gitlabHasMore,
      cnbHasMore,
      taskSource,
      filterKey,
      t
    ]
  )
}

export type { TaskSourcePage }
