import type { TaskPageCnbActionsModel } from './use-task-page-cnb-actions'
import { useMemo } from 'react'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { TaskTable } from '../table/TaskTable'
import { useCnbTaskCells } from '../table/simple-provider-task-cells'
import { cnbIssueToTaskRow } from '../../../lib/work-items/task-row-gitlab-cnb'
import { buildCnbTaskItemDetailRef } from '../task-page-source-context'
import { findWorkItemWorkspaceAttachment } from '../../../lib/work-items/work-item-workspace-attachment'
import { getWorktreeAttachmentLabel } from '@/lib/workspace/display/worktree-attachment-label'
export function TaskPageCnbItemList({
  model
}: {
  model: TaskPageCnbActionsModel
}): React.JSX.Element | null {
  const t = useTranslate()
  const {
    cnbItems,
    cnbLoading,
    cnbError,
    cnbEmptyState,
    handleUseCnbIssue,
    repos,
    allWorktrees,
    openTaskItemDetailPage
  } = model

  const rows = useMemo(() => cnbItems.map(cnbIssueToTaskRow), [cnbItems])
  // Why keyed on the row's own id: the shared table hands back the normalized row, not the provider item.
  const itemByRowId = useMemo(
    () => new Map(cnbItems.map((item) => [cnbIssueToTaskRow(item).id, item])),
    [cnbItems]
  )
  const cells = useCnbTaskCells({
    onUse: (item) => handleUseCnbIssue(item),
    byId: itemByRowId,
    disabledHint: t(
      'auto.components.TaskPage.cnbStartWorkspaceUnlinked',
      'Add this repository to Orca to start a workspace'
    ),
    attachedLabel: (item) => {
      const attached = findWorkItemWorkspaceAttachment(
        allWorktrees,
        'cnb',
        item.repoId,
        item.number
      )
      return attached ? getWorktreeAttachmentLabel(attached) : null
    }
  })

  return (
    <TaskTable
      kind="issue"
      rows={rows}
      cells={cells}
      context={{ repoLabel: null, stale: false }}
      loading={cnbLoading}
      error={cnbError}
      emptyTitle={cnbEmptyState.title}
      emptyDescription={cnbEmptyState.description}
      onRowActivate={(row) => {
        const item = itemByRowId.get(row.id)
        const detailRef = item
          ? buildCnbTaskItemDetailRef({
              number: item.number,
              repoId: item.repoId,
              repoPath: item.repoPath,
              repo: repos.find((repo) => repo.id === item.repoId) ?? null
            })
          : null
        if (detailRef) {
          openTaskItemDetailPage(detailRef)
          return
        }
        useAppStore.getState().recordFeatureInteraction('cnb-tasks')
        openAppHttpLink(row.url)
      }}
    />
  )
}
