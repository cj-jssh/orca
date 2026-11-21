import type { TaskProvider } from '../../../../shared/work-items/task-providers'

export type TaskPageListChromeVisibilityState = {
  taskSource: TaskProvider
  hasGitHubDetail: boolean
  hasGitLabDetail: boolean
  /** A row open on the neutral detail surface, whichever source it came from. */
  hasItemDetail: boolean
}

export function shouldHideTaskPageListChrome({
  hasGitHubDetail,
  hasGitLabDetail,
  hasItemDetail
}: TaskPageListChromeVisibilityState): boolean {
  // Why any surface: whichever detail is showing replaces the list, so the chrome that
  // describes the list must go with it — and only one surface can be open at a time.
  return hasGitHubDetail || hasGitLabDetail || hasItemDetail
}
