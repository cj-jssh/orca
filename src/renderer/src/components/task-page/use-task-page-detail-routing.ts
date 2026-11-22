import type { TaskPageGitHubCacheReconciliationModel } from './github/cache/use-task-page-github-cache-reconciliation'
import type { TaskItemDetailRef } from '../../../../shared/work-items/task-item-detail'
import { useCallback } from 'react'
import { useAppStore } from '@/store'
export function useTaskPageDetailRouting(model: TaskPageGitHubCacheReconciliationModel) {
  const { openTaskPage } = model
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
    useAppStore.setState((s) => ({
      taskPageData: {
        ...s.taskPageData,
        openTaskItemDetail: undefined
      }
    }))
  }, [])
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
