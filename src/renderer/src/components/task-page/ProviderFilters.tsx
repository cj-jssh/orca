import type { TaskPageCnbActionsModel } from './cnb/use-task-page-cnb-actions'
import { TaskPageGitHubFilters } from './github/listing/Filters'
import { TaskPageGitLabFilters } from './gitlab/Filters'
import { TaskPageCnbFilters } from './cnb/Filters'
export function TaskPageProviderFilters({
  model
}: {
  model: TaskPageCnbActionsModel
}): React.JSX.Element | null {
  const { taskSource, githubMode } = model
  return taskSource === 'github' && githubMode === 'items' ? (
    // Join the filter chrome to the table shell below.
    <TaskPageGitHubFilters model={model} />
  ) : taskSource === 'gitlab' ? (
    <TaskPageGitLabFilters model={model} />
  ) : taskSource === 'cnb' ? (
    <TaskPageCnbFilters model={model} />
  ) : null
}
