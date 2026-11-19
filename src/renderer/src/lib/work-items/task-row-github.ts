import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import type {
  TaskRow,
  TaskRowBadge,
  TaskRowChecks,
  TaskRowPerson,
  TaskRowReview
} from '../../../../shared/work-items/task-row'

function personFrom(login: string, avatarUrl?: string | null): TaskRowPerson {
  return { label: login, avatarUrl: avatarUrl ?? null }
}

function assigneeOf(item: GitHubWorkItem): TaskRowPerson | null {
  const [first] = item.assignees ?? []
  return first ? personFrom(first.login, first.avatarUrl) : null
}

function badgesOf(item: GitHubWorkItem, delta: string | null): TaskRowBadge[] {
  const badges: TaskRowBadge[] = []
  if (item.state === 'draft') {
    badges.push({ kind: 'draft' })
  }
  for (const label of item.labels.slice(0, 3)) {
    badges.push({ kind: 'label', text: label })
  }
  if (delta) {
    badges.push({ kind: 'delta', text: delta })
  }
  return badges
}

/** GitHub reports `none` when a change has no checks at all; the shared model says null for that. */
function checksOf(item: GitHubWorkItem): TaskRowChecks {
  const summary = item.checksSummary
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

function reviewOf(item: GitHubWorkItem): TaskRowReview {
  const decision =
    item.reviewDecision === 'APPROVED'
      ? 'approved'
      : item.reviewDecision === 'CHANGES_REQUESTED'
        ? 'changes-requested'
        : item.reviewDecision === 'REVIEW_REQUIRED'
          ? 'review-required'
          : null
  return {
    decision,
    requestedFrom: (item.reviewRequests ?? []).map((user) =>
      personFrom(user.login, user.avatarUrl)
    ),
    answeredBy: (item.latestReviews ?? []).map((review) =>
      personFrom(review.login, review.avatarUrl)
    )
  }
}

/**
 * Normalize one GitHub work item onto the shared row.
 *
 * `delta` is the already-formatted added/removed summary, because formatting is a
 * presentation concern the cell owns; passing the raw counts here would put copy in
 * the model.
 */
export function gitHubWorkItemToTaskRow(item: GitHubWorkItem, delta: string | null): TaskRow {
  const kind = item.type === 'pr' ? 'change' : 'issue'
  return {
    id: item.id,
    provider: 'github',
    kind,
    number: item.number,
    title: item.title,
    // `draft` is an open change; the draft badge already says so.
    state: item.state === 'closed' || item.state === 'merged' ? 'closed' : 'open',
    assignee: assigneeOf(item),
    updatedAt: item.updatedAt,
    url: item.url,
    repoId: item.repoId ?? null,
    badges: badgesOf(item, kind === 'change' ? delta : null),
    change:
      kind === 'change'
        ? {
            review: reviewOf(item),
            checks: checksOf(item),
            merge: {
              mergeable:
                item.mergeable === 'MERGEABLE'
                  ? true
                  : item.mergeable === 'CONFLICTING'
                    ? false
                    : null,
              // GitHub answers `mergeable` only after computing it; an unknown state is not a yes.
              canMerge: item.mergeable === 'MERGEABLE'
            }
          }
        : null
  }
}
