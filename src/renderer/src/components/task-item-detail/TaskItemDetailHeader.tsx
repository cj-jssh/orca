import { LoaderCircle, RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import type { TaskItemDetail } from '../../../../shared/work-items/task-item-detail'

/** The identity strip of the neutral detail panel: which item, what state, and its labels. */
export function TaskItemDetailHeader({
  detail,
  number,
  icon,
  prefix,
  loading,
  onRefresh,
  onClose
}: {
  detail: TaskItemDetail | null
  number: number | null
  icon: React.ReactNode
  prefix: string
  loading: boolean
  onRefresh: () => void
  onClose: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <header className="flex-none border-b border-border/40 px-5 py-4">
      <div className="flex items-start gap-3">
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
        <div className="flex shrink-0 items-center gap-1">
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
      </div>
    </header>
  )
}
