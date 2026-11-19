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
import { gitLabWorkItemToTaskRow, cnbIssueToTaskRow } from '../../../lib/work-items/task-row-gitlab-cnb'
import { findGithubWorkItemWorkspaceAttachment } from '@/lib/work-items/github/github-work-item-workspace-attachment'
import { getWorktreeAttachmentLabel } from '@/lib/workspace/display/worktree-attachment-label'
import { useAppStore } from '@/store'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'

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
    taskView,
    filteredWorkItems,
    gitlabItems,
    cnbItems,
    openGitHubDetailPage,
    openGitLabDetailPage,
    handleUseWorkItem,
    handleOpenOrUseGitHubWorkItem,
    handleUseGitLabItem,
    handleUseCnbIssue,
    allWorktrees,
    linkedTaskProviders
  } = model

  const attachedLabelByItemId = useMemo(() => {
    const map = new Map<string, string | null>()
    for (const item of filteredWorkItems) {
      const attached = findGithubWorkItemWorkspaceAttachment(
        allWorktrees,
        item.repoId,
        item.type,
        item.number,
        item.url
      )
      map.set(item.id, attached ? getWorktreeAttachmentLabel(attached) : null)
    }
    return map
  }, [allWorktrees, filteredWorkItems])

  const githubCells = useGitHubTaskCells(filteredWorkItems, {
    onOpen: (item) => openGitHubDetailPage(item),
    onStart: (item) => handleOpenOrUseGitHubWorkItem(item),
    onStartNew: (item) => handleUseWorkItem(item),
    attachedWorkspaceLabel: (item) => attachedLabelByItemId.get(item.id) ?? null
  })

  const gitlabByRowId = useMemo(
    () => new Map(gitlabItems.map((item) => [gitLabWorkItemToTaskRow(item).id, item])),
    [gitlabItems]
  )
  const gitlabCells = useGitLabTaskCells({ onUse: handleUseGitLabItem, byId: gitlabByRowId })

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
    )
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
        const item = filteredWorkItems.find((candidate) => candidate.id === row.id)
        if (item) {
          openGitHubDetailPage(item)
        }
        return
      }
      case 'gitlab': {
        const item = gitlabByRowId.get(row.id)
        if (item) {
          openGitLabDetailPage(item)
        }
        return
      }
      case 'cnb': {
        // CNB issues have no in-app detail surface; they open on the web like their own list did.
        useAppStore.getState().recordFeatureInteraction('cnb-tasks')
        openAppHttpLink(row.url)
        return
      }
    }
  }

  return (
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
  )
}
