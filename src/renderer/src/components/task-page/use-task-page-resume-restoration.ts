import type { TaskPageDetailRoutingModel } from './use-task-page-detail-routing'
import { useEffect } from 'react'
import { resolveVisibleTaskProvider } from '../../../../shared/work-items/task-providers'
import { normalizeGitHubTaskPreset } from '../../../../shared/work-items/task-github-search'
import { getTaskPresetQuery } from '../../../../shared/work-items/task-preset-query'
import { taskViewFromLegacyState } from '../../../../shared/work-items/task-view-legacy-state'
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
    // Why the shared view: the saved mode is one axis of a view the panel now dispatches on.
    setTaskView(taskViewFromLegacyState('github', { githubMode: taskResumeState?.githubMode }))
    const nextGithubMode = taskResumeState?.githubMode ?? 'items'
    setGithubMode(nextGithubMode)
    const preset = taskResumeState?.githubItemsPreset
    if (preset === null) {
      const query = taskResumeState?.githubItemsQuery ?? ''
      setTaskSearchInput(query)
      setAppliedTaskSearch(query)
      setActiveTaskPreset(null)
    } else {
      const presetId = normalizeGitHubTaskPreset(preset ?? settings.defaultTaskViewPreset)
      const query = getTaskPresetQuery(presetId)
      setTaskSearchInput(query)
      setAppliedTaskSearch(query)
      setActiveTaskPreset(presetId)
    }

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
