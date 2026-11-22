import type { TaskPageComposerActionsModel } from '../../use-task-page-composer-actions'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { ExternalLink } from 'lucide-react'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { hasUpstreamCandidateDivergence, hasDivergentSources } from '../../task-page-draft-storage'
import IssueSourceIndicator from '@/components/github/IssueSourceIndicator'
import IssueSourceSelector from '@/components/github/IssueSourceSelector'
import { repoMatchesHostIdentity } from '@/store/repos/repo-host-identity'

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
    selectedGitHubRepoExternalLink,
    selectedRepos,
    githubSourceDisplayState,
    setIssueSourcePreference
  } = model
  const projectsActive = githubMode === 'project'
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {projectModeVisible ? (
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
      ) : null}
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
      {(() => {
        // Why: show the source-slug chip only when the selector can't render (no upstream to toggle); otherwise it duplicates the selector.
        const rows = githubSourceDisplayState.filter(
          (s) => hasUpstreamCandidateDivergence(s) || hasDivergentSources(s)
        )
        if (rows.length === 0) {
          return null
        }
        return rows.map((s) => {
          // Why the host: a twin's rows share the id (and maybe the path); each row has its own preference.
          const repo = selectedRepos.find((r) => repoMatchesHostIdentity(r, s.repoId, s.hostId))
          const showRepoBadgeLabel = selectedRepos.length > 1 && repo
          const selectorRenderable = hasUpstreamCandidateDivergence(s)
          // Why: render the indicator standalone — it has its own chip styles, so nesting it in our chip would double-border it.
          if (!selectorRenderable && hasDivergentSources(s)) {
            return (
              <IssueSourceIndicator
                key={s.sourceKey}
                issues={s.sources.issues}
                prs={s.sources.prs}
                localRepo={
                  showRepoBadgeLabel && repo
                    ? {
                        displayName: repo.displayName,
                        color: repo.badgeColor
                      }
                    : undefined
                }
              />
            )
          }
          if (!selectorRenderable || !repo) {
            return null
          }
          // The selector renders a div; it stands alone in the row as its own chip.
          return (
            <IssueSourceSelector
              key={s.sourceKey}
              preference={repo.issueSourcePreference}
              origin={s.sources.originCandidate}
              upstream={s.sources.upstreamCandidate}
              issueSource={s.sources.issues}
              onChange={(next) => {
                void setIssueSourcePreference(repo.id, repo.path, next, s.hostId)
              }}
            />
          )
        })
      })()}
    </div>
  )
}
