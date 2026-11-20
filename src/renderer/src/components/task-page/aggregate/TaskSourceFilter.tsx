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
 * "All sources" is an explicit choice, not just the absence of one: without it the only
 * way back from a narrowed list is to turn each chip off, which reads as a dead end.
 * Selecting every source is the same thing as selecting none, so both clear to "all".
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

  const allActive = selected.length === 0 || selected.length >= offered.length

  const toggle = (provider: TaskProvider): void => {
    const next = selected.includes(provider)
      ? selected.filter((entry) => entry !== provider)
      : [...selected, provider]
    // Why: a selection covering every source is the same as no selection, so both mean "all".
    onChange(next.length >= offered.length ? [] : next)
  }

  const chipClass = (active: boolean): string =>
    cn(
      'rounded-md border px-2 py-0.5 text-[11px] transition',
      active
        ? 'border-foreground/40 bg-foreground/90 text-background'
        : 'border-border/50 bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground'
    )

  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-1"
      role="group"
      aria-label={t('auto.components.TaskPage.sourceFilterLabel', 'Filter by source')}
    >
      <button
        type="button"
        aria-pressed={allActive}
        onClick={() => onChange([])}
        data-task-source-filter="all"
        className={chipClass(allActive)}
      >
        {t('auto.components.TaskPage.sourceFilterAll', 'All sources')}
      </button>
      {offered.map((provider) => {
        const descriptor = getTaskProviderDescriptor(provider)
        const active = !allActive && selected.includes(provider)
        return (
          <button
            key={provider}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(provider)}
            data-task-source-filter={provider}
            className={chipClass(active)}
          >
            {t(descriptor.labelKey, descriptor.labelFallback)}
          </button>
        )
      })}
    </div>
  )
}
