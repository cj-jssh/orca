import type { TaskPageCnbActionsModel } from './use-task-page-cnb-actions'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { LoaderCircle, Plus, RefreshCw } from 'lucide-react'

/**
 * CNB's own controls: a refresh and a new-issue entry point.
 *
 * Whether the list is a project's or the person's, and open or closed, is the panel's view.
 */
export function TaskPageCnbFilters({
  model
}: {
  model: TaskPageCnbActionsModel
}): React.JSX.Element | null {
  const t = useTranslate()
  const { setCnbRefreshNonce, cnbLoading, cnbEligibleRepos, setCnbNewIssueOpen } = model
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={cnbEligibleRepos.length === 0}
        onClick={() => setCnbNewIssueOpen(true)}
        className="h-8 border-border/60 bg-background hover:bg-muted/60"
      >
        <Plus className="size-3.5" />
        {t('auto.components.TaskPage.cnbNewIssue', 'New issue')}
      </Button>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCnbRefreshNonce((nonce) => nonce + 1)}
            disabled={cnbLoading}
            aria-label={t('auto.components.TaskPage.cnbRefreshIssues', 'Refresh CNB issues')}
            className="border-border/60 bg-background hover:bg-muted/60"
          >
            {cnbLoading ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <RefreshCw className="size-4" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          {t('auto.components.TaskPage.cnbRefreshIssues', 'Refresh CNB issues')}
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
