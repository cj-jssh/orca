import React from 'react'
import { cn } from '@/lib/class-names'
import { AlertCircle } from 'lucide-react'
import { TaskPageGitHubModeControls } from './github/listing/ModeControls'
import { TaskPageProviderFilters } from './ProviderFilters'
import { TaskSourceFilter } from './aggregate/TaskSourceFilter'
import { TaskPageSourceFilterRow } from './SourceBar'

/**
 * The panel's chrome above the list.
 *
 * The source filter leads the row that already carries the view chips, because narrowing sources
 * and narrowing state/kind are the same kind of choice. There is no close button and no separate
 * header box: the panel is a top-level view, so it is left the same way any other view is.
 */
export function TaskPageListChrome({
  model
}: {
  model: ReturnType<typeof import('./use-task-page-aggregation').useTaskPageAggregation>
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
      <section className="flex flex-col gap-2">
        <div className="flex flex-col gap-2">
          <TaskPageSourceFilterRow
            leading={
              /* Why visibleTaskProviders: a source hidden under Integrations is not loaded,
                 so offering it here would promise rows the panel never fetches. */
              <TaskSourceFilter
                selected={taskSourceFilter}
                available={visibleTaskProviders}
                onChange={setTaskSourceFilter}
              />
            }
            trailing={<TaskPageGitHubModeControls model={model} />}
          />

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

          <TaskPageProviderFilters model={model} />
        </div>
      </section>
    </div>
  )
}
