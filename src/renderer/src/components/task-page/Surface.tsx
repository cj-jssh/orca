import type { TaskPageAggregationModel } from './use-task-page-aggregation'
import { TaskPageFrame } from './Frame'
import { TaskPageGitHubIssueDialog } from './github/issue-creation/IssueDialog'
import { TaskPageGitLabDialog } from './gitlab/Dialog'
import { TaskPageCnbIssueDialog } from './cnb/IssueDialog'
import { TaskPageNewIssueDialog } from './new-issue-dialog'
export function TaskPageSurface({ model }: { model: TaskPageAggregationModel }): React.JSX.Element {
  return (
    <div className="relative flex h-full min-h-0 flex-1 overflow-hidden bg-background text-foreground">
      <TaskPageFrame model={model} />

      <TaskPageGitHubIssueDialog model={model} />

      <TaskPageGitLabDialog model={model} />

      <TaskPageCnbIssueDialog model={model} />

      {/* The panel's one creator; the per-source dialogs stay mounted for saved-draft replay. */}
      <TaskPageNewIssueDialog model={model} />
    </div>
  )
}
