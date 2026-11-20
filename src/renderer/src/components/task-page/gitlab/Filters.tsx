import type { TaskPageComposerActionsModel } from '../use-task-page-composer-actions'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { LoaderCircle, RefreshCw } from 'lucide-react'

/**
 * GitLab's own controls: a refresh. Which list it shows, and in which state, is the panel's
 * view, so the only per-host control left is retrying the fetch.
 */
export function TaskPageGitLabFilters({
  model
}: {
  model: TaskPageComposerActionsModel
}): React.JSX.Element | null {
  const t = useTranslate()
  const { setGitlabRefreshNonce, gitlabLoading } = model
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setGitlabRefreshNonce((n) => n + 1)}
          disabled={gitlabLoading}
          aria-label={t('auto.components.TaskPage.d4c2830063', 'Refresh GitLab work items')}
          className="border-border/60 bg-background hover:bg-muted/60"
        >
          {gitlabLoading ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        {t('auto.components.TaskPage.d4c2830063', 'Refresh GitLab work items')}
      </TooltipContent>
    </Tooltip>
  )
}
