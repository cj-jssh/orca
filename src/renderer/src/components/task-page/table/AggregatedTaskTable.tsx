import React from 'react'
import type { TaskProvider } from '../../../../../shared/work-items/task-providers'
import type { TaskRow } from '../../../../../shared/work-items/task-row'
import type { TaskView } from '../../../../../shared/work-items/task-view-state'
import { TaskTable, type TaskColumnCells } from './TaskTable'

/**
 * One source's cells, keyed by provider. The panel composes them per row, so a merged
 * table can show a GitHub PR and a GitLab issue side by side without knowing what
 * either one is.
 */
export type TaskProviderCells = Partial<Record<TaskProvider, TaskColumnCells>>

export type AggregatedTaskTableProps = {
  rows: readonly TaskRow[]
  cells: TaskProviderCells
  view: TaskView
  loading?: boolean
  error?: string | null
  banners?: React.ReactNode
  emptyTitle?: string
  emptyDescription?: string
  onRowActivate?: (row: TaskRow) => void
  scrollRef?: React.Ref<HTMLDivElement>
  onScroll?: React.UIEventHandler<HTMLDivElement>
}

/**
 * The merged task table: one table over every linked source.
 *
 * Rows from different providers share the column set for the view's kind, so the header
 * is the same whether a row came from GitHub, GitLab or CNB. Each row is rendered with
 * its own provider's cells, which is the only place the provider name matters.
 */
export function AggregatedTaskTable({
  rows,
  cells,
  view,
  loading = false,
  error = null,
  banners,
  emptyTitle,
  emptyDescription,
  onRowActivate,
  scrollRef,
  onScroll
}: AggregatedTaskTableProps): React.JSX.Element {
  // Why per row: a merged list mixes providers, so the cells are chosen by the row's own
  // provider rather than by the panel's current tab.
  const perRowCells = React.useMemo<TaskColumnCells>(() => {
    const merged: TaskColumnCells = {}
    const columnIds = new Set<string>()
    for (const providerCells of Object.values(cells)) {
      for (const columnId of Object.keys(providerCells ?? {})) {
        columnIds.add(columnId)
      }
    }
    for (const columnId of columnIds) {
      merged[columnId as keyof TaskColumnCells] = (row, context) => {
        const providerCells = cells[row.provider as TaskProvider]
        const cell = providerCells?.[columnId as keyof TaskColumnCells]
        return cell ? cell(row, context) : null
      }
    }
    return merged
  }, [cells])

  return (
    <TaskTable
      kind={view.kind === 'change' ? 'change' : 'issue'}
      rows={rows}
      cells={perRowCells}
      context={{ repoLabel: null, stale: false }}
      loading={loading}
      error={error}
      banners={banners}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
      onRowActivate={onRowActivate}
      scrollRef={scrollRef}
      onScroll={onScroll}
    />
  )
}
