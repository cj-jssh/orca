import React from 'react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { LoaderCircle, Plus, RefreshCw } from 'lucide-react'
import type { TaskPageAggregationModel } from './use-task-page-aggregation'
import { getTaskProviderDescriptor } from '../../../../shared/work-items/task-provider-descriptor'
import type { TaskProvider } from '../../../../shared/work-items/task-providers'
import {
  TASK_PROVIDER_VIEWS,
  type TaskInvolvement,
  type TaskState,
  type TaskViewKind
} from '../../../../shared/work-items/task-view-state'
import { TaskPageGitHubToolbarExtras } from './github/listing/ToolbarExtras'
import { getTaskPageRepoProvider } from './task-page-source-context'

function ViewChip({
  label,
  active,
  onSelect
}: {
  label: string
  active: boolean
  onSelect: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onSelect}
      className={cn(
        'rounded-md border px-2 py-1 text-xs font-medium transition',
        active
          ? 'border-border/50 bg-foreground/90 text-background shadow-xs'
          : 'border-border/60 bg-background text-foreground shadow-xs hover:bg-muted/60'
      )}
    >
      {label}
    </button>
  )
}

/**
 * The panel's view chips: state × kind × involvement, over every linked source.
 *
 * They belong to the panel rather than to a provider — the list is one merged list, so a
 * per-provider chrome would let two controls describe the same axis at once.
 */
export function TaskPageProviderFilters({
  model
}: {
  model: TaskPageAggregationModel
}): React.JSX.Element | null {
  const t = useTranslate()
  const { taskView, setTaskView, linkedTaskProviders, setTaskPage } = model
  const kindsOffered = new Set<TaskViewKind>()
  const changeNouns = new Set<string>()
  for (const provider of linkedTaskProviders as TaskProvider[]) {
    for (const kind of TASK_PROVIDER_VIEWS[provider].kinds) {
      kindsOffered.add(kind)
    }
    if (TASK_PROVIDER_VIEWS[provider].kinds.includes('change')) {
      changeNouns.add(getTaskProviderDescriptor(provider).changeNoun)
    }
  }
  // Why from the descriptors: the change column is "PR" or "MR" depending on the hosts linked,
  // and a merged panel must not call a GitLab merge request a pull request.
  const changeLabel = [...changeNouns].map((noun) => `${noun}s`).join(' / ')
  const apply = (next: {
    state?: TaskState
    kind?: TaskViewKind
    involvement?: TaskInvolvement
  }): void => {
    setTaskView({ ...taskView, ...next })
    // Why: a different view means a different first page, not a page past the end of the old one.
    setTaskPage(0)
  }
  const stateOptions: { id: TaskState; label: string }[] = [
    { id: 'open', label: t('auto.components.TaskPage.606a85c774', 'Open') },
    { id: 'closed', label: t('auto.components.TaskPage.d09bf34db7', 'Closed') }
  ]
  const kindOptions: { id: TaskViewKind; label: string }[] = [
    { id: 'issue', label: t('auto.components.TaskPage.dfc0c79bd8', 'Issues') },
    { id: 'change', label: changeLabel }
  ]
  const involvementOptions: { id: TaskInvolvement; label: string }[] = [
    {
      id: 'all',
      label: t('auto.components.TaskPage.gitlabInvolvementEveryone', 'Everyone')
    },
    {
      id: 'mine',
      // Why the split: on an issue "mine" is assigned to me, on a change it is authored by me,
      // and the chip has to say which one the rows are filtered by.
      label:
        taskView.kind === 'change'
          ? t('auto.components.TaskPage.7698af5263', 'Mine')
          : t('auto.components.TaskPage.94f0339621', 'Assigned to me')
    }
  ]
  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-2"
      data-contextual-tour-target="tasks-search-presets"
    >
      <div className="flex flex-wrap gap-1.5">
        {stateOptions.map((option) => (
          <ViewChip
            key={option.id}
            label={option.label}
            active={taskView.state === option.id}
            onSelect={() => apply({ state: option.id })}
          />
        ))}
      </div>
      {kindsOffered.size > 1 ? (
        <>
          <span aria-hidden className="mx-0.5 h-4 w-px bg-border/60" />
          <div className="flex flex-wrap gap-1.5">
            {kindOptions
              .filter((option) => kindsOffered.has(option.id))
              .map((option) => (
                <ViewChip
                  key={option.id}
                  label={option.label}
                  active={taskView.kind === option.id}
                  onSelect={() => apply({ kind: option.id })}
                />
              ))}
          </div>
        </>
      ) : null}
      <span aria-hidden className="mx-0.5 h-4 w-px bg-border/60" />
      <div className="flex flex-wrap gap-1.5">
        {involvementOptions.map((option) => (
          <ViewChip
            key={option.id}
            label={option.label}
            active={taskView.involvement === option.id}
            onSelect={() => apply({ involvement: option.id })}
          />
        ))}
      </div>
    </div>
  )
}

/**
 * The panel's actions, after the view chips have done all the filtering.
 *
 * Per-source search and filter rows are gone: the chips above are the whole filter. What
 * remains is one creator (the repo picker routes the issue to its host), one refresh for
 * every linked source, and GitHub's own surface shortcuts.
 */
export function TaskPageProviderToolbar({
  model
}: {
  model: TaskPageAggregationModel
}): React.JSX.Element | null {
  const t = useTranslate()
  const {
    linkedTaskProviders,
    newIssuePanelOpen,
    setNewIssuePanelOpen,
    eligibleRepos,
    setTaskRefreshNonce,
    setGitlabRefreshNonce,
    setCnbRefreshNonce,
    githubTasksBusy,
    gitlabLoading,
    cnbLoading
  } = model
  const canFile = eligibleRepos.some((repo) => getTaskPageRepoProvider(repo) !== null)
  const refreshing = githubTasksBusy || gitlabLoading || cnbLoading
  const refreshAll = (): void => {
    setTaskRefreshNonce((nonce) => nonce + 1)
    setGitlabRefreshNonce((nonce) => nonce + 1)
    setCnbRefreshNonce((nonce) => nonce + 1)
  }
  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-2"
      data-contextual-tour-target="tasks-actions"
    >
      {linkedTaskProviders.includes('github') ? (
        <TaskPageGitHubToolbarExtras model={model} />
      ) : null}
      <Button
        variant="outline"
        size="sm"
        disabled={!canFile}
        onClick={() => setNewIssuePanelOpen(!newIssuePanelOpen)}
        className="h-8 border-border/60 bg-background hover:bg-muted/60"
      >
        <Plus className="size-3.5" />
        {t('auto.components.TaskPage.newIssueButton', 'New issue')}
      </Button>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            onClick={refreshAll}
            disabled={refreshing}
            aria-busy={refreshing}
            aria-label={
              refreshing
                ? t('auto.components.TaskPage.refreshingAllSources', 'Refreshing all sources…')
                : t('auto.components.TaskPage.refreshAllSources', 'Refresh all sources')
            }
            className="size-8 cursor-pointer border-border/60 bg-background text-foreground shadow-xs hover:bg-muted/60 disabled:pointer-events-auto disabled:cursor-wait"
          >
            {refreshing ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <RefreshCw className="size-4" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          {refreshing
            ? t('auto.components.TaskPage.refreshingAllSources', 'Refreshing all sources…')
            : t('auto.components.TaskPage.refreshAllSources', 'Refresh all sources')}
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
