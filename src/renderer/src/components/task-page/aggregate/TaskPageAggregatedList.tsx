import React from 'react'
import { useMemo } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { TaskProvider } from '../../../../../shared/work-items/task-providers'
import type { TaskRow } from '../../../../../shared/work-items/task-row'
import { AggregatedTaskTable } from '../table/AggregatedTaskTable'
import type { TaskProviderCells } from '../table/AggregatedTaskTable'
import type { TaskPageAggregationModel } from '../use-task-page-aggregation'
import { useGitHubTaskCells } from '../github/listing/github-task-cells'
import { useCnbTaskCells, useGitLabTaskCells } from '../table/simple-provider-task-cells'
import {
  gitLabWorkItemToTaskRow,
  cnbIssueToTaskRow
} from '../../../lib/work-items/task-row-gitlab-cnb'
import { findGithubWorkItemWorkspaceAttachment } from '@/lib/work-items/github/github-work-item-workspace-attachment'
import { findWorkItemWorkspaceAttachment } from '../../../lib/work-items/work-item-workspace-attachment'
import { getWorktreeAttachmentLabel } from '@/lib/workspace/display/worktree-attachment-label'
import { useAppStore } from '@/store'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import {
  buildCnbTaskItemDetailRef,
  buildGitHubTaskItemDetailRef,
  buildGitLabTaskItemDetailRef
} from '../task-page-source-context'
import { PaginationBar } from '../PaginationBar'

/**
 * The merged list for every linked source.
 *
 * Each provider contributes its own cells; the table picks per row, so a merged list of
 * GitHub issues, GitLab MRs and CNB issues shares one header and one geometry.
 */
