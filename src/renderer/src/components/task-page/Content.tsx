import type { TaskPageAggregationModel } from './use-task-page-aggregation'
import '../github-item-dialog/load-item-details/work-item-details-cache'
import PullRequestPage from '@/components/pull-request-page/page/surface'
import GitHubItemDialog from '@/components/github-item-dialog/open-dialog/github-item-dialog'
import { useTranslate } from '@/i18n/use-translate'
import ProjectViewWrapper from '@/components/github-project/ProjectViewWrapper'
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
  const t = useTranslate()
  const {
    repoSelection,
    githubMode,
    linkedTaskProviders,
    dialogInitialTab,
    dialogWorkItem,
    dialogRepoPath,
    dialogSourceContext,
    accountBackedTaskSourceHostId,
    setDialogWorkItem,
    handleDialogReviewRequestsChange,
    closeTaskDetailPage,
    handleUseWorkItem
  } = model
  // Why: the merged list only earns its keep when there is more than one source to merge;
  // a single linked source keeps its own list, which owns paging, retry and its banners.
  const mergedView = linkedTaskProviders.length > 1
  // Why not taskSource: the panel loads every configured source, so with exactly one linked the
  // row set is that source — whatever source the sidebar last selected.
  const onlyProvider = linkedTaskProviders.length === 1 ? linkedTaskProviders[0] : null
  const openDetailRef = model.pageData.openTaskItemDetail ?? null
  // Why the dialog row decides, not taskSource: the merged list mixes providers, so a GitHub
  // row must open the GitHub surface even while another source is the active tab.
  return dialogWorkItem ? (
    dialogWorkItem.type === 'pr' ? (
      <PullRequestPage
        workItem={dialogWorkItem}
        initialTab={dialogInitialTab}
        repoPath={dialogRepoPath}
        repoId={dialogWorkItem.repoId}
        sourceContext={dialogSourceContext}
        backLabel={t('auto.components.TaskPage.backToPullRequests', 'Pull requests')}
        onUse={(item) => {
          setDialogWorkItem(null)
          handleUseWorkItem(item)
        }}
        onReviewRequestsChange={handleDialogReviewRequestsChange}
        onClose={closeTaskDetailPage}
      />
    ) : (
      <GitHubItemDialog
        workItem={dialogWorkItem}
        initialTab={dialogInitialTab}
        repoPath={dialogRepoPath}
        repoId={dialogWorkItem.repoId}
        sourceContext={dialogSourceContext}
        backLabel={t('auto.components.TaskPage.backToGitHubList', 'GitHub list')}
        onUse={(item) => {
          setDialogWorkItem(null)
          handleUseWorkItem(item)
        }}
        onReviewRequestsChange={handleDialogReviewRequestsChange}
        onClose={closeTaskDetailPage}
      />
    )
  ) : openDetailRef ? (
    /* Why here and not an overlay: the detail page replaces the list, like GitHub's own page. */
    <TaskItemDetailPage
      target={openDetailRef}
      onClose={closeTaskDetailPage}
      onCreateWorkspace={() => model.handleUseTaskItemDetailRef(openDetailRef)}
      {...(openDetailRef.provider === 'github'
        ? { onReviewRequestsChange: handleDialogReviewRequestsChange }
        : {})}
    />
  ) : githubMode === 'project' && linkedTaskProviders.includes('github') ? (
    <div className="mt-3 flex min-h-0 min-w-0 max-h-full flex-col overflow-hidden rounded-md border border-border/50 bg-muted/50 shadow-sm">
      <ProjectViewWrapper
        selectedRepoIds={repoSelection}
        sourceHostId={accountBackedTaskSourceHostId}
      />
    </div>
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
