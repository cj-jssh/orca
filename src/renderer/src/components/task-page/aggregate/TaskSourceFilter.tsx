import React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { TASK_PROVIDERS, type TaskProvider } from '../../../../../shared/work-items/task-providers'
import { getTaskProviderDescriptor } from '../../../../../shared/work-items/task-provider-descriptor'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu'

export type TaskSourceFilterProps = {
  /** Providers the person narrowed to. Empty means every linked source. */
  selected: readonly TaskProvider[]
  /** Providers whose integration is shown, so an unlinked one is not offered. */
  available: readonly TaskProvider[]
  onChange: (next: TaskProvider[]) => void
}

/**
 * The source filter, as a dropdown rather than a row of chips.
 *
 * The panel already summarizes every linked source, so the default is "all" and the
 * filter only ever narrows. Nothing selected means all — which is why the trigger reads
 * "All sources" until the person picks some.
 */
export function TaskSourceFilter({
  selected,
  available,
  onChange
}: TaskSourceFilterProps): React.JSX.Element | null {
  const t = useTranslate()
  const offered = TASK_PROVIDERS.filter((provider) => available.includes(provider))
  if (offered.length <= 1) {
    // Why: a single shown source has nothing to narrow, so the control would be noise.
    return null
  }

  const allSelected = selected.length === 0
  const label = allSelected
    ? t('auto.components.TaskPage.sourceFilterAll', 'All sources')
    : offered
        .filter((provider) => selected.includes(provider))
        .map((provider) => {
          const descriptor = getTaskProviderDescriptor(provider)
          return t(descriptor.labelKey, descriptor.labelFallback)
        })
        .join(', ')

  const toggle = (provider: TaskProvider): void => {
    const next = selected.includes(provider)
      ? selected.filter((entry) => entry !== provider)
      : [...selected, provider]
    // Why: selecting every source is the same as selecting none, so both read as "all".
    onChange(next.length >= offered.length ? [] : next)
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-task-source-filter-trigger=""
          className={cn(
            'flex h-8 max-w-[220px] min-w-0 items-center gap-1 rounded-md border border-border/50',
            'bg-muted/50 px-2 text-xs font-medium shadow-sm transition hover:bg-muted/70',
            'focus:ring-2 focus:ring-ring/20 focus:outline-none'
          )}
          aria-label={t('auto.components.TaskPage.sourceFilterLabel', 'Filter by source')}
        >
          <span className="min-w-0 truncate">{label}</span>
          <ChevronDown className="size-3 flex-none opacity-60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-[180px]">
        <DropdownMenuLabel>
          {t('auto.components.TaskPage.sourceFilterLabel', 'Filter by source')}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem
          checked={allSelected}
          onSelect={(event) => {
            event.preventDefault()
            onChange([])
          }}
        >
          {t('auto.components.TaskPage.sourceFilterAll', 'All sources')}
        </DropdownMenuCheckboxItem>
        {offered.map((provider) => {
          const descriptor = getTaskProviderDescriptor(provider)
          return (
            <DropdownMenuCheckboxItem
              key={provider}
              checked={!allSelected && selected.includes(provider)}
              onSelect={(event) => {
                // Why preventDefault: the menu must stay open for multi-select.
                event.preventDefault()
                toggle(provider)
              }}
            >
              {t(descriptor.labelKey, descriptor.labelFallback)}
            </DropdownMenuCheckboxItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
