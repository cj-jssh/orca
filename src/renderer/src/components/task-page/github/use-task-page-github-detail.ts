import type { TaskPageGitHubListStateModel } from './listing/use-task-page-github-list-state'
import { useAppStore } from '@/store/index'
import { useMemo, useLayoutEffect, useEffect } from 'react'
import { stripRepoQualifiers } from '../../../../../shared/work-items/task-query'
import { useTaskPageWorkItemsCacheSelection } from './cache/use-task-page-work-items-cache-selection'
import { startGitHubListScrollRestore } from './listing/task-page-github-list-scroll-restore'

type TaskPageGitHubDetailInput = Pick<
  TaskPageGitHubListStateModel,
  | 'pageData'
  | 'openTaskPage'
  | 'repos'
  | 'openModal'
  | 'appliedTaskSearch'
  | 'selectedRepos'
  | 'githubPerRepoPageLimit'
  | 'githubResumeContextKey'
  | 'pages'
  | 'currentPage'
  | 'currentPageRef'
  | 'githubListScrollRef'
  | 'githubListScrollTopRef'
  | 'pendingGithubScrollRestoreRef'
  | 'githubListRestoreWriteRef'
  | 'taskListPositionRef'
>

/**
 * The GitHub list's cross-cutting reads: the work-items cache selection the merged panel
 * renders from, and the scroll position that survives a round trip to the detail page.
 *
 * Detail routing itself lives on the neutral page now; only the leave-and-return bookkeeping
 * stays here, because it owns the list's scroll refs.
 */
export function useTaskPageGitHubDetail<Model extends TaskPageGitHubDetailInput>(model: Model) {
  const {
    pageData,
    appliedTaskSearch,
    selectedRepos,
    githubPerRepoPageLimit,
    githubResumeContextKey,
    pages,
    currentPage,
    githubListScrollRef,
    githubListScrollTopRef,
    pendingGithubScrollRestoreRef,
    githubListRestoreWriteRef,
    taskListPositionRef
  } = model
  const appliedWorkItemsCacheQuery = useMemo(
    () => stripRepoQualifiers(appliedTaskSearch.trim()),
    [appliedTaskSearch]
  )
  const { selectedWorkItemsCacheEntries, sourceDisplayWorkItemsCacheEntries } =
    useTaskPageWorkItemsCacheSelection(
      selectedRepos,
      githubPerRepoPageLimit,
      appliedWorkItemsCacheQuery
    )

  useLayoutEffect(() => {
    const target = pendingGithubScrollRestoreRef.current
    if (target === null || !githubListScrollRef.current || !pages[currentPage]) {
      return
    }
    return startGitHubListScrollRestore({
      target,
      scrollElementRef: githubListScrollRef,
      pendingRestoreRef: pendingGithubScrollRestoreRef,
      restoreWriteRef: githubListRestoreWriteRef,
      onScrollTopApplied: (scrollTop) => {
        githubListScrollTopRef.current = scrollTop
        taskListPositionRef.current = {
          contextKey: githubResumeContextKey,
          page: currentPage,
          scrollTop
        }
      }
    })
  }, [
    currentPage,
    githubListRestoreWriteRef,
    githubListScrollRef,
    githubListScrollTopRef,
    githubResumeContextKey,
    pageData.openTaskItemDetail,
    pages,
    pendingGithubScrollRestoreRef,
    taskListPositionRef
  ])
  useEffect(
    () => () => {
      const position = taskListPositionRef.current
      const state = useAppStore.getState()
      if (position && !state.taskPageData.openTaskItemDetail) {
        state.setTaskListPosition({
          contextKey: position.contextKey,
          page: position.page,
          scrollTop: position.scrollTop
        })
      }
    },
    []
  )
  return Object.assign(model, {
    appliedWorkItemsCacheQuery,
    selectedWorkItemsCacheEntries,
    sourceDisplayWorkItemsCacheEntries
  })
}
type WorkItemsCacheSelection = ReturnType<typeof useTaskPageWorkItemsCacheSelection>

// Why the full model, not ReturnType of the generic: every later stage Picks fields from this
// one, so its exported type must keep carrying the whole model the page has built so far.
export type TaskPageGitHubDetailModel = TaskPageGitHubListStateModel &
  WorkItemsCacheSelection & {
    appliedWorkItemsCacheQuery: string
  }
