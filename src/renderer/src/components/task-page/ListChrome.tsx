import React from 'react'
import { cn } from '@/lib/class-names'
import { AlertCircle } from 'lucide-react'
import { TaskPageProviderFilters, TaskPagePanelActions } from './ProviderFilters'
import { TaskSourceFilter } from './aggregate/TaskSourceFilter'
import { TaskProjectPicker } from './TaskProjectPicker'
import type { TaskPageAggregationModel } from './use-task-page-aggregation'

/**
 * The panel's chrome above the list.
 *
 * One row answers "what am I looking at" and what to do about it: which sources contribute
 * rows, the state, kind and involvement every source is asked for, and — pinned right — the
 * creator and the refresh. There is no header box and no close button: the panel is a
 * top-level view, left the same way as any other.
 */
export function TaskPageListChrome({
  model
}: {
  model: TaskPageAggregationModel
}): React.JSX.Element | null {
  const {
    taskSourceAvailabilityNotice,
    taskPageListChromeHidden,
    taskSourceFilter,
    setTaskSourceFilter,
    visibleTaskProviders
  } = model
  return (
    <div className={cn('flex-none flex flex-col gap-2', taskPageListChromeHidden && 'hidden')}>
      <div
        className="flex min-w-0 flex-wrap items-center gap-2"
        data-contextual-tour-target="tasks-source-filters"
      >
        {/* Why visibleTaskProviders: a source hidden under Integrations is not loaded,
            so offering it here would promise rows the panel never fetches. */}
        <TaskSourceFilter
          selected={taskSourceFilter}
          available={visibleTaskProviders}
          onChange={setTaskSourceFilter}
        />
        <TaskProjectPicker model={model} />
        <TaskPageProviderFilters model={model} />
        {/* Why a spacer: the actions read as row furniture, pinned right while the
            filters read left-to-right. flex-wrap drops them to a second line on narrow
            panels instead of squeezing the chips. */}
        <div className="min-w-0 flex-1" />
        <TaskPagePanelActions model={model} />
      </div>

      {taskSourceAvailabilityNotice ? (
        <div
          role="status"
          className="flex max-w-3xl items-center gap-2 rounded-md border border-border/60 bg-muted/30 px-3 py-2 text-xs text-muted-foreground"
          title={taskSourceAvailabilityNotice.title}
        >
          <AlertCircle className="size-3.5 flex-none" />
          <span className="min-w-0 truncate">{taskSourceAvailabilityNotice.label}</span>
        </div>
      ) : null}
    </div>
  )
}
