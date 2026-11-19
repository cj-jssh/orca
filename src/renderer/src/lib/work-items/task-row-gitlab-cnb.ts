import type { GitLabWorkItem } from '../../../../shared/gitlab/gitlab-types'
import type { CnbIssueSummary } from '../../../../shared/cnb/cnb-issues'
import type { TaskRow, TaskRowBadge, TaskRowChecks, TaskRowPerson } from '../../../../shared/work-items/task-row'

function personFrom(login: string, avatarUrl?: string | null): TaskRowPerson {
  return { label: login, avatarUrl: avatarUrl ?? null }
}

/** GitLab reports `none` when an MR has no pipeline; the shared model says null for that. */
function checksOf(summary: GitLabWorkItem['checksSummary']): TaskRowChecks {
  if (!summary) {
    return { total: 0, passing: 0, failing: 0, pending: 0, status: null }
  }
  return {
    total: summary.total,
    passing: summary.passed,
    failing: summary.failed,
    pending: summary.pending,
    status: summary.state === 'none' ? null : summary.state
  }
}

function badgesOf(item: GitLabWorkItem): TaskRowBadge[] {
  const badges: TaskRowBadge[] = []
  if (item.state === 'draft') {
    badges.push({ kind: 'draft' })
  }
  for (const label of item.labels.slice(0, 3)) {
    badges.push({ kind: 'label', text: label })
  }
  return badges
}

/**
 * Normalize one GitLab work item onto the shared row.
 *
 * GitLab reports reviewers as a count rather than a list on list rows, so the review
 * cell shows the count and no names — the shared model carries an empty list instead
 * of inventing people it does not know.
 */
export function gitLabWorkItemToTaskRow(item: GitLabWorkItem): TaskRow {
  const kind = item.type === 'mr' ? 'change' : 'issue'
  return {
    id: `${item.repoId}:${item.type}:${item.number}`,
    provider: 'gitlab',
    kind,
    number: item.number,
    title: item.title,
    // `locked` and `draft` are both open: neither has been closed.
    state: item.state === 'closed' || item.state === 'merged' ? 'closed' : 'open',
    assignee: null,
    updatedAt: item.updatedAt,
    url: item.url,
    repoId: item.repoId ?? null,
    badges: badgesOf(item),
    change:
      kind === 'change'
        ? {
            review: {
              decision:
                item.reviewDecision === 'approved'
                  ? 'approved'
                  : item.reviewDecision === 'changes_requested'
                    ? 'changes-requested'
                    : item.reviewDecision === 'review_required'
                      ? 'review-required'
                      : null,
              requestedFrom: [],
              answeredBy: []
            },
            checks: checksOf(item.checksSummary),
            merge: {
              mergeable:
                item.mergeable === 'MERGEABLE'
                  ? true
                  : item.mergeable === 'CONFLICTING'
                    ? false
                    : null,
              canMerge: item.mergeable === 'MERGEABLE'
            }
          }
        : null
  }
}

/** CNB issues have no change kind, no review, and no checks. `repoId` comes from the row's
 * stamped project, so an issue whose repository is not in Orca still renders but cannot start. */
export function cnbIssueToTaskRow(issue: CnbIssueSummary & { repoId?: string | null }): TaskRow {
  const [firstAssignee] = issue.assignees
  return {
    id: `${issue.repoSlug ?? ''}:${issue.number}`,
    provider: 'cnb',
    kind: 'issue',
    number: issue.number,
    title: issue.title,
    state: issue.state === 'closed' ? 'closed' : 'open',
    assignee: firstAssignee ? personFrom(firstAssignee) : null,
    updatedAt: issue.updatedAt,
    url: issue.url,
    repoId: issue.repoId ?? null,
    badges: issue.labels.slice(0, 3).map((label) => ({ kind: 'label' as const, text: label })),
    change: null
  }
}
