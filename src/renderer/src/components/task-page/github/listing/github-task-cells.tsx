import React from 'react'
import {
  ArrowRight,
  ChevronDown,
  CircleDot,
  EllipsisVertical,
  ExternalLink,
  GitPullRequest,
  GitPullRequestDraft,
  Plus
} from 'lucide-react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem
} from '@/components/ui/dropdown-menu'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { formatRelativeTime } from '../../task-page-source-context'
import { TaskPageGitHubWorkItemStateBadge } from './task-page-github-work-item-status-badge'
import {
  getTaskPageGitHubPRIconTone,
  isTaskPageGitHubDraftPR
} from './task-page-github-work-item-status'
import type { GitHubWorkItem } from '../../../../../../shared/github/work-items/work-item-types'
import type { TaskRow } from '../../../../../../shared/work-items/task-row'
import type { TaskColumnCells } from '../../table/TaskTable'

/**
 * A GitHub row's identity pill: the change/issue glyph plus its number.
 *
 * The shared row carries `kind`, `number` and the draft badge; the glyph tone is a
 * GitHub presentation detail, so it is resolved from the original item here instead
 * of leaking a GitHub-only field into the shared model.
 */
function GitHubIdCell({ item }: { item: GitHubWorkItem }): React.JSX.Element {
  const t = useTranslate()
  const draft = item.type === 'pr' && isTaskPageGitHubDraftPR(item)
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md border border-border/40 px-1.5 py-0.5 text-muted-foreground"
      aria-label={
        item.type === 'pr'
          ? draft
            ? t('auto.components.TaskPage.draftPullRequestNumber', 'Draft pull request #{{number}}', {
                number: item.number
              })
            : t('auto.components.TaskPage.pullRequestNumber', 'Pull request #{{number}}', {
                number: item.number
              })
          : t('auto.components.TaskPage.issueNumber', 'Issue #{{number}}', { number: item.number })
      }
    >
      {item.type === 'pr' ? (
        draft ? (
          <GitPullRequestDraft
            className={cn('size-3', getTaskPageGitHubPRIconTone(item))}
            aria-hidden="true"
          />
        ) : (
          <GitPullRequest
            className={cn('size-3', getTaskPageGitHubPRIconTone(item))}
            aria-hidden="true"
          />
        )
      ) : (
        <CircleDot className="size-3" aria-hidden="true" />
      )}
      <span className="font-mono text-[11px] font-normal">#{item.number}</span>
    </span>
  )
}

/**
 * GitHub's cells for the shared columns. Every cell reads the shared `TaskRow` for
 * what the columns mean and falls back to the original item only for GitHub-only
 * presentation (glyph tone, row actions that need the full work item).
 */
