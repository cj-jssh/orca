import { useState } from 'react'
import { Check, ChevronDown, LoaderCircle, Plus, Tag, User, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import type {
  TaskItemDetail,
  TaskItemDetailCapabilities
} from '../../../../shared/work-items/task-item-detail'

type FieldSave = (value: string[]) => Promise<void>

/**
 * One popover pill of the shared edit section: current values as toggle chips plus a
 * free entry for new ones, committing through the adapter on apply — GitHub's edit
 * pills, filled by whichever source the row came from.
 */
function FieldPill({
  icon,
  label,
  values,
  busy,
  onSave,
  emptyHint
}: {
  icon: React.ReactNode
  label: string
  values: readonly string[]
  busy: boolean
  onSave: FieldSave
  emptyHint: string
}): React.JSX.Element {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<string[]>([...values])
  // Re-seed while closed so an external refresh (another writer, the row's own pill)
  // cannot be clobbered by a stale draft.
  if (!open && draft.join('\u0000') !== values.join('\u0000')) {
    setDraft([...values])
  }
  const [input, setInput] = useState('')
  const toggle = (value: string): void => {
    const key = value.toLowerCase()
    setDraft((current) =>
      current.some((entry) => entry.toLowerCase() === key)
        ? current.filter((entry) => entry.toLowerCase() !== key)
        : [...current, value]
    )
  }
  const addFromInput = (): void => {
    const value = input.trim()
    if (!value) {
      return
    }
    setDraft((current) =>
      current.some((entry) => entry.toLowerCase() === value.toLowerCase())
        ? current
        : [...current, value]
    )
    setInput('')
  }
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) {
          setDraft([...values])
          setInput('')
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="xs"
          className="gap-1 bg-background/80 font-semibold"
        >
          {icon}
          {label}
          <ChevronDown className="size-3 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-3">
        <div className="flex flex-wrap gap-1.5">
          {draft.length === 0 ? (
            <p className="text-xs text-muted-foreground">{emptyHint}</p>
          ) : (
            draft.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => toggle(value)}
                className="inline-flex items-center gap-1 rounded-full border border-border/50 bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-muted/70"
              >
                {value}
                <X className="size-3" />
              </button>
            ))
          )}
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <Input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                addFromInput()
              }
            }}
            placeholder={t('auto.components.TaskItemDetail.addValue', 'Add value…')}
            className="h-7 flex-1 text-xs"
          />
          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            onClick={addFromInput}
            aria-label={t('auto.components.TaskItemDetail.add', 'Add')}
          >
            <Plus className="size-3" />
          </Button>
        </div>
        <div className="mt-3 flex justify-end">
          <Button
            type="button"
            size="xs"
            disabled={busy || draft.join('\u0000') === values.join('\u0000')}
            onClick={() => {
              void onSave(draft).then(() => setOpen(false))
            }}
          >
            {busy ? <LoaderCircle className="size-3 animate-spin" /> : null}
            {t('auto.components.TaskItemDetail.apply', 'Apply')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/**
 * The edit section between the header and the conversation — the shared answer to
 * GitHub's edit section. Each pill is capability-gated, so a source that cannot write a
 * field hides the control instead of sending a write its host would ignore.
 */
export function TaskItemDetailEditSection({
  detail,
  capabilities,
  stateBusy,
  fieldBusy,
  canCreateWorkspace,
  onToggleState,
  onSaveLabels,
  onSaveAssignees,
  onCreateWorkspace
}: {
  detail: TaskItemDetail | null
  capabilities: TaskItemDetailCapabilities | null
  stateBusy: boolean
  /** Which field pill is committing, so only that one spins. */
  fieldBusy: 'labels' | 'assignees' | null
  canCreateWorkspace: boolean
  onToggleState: () => Promise<void>
  onSaveLabels: (labels: string[]) => Promise<void>
  onSaveAssignees: (assignees: string[]) => Promise<void>
  onCreateWorkspace: () => void
}): React.JSX.Element | null {
  const t = useTranslate()
  if (!detail || !capabilities) {
    return null
  }
  const showState = capabilities.state
  const showLabels = capabilities.labels
  const showAssignees = capabilities.assignees
  if (!showState && !showLabels && !showAssignees && !canCreateWorkspace) {
    return null
  }
  return (
    <div className="flex-none px-5 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {showState ? (
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="xs"
                className={cn(
                  'min-w-[88px] gap-1 font-semibold',
                  detail.state === 'open'
                    ? 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-600/10 text-rose-700 dark:text-rose-300'
                )}
                disabled={stateBusy}
              >
                {stateBusy ? <LoaderCircle className="size-3 animate-spin" /> : null}
                {detail.state === 'open'
                  ? t('auto.components.TaskItemDetail.openState', 'Open')
                  : t('auto.components.TaskItemDetail.closedState', 'Closed')}
                <ChevronDown className="size-3 opacity-60" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-40 p-1">
              {(['open', 'closed'] as const).map((state) => (
                <button
                  key={state}
                  type="button"
                  onClick={() => void onToggleState()}
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs hover:bg-accent hover:text-accent-foreground"
                >
                  <Check
                    className={cn('size-3', detail.state === state ? 'opacity-100' : 'opacity-0')}
                  />
                  {state === 'open'
                    ? t('auto.components.TaskItemDetail.openState', 'Open')
                    : t('auto.components.TaskItemDetail.closedState', 'Closed')}
                </button>
              ))}
            </PopoverContent>
          </Popover>
        ) : null}
        {showLabels ? (
          <FieldPill
            icon={<Tag className="size-3" />}
            label={t('auto.components.TaskItemDetail.fieldLabels', 'Labels')}
            values={detail.labels}
            busy={fieldBusy === 'labels'}
            onSave={onSaveLabels}
            emptyHint={t('auto.components.TaskItemDetail.noValues', 'None yet')}
          />
        ) : null}
        {showAssignees ? (
          <FieldPill
            icon={<User className="size-3" />}
            label={t('auto.components.TaskItemDetail.fieldAssignees', 'Assignees')}
            values={detail.assignees}
            busy={fieldBusy === 'assignees'}
            onSave={onSaveAssignees}
            emptyHint={t('auto.components.TaskItemDetail.noAssignees', 'Nobody assigned')}
          />
        ) : null}
        {canCreateWorkspace ? (
          <Button
            type="button"
            variant="outline"
            size="xs"
            className="gap-1 bg-background/80 font-semibold"
            onClick={onCreateWorkspace}
          >
            <Plus className="size-3" />
            {t('auto.components.TaskItemDetail.createWorkspace', 'Create workspace')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
