import { ChevronLeft, ExternalLink, LoaderCircle, RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import type { TaskItemDetail } from '../../../../shared/work-items/task-item-detail'

/**
 * The default header strip of the shared detail page, laid out like GitHub's: a back row
 * with the host shortcut, then the state badge, number, author and title.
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
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t('auto.components.TaskItemDetail.openInHost', 'Open in browser')}
          disabled={!detail?.url}
          onClick={(event) => {
            if (detail?.url) {
              openAppHttpLink(detail.url, { event })
            }
          }}
          className="size-7 text-muted-foreground hover:text-foreground"
        >
          <ExternalLink className="size-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('auto.components.TaskItemDetail.refresh', 'Refresh')}
          disabled={loading}
          onClick={onRefresh}
          className="size-7 text-muted-foreground hover:text-foreground"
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
          className="size-7 text-muted-foreground hover:text-foreground"
          aria-label={t('auto.components.TaskItemDetail.close', 'Close')}
          onClick={onClose}
        >
          <X className="size-3.5" />
        </Button>
      </div>

      <div className="mt-3 flex items-start gap-3">
        {icon}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span
              className={
                detail?.state === 'open'
                  ? 'inline-flex items-center rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold text-white'
                  : 'inline-flex items-center rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-semibold text-white'
              }
            >
              {detail ? (detail.state === 'open' ? 'Open' : 'Closed') : ''}
            </span>
            <span className="font-mono">
              {prefix}
              {number ?? ''}
            </span>
            {detail?.author ? (
              <span>
                {t('auto.components.TaskItemDetail.by', 'by')} {detail.author}
              </span>
            ) : null}
            {detail?.updatedAt ? <span>{detail.updatedAt}</span> : null}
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