export function useGitHubTaskCells(
  items: readonly GitHubWorkItem[],
  actions: {
    onOpen: (item: GitHubWorkItem, tab?: string) => void
    onStart: (item: GitHubWorkItem) => void
    onStartNew: (item: GitHubWorkItem) => void
    attachedWorkspaceLabel: (item: GitHubWorkItem) => string | null
  }
): TaskColumnCells {
  const t = useTranslate()
  const byId = new Map(items.map((item) => [item.id, item]))

  const itemOf = (row: TaskRow): GitHubWorkItem | null => byId.get(row.id) ?? null

  return {
    id: (row) => {
      const item = itemOf(row)
      return item ? <GitHubIdCell item={item} /> : null
    },
    title: (row) => (
      <div className="flex min-w-0 flex-col gap-1">
        <span className="min-w-0 truncate text-sm font-medium">{row.title}</span>
        {row.badges.length > 0 ? (
          <span className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            {row.badges.map((badge, index) =>
              badge.kind === 'label' ? (
                <span
                  key={`${badge.kind}-${badge.text}-${index}`}
                  className="rounded-full border border-border/40 bg-muted/30 px-1.5 py-0 text-[10px] text-muted-foreground"
                >
                  {badge.text}
                </span>
              ) : (
                <span key={`${badge.kind}-${index}`}>
                  {badge.kind === 'draft'
                    ? t('auto.components.TaskPage.054bf695cc', 'Draft')
                    : badge.text}
                </span>
              )
            )}
          </span>
        ) : null}
      </div>
    ),
    state: (row) => {
      const item = itemOf(row)
      return item ? <TaskPageGitHubWorkItemStateBadge item={item} /> : null
    },
    updated: (row) => (
      <span className="text-[11px] text-muted-foreground">{formatRelativeTime(row.updatedAt)}</span>
    ),
    actions: (row) => {
      const item = itemOf(row)
      if (!item) {
        return null
      }
      const attached = actions.attachedWorkspaceLabel(item)
      const isPr = item.type === 'pr'
      return (
        <div className="flex items-center justify-start gap-1 lg:justify-end">
          {isPr ? (
            <DropdownMenu modal={false}>
              <ButtonGroup>
                <Button
                  type="button"
                  variant={attached ? 'default' : 'outline'}
                  size="xs"
                  data-contextual-tour-target="tasks-start-workspace"
                  onClick={(event) => {
                    event.stopPropagation()
                    actions.onStart(item)
                  }}
                  className={cn(
                    'min-w-[72px] gap-1 font-semibold',
                    attached ? 'shadow-xs' : 'bg-background/80'
                  )}
                  aria-label={
                    attached
                      ? t('auto.components.TaskPage.67d881244c', 'Resume workspace attached to PR')
                      : t('auto.components.TaskPage.e4b29c5bcf', 'Start workspace from PR')
                  }
                >
                  {attached
                    ? t('auto.components.TaskPage.7753652524', 'Resume')
                    : t('auto.components.TaskPage.7d08e8be0f', 'Start')}
                  <ArrowRight className="size-3" />
                </Button>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant={attached ? 'default' : 'outline'}
                    size="icon-xs"
                    onClick={(event) => event.stopPropagation()}
                    className={cn(attached ? 'shadow-xs' : 'bg-background/80')}
                    aria-label={t('auto.components.TaskPage.7deb9e59a5', 'More PR actions')}
                  >
                    <ChevronDown className="size-3" />
                  </Button>
                </DropdownMenuTrigger>
              </ButtonGroup>
              <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
                {attached ? (
                  <DropdownMenuItem onSelect={() => actions.onStartNew(item)}>
                    <Plus className="size-4" />
                    {t('auto.components.TaskPage.b6329379ca', 'Start new workspace')}
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem onSelect={() => openAppHttpLink(item.url)}>
                  <ExternalLink className="size-4" />
                  {t('auto.components.TaskPage.c1d1600362', 'Open in browser')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button
              type="button"
              variant={attached ? 'default' : 'outline'}
              size="xs"
              data-contextual-tour-target="tasks-start-workspace"
              onClick={(event) => {
                event.stopPropagation()
                actions.onStart(item)
              }}
              className={cn(
                'min-w-[72px] gap-1 font-semibold',
                attached ? 'shadow-xs' : 'bg-background/80'
              )}
              aria-label={
                attached
                  ? t('auto.components.TaskPage.2193a99ec1', 'Open workspace attached to issue')
                  : t('auto.components.TaskPage.e104fa3d3d', 'Start workspace from issue')
              }
            >
              {attached
                ? t('auto.components.TaskPage.606a85c774', 'Open')
                : t('auto.components.TaskPage.7d08e8be0f', 'Start')}
              <ArrowRight className="size-3" />
            </Button>
          )}
          {isPr ? null : (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  onClick={(event) => event.stopPropagation()}
                  className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted/60 hover:text-foreground"
                  aria-label={t('auto.components.TaskPage.66ae7330f6', 'More actions')}
                >
                  <EllipsisVertical className="size-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
                {attached ? (
                  <DropdownMenuItem onSelect={() => actions.onStartNew(item)}>
                    <Plus className="size-4" />
                    {t('auto.components.TaskPage.b6329379ca', 'Start new workspace')}
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem onSelect={() => openAppHttpLink(item.url)}>
                  <ExternalLink className="size-4" />
                  {t('auto.components.TaskPage.c1d1600362', 'Open in browser')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )
    }
  }
}
