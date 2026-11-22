import type { TaskPageAggregationModel } from './use-task-page-aggregation'
import { TaskPageGitHubList } from './github/listing/List'
import { TaskPageGitLabItemList } from './gitlab/ItemList'
import { TaskPageCnbItemList } from './cnb/ItemList'
import { TaskPageAggregatedList } from './aggregate/TaskPageAggregatedList'
import { TaskItemDetailPage } from '../task-item-detail/TaskItemDetailPage'
export function TaskPageContent({
  model
}: {
  model: TaskPageAggregationModel
}): React.JSX.Element | null {
  const { linkedTaskProviders } = model
  // Why: the merged list only earns its keep when there is more than one source to merge;
  // a single linked source keeps its own list, which owns paging, retry and its banners.
  const mergedView = linkedTaskProviders.length > 1
  // Why not taskSource: the panel loads every configured source, so with exactly one linked the
  // row set is that source — whatever source the sidebar last selected.
  const onlyProvider = linkedTaskProviders.length === 1 ? linkedTaskProviders[0] : null
  const openDetailRef = model.pageData.openTaskItemDetail ?? null
  return openDetailRef ? (
    /* Why here and not an overlay: the detail page replaces the list, like GitHub's own page. */
    <TaskItemDetailPage
      target={openDetailRef}
      onClose={model.closeTaskDetailPage}
      onCreateWorkspace={() => model.handleUseTaskItemDetailRef(openDetailRef)}
      {...(openDetailRef.provider === 'github'
        ? { onReviewRequestsChange: model.handleDialogReviewRequestsChange }
        : {})}
    />
  ) : mergedView ? (
    /* Why: with more than one source linked the panel is a merged list, not a source switch. */
    <TaskPageAggregatedList model={model} />
  ) : onlyProvider === 'github' ? (
    // Join the table shell to the filter chrome without a doubled seam.
    <TaskPageGitHubList model={model} />
  ) : onlyProvider === 'gitlab' ? (
    <TaskPageGitLabItemList model={model} />
  ) : (
    <TaskPageCnbItemList model={model} />
  )
}
