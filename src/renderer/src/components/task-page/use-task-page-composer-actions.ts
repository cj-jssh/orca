import type { TaskPageGlobalEffectsModel } from './use-task-page-global-effects'
import { shouldHideTaskPageListChrome } from './task-page-list-chrome-visibility'
/** Where the active provider's detail surface replaces the list chrome. */
export function useTaskPageComposerActions(model: TaskPageGlobalEffectsModel) {
  const { pageData } = model
  const taskPageListChromeHidden = shouldHideTaskPageListChrome({
    hasItemDetail: Boolean(pageData.openTaskItemDetail)
  })
  const nextModel = model as typeof model & {
    taskPageListChromeHidden: typeof taskPageListChromeHidden
  }
  nextModel.taskPageListChromeHidden = taskPageListChromeHidden
  return nextModel
}
export type TaskPageComposerActionsModel = ReturnType<typeof useTaskPageComposerActions>
