import type { TaskPageAggregationModel } from '../../use-task-page-aggregation'
import PRFilterDropdowns from '@/components/github/PRFilterDropdowns'
import { Search, X, Plus, LoaderCircle, RefreshCw } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { resolveNewIssueOpenSeed } from '@/components/task-page/task-page-new-issue-draft'
import { useAppStore } from '@/store/index'
import { useShallow } from 'zustand/react/shallow'
import { getGitHubRepoRoutingTarget } from '@/lib/work-items/github/github-source-runtime-context'
import { hasUpstreamCandidateDivergence, hasDivergentSources } from '../../task-page-draft-storage'
import IssueSourceIndicator from '@/components/github/IssueSourceIndicator'
import IssueSourceSelector, { issueSourceChipClass } from '@/components/github/IssueSourceSelector'
import RepoBadgeLabel from '@/components/repo/RepoBadgeLabel'
import { repoMatchesHostIdentity } from '@/store/repos/repo-host-identity'

/**
 * GitHub's own controls: the free-text query, its qualifier dropdowns, and the row actions.
 *
 * State, kind and involvement are the panel's view and live in the shared chrome, so this row
 * only offers the narrowing GitHub adds on top of them (author, label, reviewer, assignee, text).
 */
export function TaskPageGitHubFilters({
  model
}: {
  model: TaskPageAggregationModel
}): React.JSX.Element | null {
  const t = useTranslate()
  const {
    selectedRepos,
    taskSearchInput,
    appliedTaskSearch,
    taskSearchInputRef,
    perRepoSourceState,
    githubSourceDisplayState,
    handleRefreshGithubTasks,
    setNewIssueOpen,
    setNewIssueTitle,
    setNewIssueBody,
    setNewIssueLabels,
    setNewIssueAssignees,
    setNewIssueRepoId,
    newIssueTargetRepo,
    setIssueSourcePreference,
    activeGithubTaskKind,
    appliedTaskQuery,
    loadedGitHubAuthorLogins,
    primaryGithubFilterSlug,
    applyPRFilterChange,
    handleTaskSearchChange,
    handleResetGithubTaskSearch,
    handleTaskSearchKeyDown,
    githubTasksBusy
  } = model
  // Why: filter metadata for the primary slug is read from the host that owns the repo it came from.
  const primaryGithubFilterSource = perRepoSourceState.find((state) =>
    activeGithubTaskKind === 'prs' ? state.sources?.prs : state.sources?.issues
  )
  const primaryGithubFilterRepoId = primaryGithubFilterSource?.repoId ?? null
  // Why the host: a twin's two rows share the id, so only the source's row host names one.
  const primaryGithubFilterHostId = primaryGithubFilterSource?.hostId ?? null
  const primaryGithubFilterTarget = useAppStore(
    useShallow((s) =>
      getGitHubRepoRoutingTarget(s, primaryGithubFilterRepoId, null, primaryGithubFilterHostId)
    )
  )
  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <PRFilterDropdowns
        parsed={appliedTaskQuery}
        kind={activeGithubTaskKind}
        authorLogins={loadedGitHubAuthorLogins}
        primarySlug={primaryGithubFilterSlug}
        ownerTarget={primaryGithubFilterTarget}
        onChange={(change) => applyPRFilterChange(change)}
      />
      <div className="relative min-w-0 flex-1 basis-64">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={taskSearchInputRef}
          data-github-items-search-input
          value={taskSearchInput}
          onChange={handleTaskSearchChange}
          onKeyDown={handleTaskSearchKeyDown}
          placeholder={
            activeGithubTaskKind === 'prs'
              ? t('auto.components.TaskPage.eee4df4c66', 'Search GitHub PRs...')
              : t('auto.components.TaskPage.b15ceb409d', 'Search GitHub issues...')
          }
          className="h-8 rounded-md border-border/60 bg-background pl-8 pr-8 text-xs text-foreground shadow-xs"
        />
        {taskSearchInput || appliedTaskSearch ? (
          <button
            type="button"
            aria-label={t('auto.components.TaskPage.b797bdd7c3', 'Clear search')}
            onClick={handleResetGithubTaskSearch}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2" data-contextual-tour-target="tasks-actions">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                // Why: restore a non-empty draft (accidental dismissal recoverable); empty default guards a stale draft after a repo change.
                const seed = resolveNewIssueOpenSeed({
                  draft: useAppStore.getState().newIssueDraft,
                  selectedRepoIds: selectedRepos.map((r) => r.id)
                })
                setNewIssueTitle(seed.title)
                setNewIssueBody(seed.body)
                setNewIssueLabels(seed.labels)
                setNewIssueAssignees(seed.assignees)
                setNewIssueRepoId(seed.repoId)
                setNewIssueOpen(true)
              }}
              disabled={!newIssueTargetRepo}
              aria-label={t('auto.components.TaskPage.d3d0998b7d', 'New GitHub issue')}
              className="size-8 border-border/60 bg-background text-foreground shadow-xs hover:bg-muted/60"
            >
              <Plus className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            {t('auto.components.TaskPage.d3d0998b7d', 'New GitHub issue')}
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              onClick={handleRefreshGithubTasks}
              disabled={githubTasksBusy}
              aria-busy={githubTasksBusy}
              aria-label={
                githubTasksBusy
                  ? t('auto.components.TaskPage.6ffa6be99f', 'Refreshing GitHub work')
                  : t('auto.components.TaskPage.ff53631e6f', 'Refresh GitHub work')
              }
              className="size-8 cursor-pointer border-border/60 bg-background text-foreground shadow-xs hover:bg-muted/60 disabled:pointer-events-auto disabled:cursor-wait"
            >
              {githubTasksBusy ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <RefreshCw className="size-4" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            {githubTasksBusy
              ? t('auto.components.TaskPage.31f81cc334', 'Refreshing GitHub work…')
              : t('auto.components.TaskPage.ff53631e6f', 'Refresh GitHub work')}
          </TooltipContent>
        </Tooltip>
      </div>

      {(() => {
        // Why: show the source-slug chip only when the selector can't render (no upstream to toggle); otherwise it duplicates the selector.
        const rows = githubSourceDisplayState.filter(
          (s) => hasUpstreamCandidateDivergence(s) || hasDivergentSources(s)
        )
        if (rows.length === 0) {
          return null
        }
        return (
          <div className="flex w-full flex-wrap items-center gap-2">
            {rows.map((s) => {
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
              // The selector renders a div; keep a block wrapper to avoid invalid nesting.
              return (
                <div key={s.sourceKey} className={issueSourceChipClass}>
                  {showRepoBadgeLabel ? (
                    <RepoBadgeLabel
                      name={repo.displayName}
                      color={repo.badgeColor}
                      badgeClassName="size-1.5"
                      className="text-[10px] text-muted-foreground"
                    />
                  ) : null}
                  <IssueSourceSelector
                    preference={repo.issueSourcePreference}
                    origin={s.sources.originCandidate}
                    upstream={s.sources.upstreamCandidate}
                    issueSource={s.sources.issues}
                    onChange={(next) => {
                      void setIssueSourcePreference(repo.id, repo.path, next, s.hostId)
                    }}
                  />
                </div>
              )
            })}
          </div>
        )
      })()}
    </div>
  )
}
