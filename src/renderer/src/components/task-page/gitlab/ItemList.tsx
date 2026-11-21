import type { TaskPageComposerActionsModel } from '../use-task-page-composer-actions'
import { useMemo } from 'react'
import { TaskTable } from '../table/TaskTable'
import { useGitLabTaskCells } from '../table/simple-provider-task-cells'
import { gitLabWorkItemToTaskRow } from '../../../lib/work-items/task-row-gitlab-cnb'
import { buildGitLabTaskItemDetailRef } from '../task-page-source-context'
import { supportsTaskItemDetail } from '../../../lib/work-items/task-item-detail/task-item-detail-adapters'

export function TaskPageGitLabItemList({
  model
}: {
  model: TaskPageComposerActionsModel
}): React.JSX.Element | null {
  const {
    gitlabLoading,
    gitlabError,
    gitlabEmptyState,
    displayedGitLabItems,
    openGitLabDetailPage,
    openTaskItemDetailPage,
    repos,
    handleUseGitLabItem,
    taskView
  } = model

  const rows = useMemo(
    () => displayedGitLabItems.map(gitLabWorkItemToTaskRow),
    [displayedGitLabItems]
  )
  // Why keyed on the row's own id: the shared table hands back the normalized row, not the provider item.
  const itemByRowId = useMemo(
    () => new Map(displayedGitLabItems.map((item) => [gitLabWorkItemToTaskRow(item).id, item])),
    [displayedGitLabItems]
  )
  const cells = useGitLabTaskCells({ onUse: handleUseGitLabItem, byId: itemByRowId })

  return (
    <TaskTable
      kind={taskView.kind === 'change' ? 'change' : 'issue'}
      rows={rows}
      cells={cells}
      context={{ repoLabel: null, stale: false }}
      loading={gitlabLoading}
      error={gitlabError}
      emptyTitle={gitlabEmptyState.title}
      emptyDescription={gitlabEmptyState.description}
      onRowActivate={(row) => {
        const item = itemByRowId.get(row.id)
        if (!item) {
          return
        }
        const detailRef = buildGitLabTaskItemDetailRef(item, repos)
        if (detailRef && supportsTaskItemDetail(detailRef)) {
          openTaskItemDetailPage(detailRef)
          return
        }
        openGitLabDetailPage(item)
      }}
    />
  )
}
