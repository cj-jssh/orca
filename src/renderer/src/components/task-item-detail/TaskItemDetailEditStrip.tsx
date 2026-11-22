import { LoaderCircle, Pencil, Plus } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import type {
  TaskItemDetail,
  TaskItemDetailCapabilities
} from '../../../../shared/work-items/task-item-detail'

/**
 * The edit strip between the header and the conversation — the shared answer to GitHub's
 * edit section. Each pill is capability-gated, so a source that cannot write a field
 * hides the control instead of sending a write its host would ignore.
 */
export function TaskItemDetailEditStrip({
  detail,
  capabilities,
  stateBusy,
  canEdit,
  canCreateWorkspace,
  onToggleState,
  onStartEdit,
  onCreateWorkspace
}: {
  detail: TaskItemDetail | null
  capabilities: TaskItemDetailCapabilities | null
  stateBusy: boolean
  canEdit: boolean
  canCreateWorkspace: boolean
  onToggleState: () => Promise<void>
  onStartEdit: () => void
  onCreateWorkspace: () => void
}): React.JSX.Element | null {
  const t = useTranslate()
  const showState = capabilities?.state === true && detail
  const showEdit = canEdit && detail
  if (!showState && !showEdit && !canCreateWorkspace) {
    return null
  }
  return (
    <div className="flex-none px-5 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {showState ? (
          <Button
            type="button"
            variant="outline"
            size="xs"
            className={cn(
              'min-w-[88px] gap-1 font-semibold',
              detail?.state === 'open'
                ? 'bg-background/80'
                : 'border-emerald-600/40 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300'
            )}
            disabled={stateBusy}
            onClick={() => void onToggleState()}
          >
            {stateBusy ? <LoaderCircle className="size-3 animate-spin" /> : null}
            {detail?.state === 'open'
              ? t('auto.components.TaskItemDetail.closeIssue', 'Close')
              : t('auto.components.TaskItemDetail.reopenIssue', 'Reopen')}
          </Button>
        ) : null}
        {showEdit ? (
          <Button
            type="button"
            variant="outline"
            size="xs"
            className="gap-1 bg-background/80 font-semibold"
            onClick={onStartEdit}
          >
            <Pencil className="size-3" />
            {t('auto.components.TaskItemDetail.edit', 'Edit')}
          </Button>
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
