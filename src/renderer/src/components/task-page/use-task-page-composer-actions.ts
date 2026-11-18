import type { TaskPageGlobalEffectsModel } from './use-task-page-global-effects'
import { shouldHideTaskPageListChrome } from './task-page-list-chrome-visibility'
/** Where the active provider's detail surface replaces the list chrome. */
export function useTaskPageComposerActions(model: TaskPageGlobalEffectsModel) {
  const { taskSource, dialogWorkItem, gitlabDialogItem } = model
  const taskPageListChromeHidden = shouldHideTaskPageListChrome({
    taskSource,
    hasGitHubDetail: Boolean(dialogWorkItem),
    hasGitLabDetail: Boolean(gitlabDialogItem)
  })
  const nextModel = model as typeof model & {
    taskPageListChromeHidden: typeof taskPageListChromeHidden
  }
  nextModel.taskPageListChromeHidden = taskPageListChromeHidden
  return nextModel
}
export type TaskPageComposerActionsModel = ReturnType<typeof useTaskPageComposerActions>
