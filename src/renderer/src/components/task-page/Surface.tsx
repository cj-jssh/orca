import type { TaskPageAggregationModel } from './use-task-page-aggregation'
import { TaskPageFrame } from './Frame'
import { TaskPageGitHubIssueDialog } from './github/issue-creation/IssueDialog'
import { TaskPageGitLabDialog } from './gitlab/Dialog'
import { TaskPageCnbIssueDialog } from './cnb/IssueDialog'
import { TaskItemDetailPanel } from '../task-item-detail/TaskItemDetailPanel'
export function TaskPageSurface({ model }: { model: TaskPageAggregationModel }): React.JSX.Element {
  const detailRef = model.pageData.openTaskItemDetail ?? null
  return (
    <div className="relative flex h-full min-h-0 flex-1 overflow-hidden bg-background text-foreground">
      <TaskPageFrame model={model} />

      <TaskPageGitHubIssueDialog model={model} />

      <TaskPageGitLabDialog model={model} />

      <TaskPageCnbIssueDialog model={model} />

      {/* Why one panel for every source: each host supplies an adapter, so a new source adds
          no page here. */}
      <TaskItemDetailPanel
        target={detailRef}
        onClose={model.closeTaskDetailPage}
        {...(detailRef
          ? { onCreateWorkspace: () => model.handleUseTaskItemDetailRef(detailRef) }
          : {})}
      />
    </div>
  )
}
