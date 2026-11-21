import type { TaskPageGitHubIssueDraftModel } from './github/issue-creation/use-task-page-github-issue-draft'
import type { TaskItemDetailRef } from '../../../../shared/work-items/task-item-detail'
import { useCallback } from 'react'
import { useAppStore } from '@/store'
export function useTaskPageDetailRouting(model: TaskPageGitHubIssueDraftModel) {
  const { setDialogWorkItem, openTaskPage } = model
  const closeTaskDetailPage = useCallback(() => {
    const state = useAppStore.getState()
    const currentEntry = state.worktreeNavHistory[state.worktreeNavHistoryIndex]
    if (
      typeof currentEntry === 'object' &&
      currentEntry.kind === 'task-detail' &&
      state.worktreeNavHistoryIndex > 0
    ) {
      state.goBackWorktree()
      return
    }
    setDialogWorkItem(null)
    useAppStore.setState((s) => ({
      taskPageData: {
        ...s.taskPageData,
        openGitHubWorkItem: undefined,
        openGitHubSourceContext: undefined,
        openGitHubInitialTab: undefined,
        openGitLabWorkItem: undefined,
        openGitLabSourceContext: undefined,
        openTaskItemDetail: undefined
      }
    }))
  }, [setDialogWorkItem])
  const openTaskItemDetailPage = useCallback(
    (ref: TaskItemDetailRef) => {
      openTaskPage(
        {
          taskSource: ref.provider,
          ...(ref.repoId ? { preselectedRepoId: ref.repoId } : {}),
          openTaskItemDetail: ref
        },
        { recordTasksInteraction: false }
      )
    },
    [openTaskPage]
  )
  return Object.assign(model, { closeTaskDetailPage, openTaskItemDetailPage })
}
export type TaskPageDetailRoutingModel = ReturnType<typeof useTaskPageDetailRouting>