export function TaskPageAggregatedList({
  model
}: {
  model: TaskPageAggregationModel
}): React.JSX.Element {
  const t = useTranslate()
  const {
    aggregatedRows,
    aggregatedLoading,
    aggregatedTotalPages,
    taskView,
    taskPage,
    setTaskPage,
    allLoadedItems,
    gitlabItems,
    cnbItems,
    openTaskItemDetailPage,
    repos,
    handleUseWorkItem,
    handleOpenOrUseGitHubWorkItem,
    handleUseGitLabItem,
    handleUseCnbIssue,
    allWorktrees,
    linkedTaskProviders
  } = model

  // Why allLoadedItems and not filteredWorkItems: the merged table sorts across every page the
  // GitHub pipeline has loaded, so a row from any of them must find its item to render its cells.
  // Every provider gets the same lookup, so the rows' pills agree on what "attached" means.
  const attachedLabelByItemId = useMemo(() => {
    const map = new Map<string, string | null>()
    for (const item of allLoadedItems) {
      // Why GitHub's own finder: origin and upstream can share an issue number, and its
      // slug match keeps a fork's row from claiming the wrong workspace.
      const attached = findGithubWorkItemWorkspaceAttachment(
        allWorktrees,
        item.repoId,
        item.type,
        item.number,
        item.url
      )
      map.set(item.id, attached ? getWorktreeAttachmentLabel(attached) : null)
    }
    for (const item of gitlabItems) {
      const attached = findWorkItemWorkspaceAttachment(
        allWorktrees,
        'gitlab',
        item.repoId,
        item.number
      )
      map.set(
        gitLabWorkItemToTaskRow(item).id,
        attached ? getWorktreeAttachmentLabel(attached) : null
      )
    }
    for (const item of cnbItems) {
      const attached = findWorkItemWorkspaceAttachment(
        allWorktrees,
        'cnb',
        item.repoId,
        item.number
      )
      map.set(cnbIssueToTaskRow(item).id, attached ? getWorktreeAttachmentLabel(attached) : null)
    }
    return map
  }, [allLoadedItems, gitlabItems, cnbItems, allWorktrees])

  const githubCells = useGitHubTaskCells(allLoadedItems, {
    onOpen: (item) => {
      const detailRef = buildGitHubTaskItemDetailRef(item, repos)
      if (detailRef) {
        openTaskItemDetailPage(detailRef)
      }
    },
    onStart: (item) => handleOpenOrUseGitHubWorkItem(item),
    onStartNew: (item) => handleUseWorkItem(item),
    attachedWorkspaceLabel: (item) => attachedLabelByItemId.get(item.id) ?? null
  })

  const gitlabByRowId = useMemo(
    () => new Map(gitlabItems.map((item) => [gitLabWorkItemToTaskRow(item).id, item])),
    [gitlabItems]
  )
  const gitlabCells = useGitLabTaskCells({
    onUse: handleUseGitLabItem,
    byId: gitlabByRowId,
    attachedLabel: (item) => attachedLabelByItemId.get(gitLabWorkItemToTaskRow(item).id) ?? null
  })

  const cnbByRowId = useMemo(
    () => new Map(cnbItems.map((item) => [cnbIssueToTaskRow(item).id, item])),
    [cnbItems]
  )
  const cnbCells = useCnbTaskCells({
    onUse: handleUseCnbIssue,
    byId: cnbByRowId,
    disabledHint: t(
      'auto.components.TaskPage.cnbStartWorkspaceUnlinked',
      'Add this repository to Orca to start a workspace'
    ),
    attachedLabel: (item) => attachedLabelByItemId.get(cnbIssueToTaskRow(item).id) ?? null
  })

  const cells: TaskProviderCells = useMemo(() => {
    const map: TaskProviderCells = {}
    if (linkedTaskProviders.includes('github')) {
      map.github = githubCells
    }
    if (linkedTaskProviders.includes('gitlab')) {
      map.gitlab = gitlabCells
    }
    if (linkedTaskProviders.includes('cnb')) {
      map.cnb = cnbCells
    }
    return map
  }, [linkedTaskProviders, githubCells, gitlabCells, cnbCells])

  const activate = (row: TaskRow): void => {
    switch (row.provider as TaskProvider) {
      case 'github': {
        const item = allLoadedItems.find((candidate) => candidate.id === row.id)
        if (!item) {
          return
        }
        // Every provider opens on the one shared page; GitHub's rich sections ride in its slots.
        const detailRef = buildGitHubTaskItemDetailRef(item, repos)
        if (detailRef) {
          openTaskItemDetailPage(detailRef)
        }
        return
      }
      case 'gitlab': {
        const item = gitlabByRowId.get(row.id)
        if (!item) {
          return
        }
        const detailRef = buildGitLabTaskItemDetailRef(item, repos)
        if (detailRef) {
          openTaskItemDetailPage(detailRef)
        }
        return
      }
      case 'cnb': {
        const item = cnbByRowId.get(row.id)
        const detailRef = item
          ? buildCnbTaskItemDetailRef({
              number: item.number,
              repoId: item.repoId,
              repoPath: item.repoPath,
              repo: repos.find((repo) => repo.id === item.repoId) ?? null
            })
          : null
        if (detailRef) {
          openTaskItemDetailPage(detailRef)
          return
        }
        // Why the fallback: an issue whose repository is not in Orca has no adapter target,
        // so the host's own page is the only place left to read it.
        useAppStore.getState().recordFeatureInteraction('cnb-tasks')
        openAppHttpLink(row.url)
      }
    }
  }

  return (
    <div className="flex min-h-0 min-w-0 max-h-full flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <AggregatedTaskTable
          rows={aggregatedRows}
          cells={cells}
          view={taskView}
          loading={aggregatedLoading}
          emptyTitle={t('auto.components.TaskPage.noMatchingTasksTitle', 'No matching tasks')}
          emptyDescription={t(
            'auto.components.TaskPage.noMatchingTasksDescription',
            'No work from the linked sources matches this view.'
          )}
          onRowActivate={activate}
        />
      </div>
      {/* Why: explicit paging — the merged list collects from every source up to this
          page's prefix when the page changes. */}
      <div className="flex-none border-t border-border/50 bg-background">
        <PaginationBar
          currentPage={taskPage}
          totalPages={aggregatedTotalPages}
          loadingTarget={null}
          onPageChange={setTaskPage}
        />
      </div>
    </div>
  )
}
