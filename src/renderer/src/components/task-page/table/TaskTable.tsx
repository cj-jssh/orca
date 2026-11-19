import React from 'react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import {
  getTaskColumnGrid,
  getTaskColumns,
  type TaskColumnId,
  type TaskRow,
  type TaskRowContext,
  type TaskRowKind
} from '../../../../../shared/work-items/task-row'

/**
 * What a provider supplies: one renderer per column it can fill. A column the provider
 * has no meaningful value for renders the shared empty cell, so every row of a kind
 * keeps the same geometry and the header cannot drift from the body.
 */
export type TaskColumnCells = Partial<Record<TaskColumnId, (row: TaskRow, ctx: TaskRowContext) => React.ReactNode>>

export type TaskTableProps = {
  kind: TaskRowKind
  rows: readonly TaskRow[]
  cells: TaskColumnCells
  context: TaskRowContext
  /** Header labels per column; the shared table owns the order, providers own the wording. */
  headerLabels?: Partial<Record<TaskColumnId, string>>
  loading?: boolean
  error?: string | null
  /**
   * Provider-owned banners above the rows: per-source failures, retries, outages. They
   * are fetch-pipeline concerns, so the provider renders them and the table only
   * decides where they sit.
   */
  banners?: React.ReactNode
  emptyTitle?: string
  emptyDescription?: string
  onRowActivate?: (row: TaskRow) => void
  /** Scroll container props, so a provider can attach its own restore behaviour. */
  scrollRef?: React.Ref<HTMLDivElement>
  onScroll?: React.UIEventHandler<HTMLDivElement>
}

const DEFAULT_HEADER_KEYS: Record<TaskColumnId, [string, string]> = {
  id: ['auto.components.TaskPage.eb10c32872', 'ID'],
  title: ['auto.components.TaskPage.5eccb3c841', 'Title / Context'],
  state: ['auto.components.TaskPage.154b0fa623', 'Status'],
  assignee: ['auto.components.TaskPage.8aba10579d', 'Assignees'],
  review: ['auto.components.TaskPage.f6fa3c97d0', 'Reviewers'],
  checks: ['auto.components.TaskPage.a7396b05c6', 'Checks'],
  merge: ['auto.components.TaskPage.443f7dd928', 'Merge'],
  updated: ['auto.components.TaskPage.f362667d55', 'Updated'],
  actions: ['', '']
}

const EMPTY_CELL = <span aria-hidden="true" />

function emptyCellFor(columnId: TaskColumnId): React.ReactNode {
  // Why: an empty actions cell must stay empty; the others keep a placeholder so rows align.
  return columnId === 'actions' ? null : EMPTY_CELL
}

/** One row. The row is a div with role="button" because its cells may nest their own buttons. */
function TaskTableRow({
  row,
  columns,
  cells,
  context,
  gridClass,
  onActivate
}: {
  row: TaskRow
  columns: readonly TaskColumnId[]
  cells: TaskColumnCells
  context: TaskRowContext
  gridClass: string
  onActivate?: (row: TaskRow) => void
}): React.JSX.Element {
  return (
    <div
      role={onActivate ? 'button' : undefined}
      tabIndex={onActivate ? 0 : undefined}
      onClick={onActivate ? () => onActivate(row) : undefined}
      onKeyDown={
        onActivate
          ? (event) => {
              if (event.target !== event.currentTarget) {
                return
              }
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onActivate(row)
              }
            }
          : undefined
      }
      className={cn(
        'grid min-h-12 gap-3 px-3 py-2.5 text-left',
        onActivate && 'cursor-pointer hover:bg-muted/50',
        gridClass
      )}
    >
      {columns.map((columnId) => (
        <div key={columnId} className="flex min-w-0 items-center">
          {cells[columnId]?.(row, context) ?? emptyCellFor(columnId)}
        </div>
      ))}
    </div>
  )
}

/** Shimmer rows filling a typical viewport, so results do not jump the height. */
function TaskTableSkeleton({
  columns,
  gridClass
}: {
  columns: readonly TaskColumnId[]
  gridClass: string
}): React.JSX.Element {
  return (
    <div className="divide-y divide-border/40">
      {Array.from({ length: 12 }).map((_, index) => (
        <div key={index} className={cn('grid min-h-12 gap-3 px-3 py-2.5', gridClass)}>
          {columns.map((columnId) => (
            <div key={columnId} className="flex items-center">
              <div
                className={cn(
                  'animate-pulse rounded bg-muted/60',
                  columnId === 'title' ? 'h-3.5 w-3/5' : 'h-4 w-16'
                )}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

/**
 * The shared task table. It owns what every source's list already did identically:
 * the header, row geometry, skeleton rows, the empty state, the error row, and row
 * activation. A provider supplies only its cells.
 */
export function TaskTable({
  kind,
  rows,
  cells,
  context,
  headerLabels,
  loading = false,
  error = null,
  banners,
  emptyTitle,
  emptyDescription,
  onRowActivate,
  scrollRef,
  onScroll
}: TaskTableProps): React.JSX.Element {
  const t = useTranslate()
  const columns = getTaskColumns(kind)
  const gridClass = getTaskColumnGrid(kind)

  return (
    <div className="flex min-h-0 min-w-0 max-h-full flex-col overflow-hidden rounded-md rounded-t-none border border-t-0 border-border/50 bg-background shadow-sm">
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="min-h-0 flex-initial overflow-auto scrollbar-sleek scrollbar-sleek-lg"
        style={{ scrollbarGutter: 'stable' }}
      >
        <div
          className={cn(
            'sticky top-0 z-40 grid h-8 gap-3 border-b border-border/50 px-3 text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground [&>span]:flex [&>span]:items-center',
            '[background:color-mix(in_srgb,var(--muted)_25%,var(--background))]',
            gridClass
          )}
        >
          {columns.map((columnId) => {
            const [key, fallback] = DEFAULT_HEADER_KEYS[columnId]
            const label = headerLabels?.[columnId] ?? (key ? t(key, fallback) : '')
            return (
              <span key={columnId} className="min-w-0 truncate">
                {label}
              </span>
            )
          })}
        </div>

        {banners}

        {error ? (
          <div role="alert" className="border-b border-border px-4 py-4 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        {loading && rows.length === 0 ? (
          <TaskTableSkeleton columns={columns} gridClass={gridClass} />
        ) : null}

        {!loading && rows.length === 0 && !error ? (
          <div className="px-4 py-12 text-center">
            <p className="text-base font-medium text-foreground">{emptyTitle}</p>
            <p className="mt-2 text-sm text-muted-foreground">{emptyDescription}</p>
          </div>
        ) : null}

        {rows.length > 0 ? (
          <div className="divide-y divide-border/40">
            {rows.map((row) => (
              <TaskTableRow
                key={row.id}
                row={row}
                columns={columns}
                cells={cells}
                context={context}
                gridClass={gridClass}
                onActivate={onRowActivate}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}
