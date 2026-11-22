export type TaskPageListChromeVisibilityState = {
  /** A row open on the shared detail page replaces the list. */
  hasItemDetail: boolean
}

export function shouldHideTaskPageListChrome({
  hasItemDetail
}: TaskPageListChromeVisibilityState): boolean {
  return hasItemDetail
}
