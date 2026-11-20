import type { TaskPageAggregationModel } from './use-task-page-aggregation'
import { cn } from '@/lib/class-names'
import { TaskPageSourceBar } from './SourceBar'
import { AlertCircle } from 'lucide-react'
import { TaskPageGitHubModeControls } from './github/listing/ModeControls'
import { TaskPageProviderFilters } from './ProviderFilters'
import { TaskSourceFilter } from './aggregate/TaskSourceFilter'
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
      <section className="flex flex-col gap-2">
        <div className="flex flex-col gap-2">
          <TaskPageSourceBar model={model} />

          {/* Why visibleTaskProviders: a source hidden under Integrations is not loaded,
              so offering it here would promise rows the panel never fetches. */}
          <TaskSourceFilter
            selected={taskSourceFilter}
            available={visibleTaskProviders}
            onChange={setTaskSourceFilter}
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

          <TaskPageGitHubModeControls model={model} />

          <TaskPageProviderFilters model={model} />
        </div>
      </section>
    </div>
  )
}
