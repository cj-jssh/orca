import type { TaskPageGitHubQuietRefreshModel } from './github/refresh/use-task-page-github-quiet-refresh'
import React, { useCallback, useEffect } from 'react'
import type { PRFilterChange } from '@/components/github/PRFilterSections'
import {
  applyTaskViewToGitHubQuery,
  scopeGitHubTaskSearch,
  taskViewFromGitHubQuery
} from '../../../../shared/work-items/task-github-search'
import { matchGitHubPRPreset, patchGitHubTaskQuery } from './github/listing/task-page-pr-chips'
import { getTaskPresetQuery } from '../../../../shared/work-items/task-preset-query'
import { shouldSuppressEnterSubmit } from '@/lib/workspace/creation/new-workspace-enter-guard'
import { addAppKeyListener, removeAppKeyListener } from '@/lib/keyboard/app-keyboard-router'
export function useTaskPageSearchActions(model: TaskPageGitHubQuietRefreshModel) {
  const {
    setTaskResumeState,
    activeModal,
    taskSource,
    githubMode,
    taskSearchInput,
    setTaskSearchInput,
    setAppliedTaskSearch,
    taskSearchInputRef,
    setActiveTaskPreset,
    setTasksFiltering,
    setTaskRefreshNonce,
    dialogWorkItem,
    newIssueOpen,
    activeGithubTaskKind,
    taskView,
    setTaskView,
    setTaskPage
  } = model
  const applyPRFilterChange = useCallback(
    (change: PRFilterChange): void => {
      // Round-trip through parseTaskQuery so dropdown patches preserve other filters and free text.
      const next = patchGitHubTaskQuery(
        scopeGitHubTaskSearch(taskSearchInput, activeGithubTaskKind),
        change
      )
      // Why: a query equal to a saved PR preset is applied as that preset, or restore, prefetch keys and the phone see an unknown string.
      const preset = activeGithubTaskKind === 'prs' ? matchGitHubPRPreset(next) : null
      const query = preset ? getTaskPresetQuery(preset) : next
      setTaskSearchInput(query)
      setAppliedTaskSearch(query)
      setActiveTaskPreset(preset)
      setTaskResumeState({
        githubItemsPreset: preset,
        githubItemsQuery: query
      })
      // Why: a filter change replaces every row's meaning; show the load skeleton so stale rows don't read as if the filter did nothing.
      // Why: a filter that names @me is the panel's "mine" involvement, so the chips must follow
      // the query instead of contradicting it.
      setTaskView(taskViewFromGitHubQuery(preset, query, taskView))
      setTaskPage(0)
      setTasksFiltering(true)
      setTaskRefreshNonce((current) => current + 1)
    },
    [
      activeGithubTaskKind,
      setTaskResumeState,
      taskSearchInput,
      setActiveTaskPreset,
      setTasksFiltering,
      setTaskSearchInput,
      setTaskRefreshNonce,
      setAppliedTaskSearch,
      setTaskView,
      setTaskPage,
      taskView
    ]
  )
  const handleApplyTaskSearch = useCallback((): void => {
    const scoped = scopeGitHubTaskSearch(taskSearchInput, activeGithubTaskKind)
    setTaskSearchInput(scoped)
    setAppliedTaskSearch(scoped)
    setActiveTaskPreset(null)
    setTaskResumeState({
      githubItemsPreset: null,
      githubItemsQuery: scoped
    })
    setTaskView(taskViewFromGitHubQuery(null, scoped, taskView))
    setTaskPage(0)
    setTasksFiltering(true)
    setTaskRefreshNonce((current) => current + 1)
  }, [
    activeGithubTaskKind,
    setTaskResumeState,
    taskSearchInput,
    setTasksFiltering,
    setTaskSearchInput,
    setTaskRefreshNonce,
    setAppliedTaskSearch,
    setActiveTaskPreset,
    setTaskView,
    setTaskPage,
    taskView
  ])
  const handleTaskSearchChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>): void => {
      const next = event.target.value
      setTaskSearchInput(next)
      setActiveTaskPreset(null)
    },
    [setTaskSearchInput, setActiveTaskPreset]
  )
  // Why from the panel view: the chips own state/kind/involvement, so clearing the free text
  // must leave the panel's view intact instead of restoring a stale GitHub preset.
  const handleResetGithubTaskSearch = useCallback((): void => {
    const query = applyTaskViewToGitHubQuery('', taskView)
    setTaskSearchInput(query)
    setAppliedTaskSearch(query)
    setActiveTaskPreset(null)
    setTaskResumeState({
      githubItemsPreset: null,
      githubItemsQuery: query
    })
    setTasksFiltering(true)
    setTaskRefreshNonce((current) => current + 1)
  }, [
    taskView,
    setTaskResumeState,
    setActiveTaskPreset,
    setTasksFiltering,
    setTaskSearchInput,
    setTaskRefreshNonce,
    setAppliedTaskSearch
  ])
  const handleTaskSearchKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>): void => {
      if (event.key === 'Enter') {
        // React SyntheticEvent does not expose isComposing; use nativeEvent.
        if (
          shouldSuppressEnterSubmit(
            {
              isComposing: event.nativeEvent.isComposing,
              shiftKey: event.shiftKey
            },
            false
          )
        ) {
          return
        }
        event.preventDefault()
        handleApplyTaskSearch()
      }
    },
    [handleApplyTaskSearch]
  )
  useEffect(() => {
    if (
      taskSource !== 'github' ||
      githubMode !== 'items' ||
      dialogWorkItem ||
      newIssueOpen ||
      activeModal !== 'none'
    ) {
      return
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      const isMac = navigator.userAgent.includes('Mac')
      const modifierPressed = isMac ? event.metaKey : event.ctrlKey
      if (!modifierPressed || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'f') {
        return
      }
      const input = taskSearchInputRef.current
      if (!input) {
        return
      }
      const target = event.target
      if (
        target instanceof HTMLElement &&
        target !== input &&
        (target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target.isContentEditable)
      ) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      input.focus()
      input.select()
    }
    addAppKeyListener('keydown', onKeyDown)
    return () => removeAppKeyListener('keydown', onKeyDown)
  }, [activeModal, dialogWorkItem, githubMode, newIssueOpen, taskSource, taskSearchInputRef])
  const nextModel = model as typeof model & {
    applyPRFilterChange: typeof applyPRFilterChange
    handleApplyTaskSearch: typeof handleApplyTaskSearch
    handleTaskSearchChange: typeof handleTaskSearchChange
    handleResetGithubTaskSearch: typeof handleResetGithubTaskSearch
    handleTaskSearchKeyDown: typeof handleTaskSearchKeyDown
  }
  nextModel.applyPRFilterChange = applyPRFilterChange
  nextModel.handleApplyTaskSearch = handleApplyTaskSearch
  nextModel.handleTaskSearchChange = handleTaskSearchChange
  nextModel.handleResetGithubTaskSearch = handleResetGithubTaskSearch
  nextModel.handleTaskSearchKeyDown = handleTaskSearchKeyDown
  return nextModel
}
export type TaskPageSearchActionsModel = ReturnType<typeof useTaskPageSearchActions>
