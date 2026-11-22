import type { TaskPageAggregationModel } from './use-task-page-aggregation'
import { TaskPageFrame } from './Frame'
import { TaskPageNewIssueDialog } from './new-issue-dialog'
export function TaskPageSurface({ model }: { model: TaskPageAggregationModel }): React.JSX.Element {
  return (
    <div className="relative flex h-full min-h-0 flex-1 overflow-hidden bg-background text-foreground">
      <TaskPageFrame model={model} />

      {/* The panel's one creator; it routes the issue to the source the chosen repo's remote answers. */}
      <TaskPageNewIssueDialog model={model} />
    </div>
  )
}
