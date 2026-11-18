import type { TaskPageResumeRestorationModel } from './use-task-page-resume-restoration'
import { useTaskPageGitLabLoading } from './gitlab/use-task-page-gitlab-loading'
import { useTaskPageCnbLoading } from './cnb/use-task-page-cnb-loading'
/** Each repo-backed provider owns its list loader; the page composes them in one stage. */
export function useTaskPageProviderMetadata(model: TaskPageResumeRestorationModel) {
  return useTaskPageCnbLoading(useTaskPageGitLabLoading(model))
}
export type TaskPageProviderMetadataModel = ReturnType<typeof useTaskPageProviderMetadata>
