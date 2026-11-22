import { ChevronLeft, LoaderCircle, RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import type { TaskItemDetail } from '../../../../shared/work-items/task-item-detail'

/**
 * The default header strip of the neutral detail page: back, identity, and refresh.
 *
 * A provider whose header already carries more (GitHub's link copy and refresh-task)
 * replaces this strip with its own through its slots.
 */
export function TaskItemDetailHeader({
  detail,
  number,
  prefix,
  icon,
  loading,
  onRefresh,
  onClose
}: {
  detail: TaskItemDetail | null
  number: number | null
  prefix: string
  icon: React.ReactNode
  loading: boolean
  onRefresh: () => void
  onClose: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="flex-none border-b border-border/60 bg-muted/30 px-6 py-2.5">
      <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onClose}
          className="-ml-2 h-7 gap-1 px-2 text-muted-foreground hover:text-foreground"
          aria-label={t('auto.components.TaskItemDetail.backToTasks', 'Tasks')}
        >
          <ChevronLeft className="size-4" />
          {t('auto.components.TaskItemDetail.backToTasks', 'Tasks')}
        </Button>
        <span className="min-w-0 flex-1" />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('auto.components.TaskItemDetail.refresh', 'Refresh')}
          disabled={loading}
          onClick={onRefresh}
          className="size-7"
        >
          {loading ? (
            <LoaderCircle className="size-3.5 animate-spin" />
          ) : (
            <RefreshCw className="size-3.5" />
          )}
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="size-7"
          aria-label={t('auto.components.TaskItemDetail.close', 'Close')}
          onClick={onClose}
        >
          <X className="size-3.5" />
        </Button>
      </div>

      <div className="mt-2 flex items-start gap-3">
        {icon}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="font-mono">
              {prefix}
              {number ?? ''}
            </span>
            {detail ? (
              <span
                className={cn(
                  'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide',
                  detail.state === 'open'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                )}
              >
                {detail.state}
              </span>
            ) : null}
            {detail?.author ? (
              <span>
                {t('auto.components.TaskItemDetail.by', 'by')} {detail.author}
              </span>
            ) : null}
          </div>
          <h2 className="mt-1.5 text-lg font-semibold leading-tight text-foreground">
            {detail?.title ?? ''}
          </h2>
          {detail && detail.labels.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {detail.labels.map((label) => (
                <span
                  key={label}
                  className="rounded-full border border-border/50 bg-muted/40 px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                >
                  {label}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
