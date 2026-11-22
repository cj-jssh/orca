import type { TaskPageComposerActionsModel } from '../use-task-page-composer-actions'
import { useCallback } from 'react'
import { useAppStore } from '@/store'
import type { LinkedWorkItemSummary } from '@/lib/workspace/creation/new-workspace'
import type { TaskItemDetailRef } from '../../../../../shared/work-items/task-item-detail'
import { getTaskPageRepoSourceContext } from '../../../lib/work-items/task-repo-source-context'
import { getCnbIssueWorkspaceSeed } from '../task-page-source-context'
import type { CnbTaskItem } from './task-page-cnb-issues'

/** The Tasks page model after the CNB composer actions are attached. */
export type TaskPageCnbActionsModel = TaskPageComposerActionsModel & TaskPageCnbActions

export type TaskPageCnbActions = {
  handleUseCnbIssue: (item: CnbTaskItem) => void
  /** Create-workspace for a row opened on the shared detail page. */
  handleUseTaskItemDetailRef: (ref: TaskItemDetailRef) => void
}

export function useTaskPageCnbActions(
  model: TaskPageComposerActionsModel
): TaskPageCnbActionsModel {
  const {
    repos,
    openModal,
    cnbItems,
    gitlabItems,
    filteredWorkItems,
    handleOpenOrUseGitHubWorkItem,
    handleUseGitLabItem
  } = model

  const handleUseCnbIssue = useCallback(
    (item: CnbTaskItem): void => {
      if (!item.repoId) {
        return
      }
      const repo = repos.find((entry) => entry.id === item.repoId) ?? null
      const linkedWorkItem: LinkedWorkItemSummary = {
        provider: 'cnb',
        type: 'issue',
        number: item.number,
        title: item.title,
        url: item.url,
        repoId: item.repoId
      }
      useAppStore.getState().recordFeatureInteraction('cnb-tasks')
      openModal('new-workspace-composer', {
        linkedWorkItem,
        taskSourceContext: getTaskPageRepoSourceContext(repo, 'cnb'),
        prefilledName: getCnbIssueWorkspaceSeed(item),
        initialRepoId: item.repoId,
        telemetrySource: 'sidebar'
      })
    },
    [openModal, repos]
  )

  const handleUseTaskItemDetailRef = useCallback(
    (ref: TaskItemDetailRef): void => {
      const sameRow = (candidate: { number: number; repoId: string | null }): boolean =>
        candidate.number === ref.number && (!ref.repoId || candidate.repoId === ref.repoId)
      if (ref.provider === 'github') {
        const item = filteredWorkItems.find(sameRow)
        if (item) {
          handleOpenOrUseGitHubWorkItem(item)
        }
        return
      }
      if (ref.provider === 'cnb') {
        const item = cnbItems.find(sameRow)
        if (item) {
          handleUseCnbIssue(item)
        }
        return
      }
      if (ref.provider === 'gitlab') {
        const item = gitlabItems.find(sameRow)
        if (item) {
          handleUseGitLabItem(item)
        }
      }
    },
    [
      cnbItems,
      filteredWorkItems,
      gitlabItems,
      handleOpenOrUseGitHubWorkItem,
      handleUseCnbIssue,
      handleUseGitLabItem
    ]
  )

  return Object.assign(model, { handleUseCnbIssue, handleUseTaskItemDetailRef })
}
