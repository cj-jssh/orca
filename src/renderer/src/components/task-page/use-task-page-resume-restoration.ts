import type { TaskPageDetailRoutingModel } from './use-task-page-detail-routing'
import { useEffect } from 'react'
import { resolveVisibleTaskProvider } from '../../../../shared/work-items/task-providers'
import {
  normalizeGitHubTaskPreset,
  taskViewFromGitHubQuery
} from '../../../../shared/work-items/task-github-search'
import { getTaskPresetQuery } from '../../../../shared/work-items/task-preset-query'
export function useTaskPageResumeRestoration(model: TaskPageDetailRoutingModel) {
  const {
    settings,
    persistedUIReady,
    taskResumeState,
    pageData,
    resolvedInitialSelection,
    setRepoSelection,
    visibleTaskProviders,
    setTaskSource,
    taskResumeAppliedRef,
    setTaskResumeApplied,
    setTaskView,
    setGithubMode,
    setTaskSearchInput,
    setAppliedTaskSearch,
    setActiveTaskPreset
  } = model
  useEffect(() => {
    if (taskResumeAppliedRef.current || !persistedUIReady || !settings) {
      return
    }
    setTaskSource(
      resolveVisibleTaskProvider(
        pageData.taskSource ?? settings.defaultTaskSource,
        visibleTaskProviders
      )
    )
    setRepoSelection(resolvedInitialSelection)
    // Why always items: Projects is a separate surface, not a task source, so a profile that
    // left it selected must not make the panel open on something other than the merged list.
    setGithubMode('items')
    const preset = taskResumeState?.githubItemsPreset
    const restoredPreset =
      preset === null ? null : normalizeGitHubTaskPreset(preset ?? settings.defaultTaskViewPreset)
    const query =
      preset === null
        ? (taskResumeState?.githubItemsQuery ?? '')
        : getTaskPresetQuery(restoredPreset ?? 'issues')
    setTaskSearchInput(query)
    setAppliedTaskSearch(query)
    setActiveTaskPreset(restoredPreset)
    // Why from the query: the saved query already says which state/kind/involvement was open, so
    // deriving the view from it keeps the chips and the rows describing the same thing on restore.
    setTaskView(taskViewFromGitHubQuery(restoredPreset, query))

    // Restore async-hydrated context once so later source/filter choices remain local.
    taskResumeAppliedRef.current = true
    setTaskResumeApplied(true)
  }, [
    persistedUIReady,
    settings,
    pageData.taskSource,
    resolvedInitialSelection,
    taskResumeState,
    visibleTaskProviders,
    setTaskSearchInput,
    setActiveTaskPreset,
    taskResumeAppliedRef,
    setAppliedTaskSearch,
    setTaskSource,
    setRepoSelection,
    setGithubMode,
    setTaskView,
    setTaskResumeApplied
  ])
  return model
}
export type TaskPageResumeRestorationModel = ReturnType<typeof useTaskPageResumeRestoration>
