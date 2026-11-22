import type { TaskPageComposerActionsModel } from '../../use-task-page-composer-actions'
import { useMemo } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { LoaderCircle } from 'lucide-react'
import { PaginationBar } from '../../PaginationBar'
import { TaskTable } from '../../table/TaskTable'
import { supersedeGitHubListScrollRestore } from './task-page-github-list-scroll-restore'
import { useGitHubTaskCells } from './github-task-cells'
import { gitHubWorkItemToTaskRow } from '../../../../lib/work-items/task-row-github'
import { useAppStore } from '@/store/index'
import { findGithubWorkItemWorkspaceAttachment } from '@/lib/work-items/github/github-work-item-workspace-attachment'
import { getWorktreeAttachmentLabel } from '@/lib/workspace/display/worktree-attachment-label'
import { formatPRDelta } from '../../task-page-pr-delta-summary'
import { buildGitHubTaskItemDetailRef } from '../../task-page-source-context'

export function TaskPageGitHubList({
  model
}: {
  model: TaskPageComposerActionsModel
}): React.JSX.Element | null {
  const t = useTranslate()
  const {
    selectedRepos,
    githubEmptyState,
    githubListPending,
    tasksError,
    failedCount,
    githubUnavailable,
    githubResumeContextKey,
    pages,
    currentPage,
    setCurrentPage,
    currentPageRef,
    githubListScrollRef,
    githubListScrollTopRef,
    pendingGithubScrollRestoreRef,
    githubListRestoreWriteRef,
    loadingTargetPage,
    githubListRevalidating,
    taskListPositionRef,
    perRepoSourceState,
    unresolvedSourceRepos,
    retryingSourceKeys,
    handleRetryIssuesFetch,
    activeGithubTaskKind,
    filteredWorkItems,
    showGitHubTaskSkeletons,
    allWorktrees,
    openTaskItemDetailPage,
    repos,
    handleUseWorkItem,
    handleOpenOrUseGitHubWorkItem,
    totalPages,
    handleLoadNextPage
  } = model

  // The rows the shared table renders; GitHub's item stays the source for provider-only presentation.
  const rows = useMemo(
    () =>
      filteredWorkItems.map((item) =>
        gitHubWorkItemToTaskRow(item, item.type === 'pr' ? formatPRDelta(item, t) : null)
      ),
    [filteredWorkItems, t]
  )
  const attachedLabelByWorkItem = useMemo(() => {
    const map = new Map<string, string | null>()
    for (const item of filteredWorkItems) {
      const attached = findGithubWorkItemWorkspaceAttachment(
        allWorktrees,
        item.repoId,
        item.type,
        item.number,
        item.url
      )
      map.set(item.id, attached ? getWorktreeAttachmentLabel(attached) : null)
    }
    return map
  }, [allWorktrees, filteredWorkItems])

  const cells = useGitHubTaskCells(filteredWorkItems, {
    onOpen: (item) => {
      const detailRef = buildGitHubTaskItemDetailRef(item, repos)
      if (detailRef) {
        openTaskItemDetailPage(detailRef)
      }
    },
    onStart: (item) => handleOpenOrUseGitHubWorkItem(item),
    onStartNew: (item) => handleUseWorkItem(item),
    attachedWorkspaceLabel: (item) => attachedLabelByWorkItem.get(item.id) ?? null
  })

  const banners = (
    <>
      {!tasksError && githubUnavailable ? (
        // Why: name the GitHub outage explicitly so an empty list isn't misread as an Orca bug.
        <div
          role="alert"
          className="border-b border-border/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {t(
            'auto.components.TaskPage.75a38d7df8',
            'GitHub data is temporarily unavailable. Its API may be down, rate-limited, or unreachable. Please try again shortly.'
          )}
        </div>
      ) : null}

      {!tasksError && !githubUnavailable && failedCount > 0 ? (
        // Why: per-repo partial-failure signal, distinct from a hard IPC reject (tasksError); the two are mutually exclusive.
        <div className="border-b border-border/50 bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-200">
          {t(
            'auto.components.TaskPage.projectsFailedToLoad',
            '{{failed}} of {{count}} projects failed to load',
            {
              failed: failedCount,
              count: selectedRepos.length,
              defaultValue_one: '{{failed}} of {{count}} project failed to load'
            }
          )}
        </div>
      ) : null}

      {perRepoSourceState
        .filter((state) => state.error)
        .map((state) => {
          const error = state.error!
          // Why: Retry re-fetches force=true via the shared refresh nonce, invalidating any still-failing in-flight request first.
          return (
            <div
              key={`source-err-${state.repoId}`}
              role="alert"
              aria-atomic="true"
              className="flex items-center justify-between gap-3 border-b border-border/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              <span>
                {t('auto.components.TaskPage.0c0de0fc0e', "Couldn't load issues from")}{' '}
                <span className="font-mono">
                  {error.source.owner}/{error.source.repo}
                </span>{' '}
                — {error.message}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleRetryIssuesFetch(state.sourceKey)}
                disabled={githubListPending || retryingSourceKeys.has(state.sourceKey)}
              >
                {retryingSourceKeys.has(state.sourceKey) ? (
                  <span className="flex items-center gap-1">
                    <LoaderCircle className="h-3 w-3 animate-spin" />
                    {t('auto.components.TaskPage.5b6b2af943', 'Retrying…')}
                  </span>
                ) : (
                  t('auto.components.TaskPage.0bfbf62f75', 'Retry')
                )}
              </Button>
            </div>
          )
        })}

      {unresolvedSourceRepos.map((repo) => (
        // Why: null-source repos render empty like genuine zero — name the repo and offer Retry so a transient resolve blip is recoverable.
        <div
          key={`source-unresolved-${repo.repoId}`}
          role="status"
          aria-atomic="true"
          className="flex items-center justify-between gap-3 border-b border-border/50 bg-muted/40 px-4 py-3 text-sm text-muted-foreground"
        >
          <span>
            {t('auto.components.TaskPage.noGithubSourceDetected', 'No GitHub source detected for')}{' '}
            <span className="font-mono">{repo.label}</span> —{' '}
            {t(
              'auto.components.TaskPage.noGithubSourceDetectedHint',
              'it may have no GitHub remote, or the source could not be resolved.'
            )}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleRetryIssuesFetch(repo.sourceKey)}
            disabled={githubListPending || retryingSourceKeys.has(repo.sourceKey)}
          >
            {retryingSourceKeys.has(repo.sourceKey) ? (
              <span className="flex items-center gap-1">
                <LoaderCircle className="h-3 w-3 animate-spin" />
                {t('auto.components.TaskPage.5b6b2af943', 'Retrying…')}
              </span>
            ) : (
              t('auto.components.TaskPage.0bfbf62f75', 'Retry')
            )}
          </Button>
        </div>
      ))}
    </>
  )

  // Why: any visible error banner must suppress the empty state — "No matching work" beside "Couldn't load" contradicts itself.
  const suppressEmpty =
    tasksError !== null ||
    githubUnavailable ||
    failedCount > 0 ||
    unresolvedSourceRepos.length > 0 ||
    perRepoSourceState.some((state) => state.error)

  return (
    <div className="flex min-h-0 min-w-0 max-h-full flex-col overflow-hidden">
      <div data-task-list-scroll="github" className="contents">
        <TaskTable
          kind={activeGithubTaskKind === 'prs' ? 'change' : 'issue'}
          rows={rows}
          cells={cells}
          context={{ repoLabel: null, stale: githubListRevalidating }}
          loading={showGitHubTaskSkeletons}
          error={tasksError}
          banners={banners}
          emptyTitle={suppressEmpty ? undefined : githubEmptyState.title}
          emptyDescription={suppressEmpty ? undefined : githubEmptyState.description}
          onRowActivate={(row) => {
            const item = filteredWorkItems.find((candidate) => candidate.id === row.id)
            const detailRef = item ? buildGitHubTaskItemDetailRef(item, repos) : null
            if (detailRef) {
              openTaskItemDetailPage(detailRef)
            }
          }}
          scrollRef={githubListScrollRef}
          onScroll={(event) => {
            const state = useAppStore.getState()
            if (state.activeView !== 'tasks' || state.taskPageData.openGitHubWorkItem) {
              return
            }
            const scrollTop = event.currentTarget.scrollTop
            // Ignore restore echoes but let real scrolls supersede pending restores so position saving can resume.
            if (
              !supersedeGitHubListScrollRestore({
                scrollTop,
                pendingRestoreRef: pendingGithubScrollRestoreRef,
                restoreWriteRef: githubListRestoreWriteRef
              })
            ) {
              return
            }
            githubListScrollTopRef.current = scrollTop
            taskListPositionRef.current = {
              contextKey: githubResumeContextKey,
              page: currentPageRef.current,
              scrollTop
            }
          }}
        />
      </div>

      {/* Why: pagination sits outside the scroll container so it remains pinned at the panel's bottom. */}
      {rows.length > 0 && !showGitHubTaskSkeletons && totalPages > 1 ? (
        <div className="flex-none border-t border-border/50 bg-background">
          <PaginationBar
            currentPage={currentPage}
            totalPages={totalPages}
            loadingTarget={loadingTargetPage}
            disabled={githubListRevalidating}
            onPageChange={(page) => {
              pendingGithubScrollRestoreRef.current = null
              githubListScrollTopRef.current = 0
              if (githubListScrollRef.current) {
                githubListScrollRef.current.scrollTop = 0
              }
              if (pages[page] !== null && pages[page] !== undefined) {
                currentPageRef.current = page
                setCurrentPage(page)
              } else {
                void handleLoadNextPage(page)
              }
            }}
          />
        </div>
      ) : null}
    </div>
  )
}
