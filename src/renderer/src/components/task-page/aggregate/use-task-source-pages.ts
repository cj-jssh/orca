import { useMemo } from 'react'
import { TASK_PROVIDERS, type TaskProvider } from '../../../../../shared/work-items/task-providers'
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
  /** Sources configured under Integrations; the panel loads and merges all of them. */
  visibleTaskProviders: readonly TaskProvider[]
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
  /**
   * The panel's current kind. GitHub's own list kind follows its search preset, which can
   * disagree with the panel; the merge must follow the panel or the table renders one kind
   * while the data was filtered for another.
   */
  kind: 'issue' | 'change'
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

  // Why re-filter by the panel's kind: every source is asked for the panel's view, but a host
  // that answers wider (or a stale page still in flight) must not put the other kind in the table.
  const githubRows: TaskRow[] = args.allLoadedGitHubItems
    .filter((item) => (args.kind === 'change' ? item.type === 'pr' : item.type === 'issue'))
    .map((item) =>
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
    rows: args.gitlabItems
      .filter((item) => (args.kind === 'change' ? item.type === 'mr' : item.type === 'issue'))
      .map(gitLabWorkItemToTaskRow),
    nextCursor: args.gitlabHasMore ? 'more' : null,
    loading: args.gitlabLoading,
    hasMore: args.gitlabHasMore
  }

  pages.cnb = {
    provider: 'cnb',
    // CNB has no change kind, so a change view gets no rows from it.
    rows: args.kind === 'change' ? [] : args.cnbItems.map(cnbIssueToTaskRow),
    nextCursor: args.cnbHasMore ? 'more' : null,
    loading: args.cnbLoading,
    hasMore: args.cnbHasMore
  }

  // Why visibleTaskProviders and not the active source: the panel summarizes every source
  // configured under Integrations, so all of them contribute rows at once.
  const linked: TaskProvider[] = TASK_PROVIDERS.filter((provider) =>
    args.visibleTaskProviders.includes(provider)
  )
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
      args.kind,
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
