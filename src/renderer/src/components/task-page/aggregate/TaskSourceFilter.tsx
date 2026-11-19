import React from 'react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { TASK_PROVIDERS, type TaskProvider } from '../../../../../shared/work-items/task-providers'
import { getTaskProviderDescriptor } from '../../../../../shared/work-items/task-provider-descriptor'

export type TaskSourceFilterProps = {
  /** Providers the person narrowed to. Empty means every linked source. */
  selected: readonly TaskProvider[]
  /** Providers that actually have a linked account, so an unlinked one is not offered. */
  available: readonly TaskProvider[]
  onChange: (next: TaskProvider[]) => void
}

/**
 * The source filter beside the search box.
 *
 * Selecting none means "every linked source": each provider translates the same query
 * into its own syntax. Selecting some narrows the merged list to just those, which is
 * what makes a cross-source search readable when the person knows where to look.
 */
export function TaskSourceFilter({
  selected,
  available,
  onChange
}: TaskSourceFilterProps): React.JSX.Element | null {
  const t = useTranslate()
  const offered = TASK_PROVIDERS.filter((provider) => available.includes(provider))
  if (offered.length <= 1) {
    // Why: a single linked source has nothing to narrow, so the control would be noise.
    return null
  }

  const toggle = (provider: TaskProvider): void => {
    const next = selected.includes(provider)
      ? selected.filter((entry) => entry !== provider)
      : [...selected, provider]
    // Why: clearing the last one means "all" rather than "nothing", which is what the
    // chrome says and what the merge layer expects.
    onChange(next)
  }

  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-1"
      role="group"
      aria-label={t('auto.components.TaskPage.sourceFilterLabel', 'Filter by source')}
    >
      {offered.map((provider) => {
        const descriptor = getTaskProviderDescriptor(provider)
        const active = selected.includes(provider)
        return (
          <button
            key={provider}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(provider)}
            data-task-source-filter={provider}
            className={cn(
              'rounded-md border px-2 py-0.5 text-[11px] transition',
              active
                ? 'border-foreground/40 bg-foreground/90 text-background'
                : 'border-border/50 bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            )}
          >
            {t(descriptor.labelKey, descriptor.labelFallback)}
          </button>
        )
      })}
    </div>
  )
}
