import type { TaskPageCnbActionsModel } from './cnb/use-task-page-cnb-actions'
import { TaskPageFrame } from './Frame'
import { TaskPageGitHubIssueDialog } from './github/issue-creation/IssueDialog'
import { TaskPageGitLabDialog } from './gitlab/Dialog'
import { TaskPageCnbIssueDialog } from './cnb/IssueDialog'
export function TaskPageSurface({ model }: { model: TaskPageCnbActionsModel }): React.JSX.Element {
  return (
    <div className="relative flex h-full min-h-0 flex-1 overflow-hidden bg-background text-foreground">
      <TaskPageFrame model={model} />

      <TaskPageGitHubIssueDialog model={model} />

      <TaskPageGitLabDialog model={model} />

      <TaskPageCnbIssueDialog model={model} />
    </div>
  )
}
