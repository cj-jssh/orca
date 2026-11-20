import type { TaskPageComposerActionsModel } from '../../use-task-page-composer-actions'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { ExternalLink } from 'lucide-react'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'

/**
 * GitHub's remaining chrome that is neither the view nor the query.
 *
 * The project picker moved to the panel row (one picker for every source), and issue/PR choice is
 * the panel's kind now, so all that is left is the Projects surface toggle and a shortcut to the
 * selected repository on the host. Projects is not a task source; it survives here until its own
 * removal lands, as a separate change.
 */
export function TaskPageGitHubToolbarExtras({
  model
}: {
  model: TaskPageComposerActionsModel
}): React.JSX.Element | null {
  const t = useTranslate()
  const {
    setTaskResumeState,
    projectModeVisible,
    githubMode,
    setGithubMode,
    selectedGitHubRepoExternalLink
  } = model
  if (!projectModeVisible) {
    return null
  }
  const projectsActive = githubMode === 'project'
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => {
          const nextMode = projectsActive ? 'items' : 'project'
          setGithubMode(nextMode)
          setTaskResumeState({
            githubMode: nextMode
          })
        }}
        className={cn(
          'h-8 rounded-md border px-2.5 text-xs font-medium shadow-xs transition',
          projectsActive
            ? 'border-border/50 bg-foreground/90 text-background'
            : 'border-border/60 bg-background text-foreground hover:bg-muted/60'
        )}
      >
        {t('auto.components.TaskPage.727069bee5', 'Projects')}
      </button>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={(event) => {
              if (!selectedGitHubRepoExternalLink?.url) {
                return
              }
              openAppHttpLink(selectedGitHubRepoExternalLink.url, { event })
            }}
            aria-label={
              selectedGitHubRepoExternalLink
                ? t('auto.components.TaskPage.8d1e17a3ef', 'Open {{value0}} in GitHub', {
                    value0: selectedGitHubRepoExternalLink.label
                  })
                : t(
                    'auto.components.TaskPage.d1132848f8',
                    'Select one GitHub project to open in GitHub'
                  )
            }
            className="h-8 w-8 rounded-md border-border/50 bg-muted/50 text-foreground shadow-sm transition hover:bg-muted/50"
          >
            <ExternalLink className="size-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          {selectedGitHubRepoExternalLink
            ? t('auto.components.TaskPage.8d1e17a3ef', 'Open {{value0}} in GitHub', {
                value0: selectedGitHubRepoExternalLink.label
              })
            : t('auto.components.TaskPage.bc46d8204e', 'Select one project to open in GitHub')}
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
