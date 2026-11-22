import type { TaskColumnCells } from './TaskTable'
import type { CnbIssueSummary } from '../../../../../shared/cnb/cnb-issues'
import type { GitLabWorkItem } from '../../../../../shared/gitlab/gitlab-types'
import type { TaskRow } from '../../../../../shared/work-items/task-row'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import { ArrowRight, CircleDot, ExternalLink, GitMerge } from 'lucide-react'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { formatRelativeTime } from '../task-page-source-context'

/** Shared id pill for the non-GitHub sources: an issue dot, or GitLab's merge glyph. */
function SimpleIdCell({ row }: { row: TaskRow }): React.JSX.Element {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-border/40 px-1.5 py-0.5 text-muted-foreground">
      {row.kind === 'change' ? (
        <GitMerge className="size-3" aria-hidden="true" />
      ) : (
        <CircleDot className="size-3" aria-hidden="true" />
      )}
      <span className="font-mono text-[11px] font-normal">
        {/* Why: GitLab writes MRs as !N and issues as #N, matching gitlab.com. */}
        {row.provider === 'gitlab' && row.kind === 'change' ? '!' : '#'}
        {row.number}
      </span>
    </span>
  )
}

function titleCell(row: TaskRow): React.ReactNode {
  return (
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
              <span key={`${badge.kind}-${index}`}>{badge.kind === 'draft' ? '' : badge.text}</span>
            )
          )}
        </span>
      ) : null}
    </div>
  )
}

function updatedCell(row: TaskRow): React.ReactNode {
  return (
    <span className="text-[11px] text-muted-foreground">
      {row.updatedAt ? formatRelativeTime(row.updatedAt) : ''}
    </span>
  )
}

/**
 * The row's action, the same pill every source shows: Start — or Open/Resume when a
 * workspace is already attached — beside the open-on-host shortcut.
 */
function StartActionCell({
  row,
  onUse,
  attached,
  disabled,
  disabledHint
}: {
  row: TaskRow
  onUse: () => void
  /** A workspace is already linked to this row, so the pill reads Open/Resume. */
  attached?: string | null
  disabled?: boolean
  disabledHint?: string
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="flex items-center justify-end gap-1">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant={attached ? 'default' : 'outline'}
            size="xs"
            data-contextual-tour-target="tasks-start-workspace"
            disabled={disabled}
            onClick={(event) => {
              event.stopPropagation()
              onUse()
            }}
            className={cn(
              'min-w-[72px] gap-1 font-semibold',
              attached ? 'shadow-xs' : 'bg-background/80'
            )}
            aria-label={
              row.kind === 'change'
                ? t(
                    'auto.components.TaskPage.startWorkspaceFromMr',
                    'Start workspace from MR {{number}}',
                    {
                      number: row.number
                    }
                  )
                : t(
                    'auto.components.TaskPage.startWorkspaceFromIssue',
                    'Start workspace from issue {{number}}',
                    { number: row.number }
                  )
            }
          >
            {attached
              ? row.kind === 'change'
                ? t('auto.components.TaskPage.7753652524', 'Resume')
                : t('auto.components.TaskPage.606a85c774', 'Open')
              : t('auto.components.TaskPage.7d08e8be0f', 'Start')}
            <ArrowRight className="size-3" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          {disabled && disabledHint
            ? disabledHint
            : attached
              ? t(
                  'auto.components.TaskPage.attachedWorkspaceTitle',
                  'Open the workspace attached to this row'
                )
              : t('auto.components.TaskPage.9497f2787c', 'Start workspace')}
        </TooltipContent>
      </Tooltip>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          openAppHttpLink(row.url, { event })
        }}
        aria-label={
          row.provider === 'cnb'
            ? t('auto.components.TaskPage.cnbOpenInCnb', 'Open in CNB')
            : t('auto.components.TaskPage.bcdc1330b2', 'Open in GitLab')
        }
        className={cn('text-muted-foreground hover:text-foreground')}
      >
        <ExternalLink className="size-3.5" />
      </button>
    </div>
  )
}

/** The kind + state cell both non-GitHub sources show, in the shared column set. */
function StateCell({ row }: { row: TaskRow }): React.JSX.Element {
  const t = useTranslate()
  return (
    <span className="text-xs text-muted-foreground">
      {row.kind === 'change'
        ? t('auto.components.TaskPage.e224d76876', 'MR')
        : t('auto.components.TaskPage.b1eaa18ace', 'Issue')}{' '}
      ·{' '}
      {row.state === 'closed'
        ? t('auto.components.TaskPage.d09bf34db7', 'Closed')
        : t('auto.components.TaskPage.606a85c774', 'Open')}
    </span>
  )
}

/** GitLab's cells: issues and MRs share the shared column set. */
export function useGitLabTaskCells(args: {
  onUse: (item: GitLabWorkItem) => void
  byId: ReadonlyMap<string, GitLabWorkItem>
  /** The workspace label already linked to an item, so its pill reads Open/Resume. */
  attachedLabel?: (item: GitLabWorkItem) => string | null
}): TaskColumnCells {
  return {
    id: (row) => <SimpleIdCell row={row} />,
    title: (row) => titleCell(row),
    state: (row) => <StateCell row={row} />,
    updated: (row) => updatedCell(row),
    actions: (row) => {
      const item = args.byId.get(row.id)
      return item ? (
        <StartActionCell
          row={row}
          onUse={() => args.onUse(item)}
          attached={args.attachedLabel?.(item) ?? null}
        />
      ) : null
    }
  }
}

/** CNB's cells: issues only, and a row whose repository is not in Orca cannot start a workspace. */
export function useCnbTaskCells<T extends CnbIssueSummary>(args: {
  onUse: (item: T) => void
  byId: ReadonlyMap<string, T>
  disabledHint: string
  attachedLabel?: (item: T) => string | null
}): TaskColumnCells {
  return {
    id: (row) => <SimpleIdCell row={row} />,
    title: (row) => titleCell(row),
    state: (row) => <StateCell row={row} />,
    updated: (row) => updatedCell(row),
    actions: (row) => {
      const item = args.byId.get(row.id)
      if (!item) {
        return null
      }
      const unlinked = row.repoId === null
      return (
        <StartActionCell
          row={row}
          onUse={() => args.onUse(item)}
          attached={args.attachedLabel?.(item) ?? null}
          disabled={unlinked}
          disabledHint={args.disabledHint}
        />
      )
    }
  }
}
