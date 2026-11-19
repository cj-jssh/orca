import type { TaskPageCnbActionsModel } from './cnb/use-task-page-cnb-actions'
import { TaskPageGitHubFilters } from './github/listing/Filters'
import { TaskPageGitLabFilters } from './gitlab/Filters'
import { TaskPageCnbFilters } from './cnb/Filters'
export function TaskPageProviderFilters({
  model
}: {
  model: TaskPageCnbActionsModel
}): React.JSX.Element | null {
  const { taskSource, taskView, githubMode } = model
  // Why the view and not the provider name: a provider's filter set follows the view it is showing.
  if (taskSource === 'github') {
    return githubMode === 'items' && taskView.kind === 'issue' ? (
      // Join the filter chrome to the table shell below.
      <TaskPageGitHubFilters model={model} />
    ) : null
  }
  return taskSource === 'gitlab' ? (
    <TaskPageGitLabFilters model={model} />
  ) : (
    <TaskPageCnbFilters model={model} />
  )
}
