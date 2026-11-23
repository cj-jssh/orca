import type { HostedReviewExecutionOptions } from '../source-control/hosted-review-git-options'
import { getCnbRepoRef, type CnbRepoRef } from './repository-ref'
import {
  mapCnbIssueSummary,
  mapIssueDetail,
  type RawCnbIssue,
  type RawCnbIssueComment
} from './issue-mappers'
import { cnbIssueFailure, cnbIssueRepoPath, requestCnbIssueJson } from './issue-request'
import {
  CNB_ISSUE_FAILURE_COPY,
  type CnbIssueDetailResult,
  type CnbIssueListResult,
  type CnbIssueState,
  type CnbIssueSummary,
  type CnbIssueContextResult,
  type CnbMyIssuesArgs,
  type CnbRepoIssuesArgs
} from '../../shared/cnb/cnb-issues'

const DEFAULT_PAGE_SIZE = 30

/** CNB answers an empty 2xx body for "nothing here"; treat it as an empty list. */
function asIssueArray(data: RawCnbIssue[] | undefined): RawCnbIssue[] {
  return Array.isArray(data) ? data : []
}

function listSearchParams(args: {
  state?: CnbIssueState
  keyword?: string
  page?: number
  pageSize?: number
}): Record<string, string | number> {
  const params: Record<string, string | number> = {
    page: Math.max(1, args.page ?? 1),
    page_size: Math.max(1, args.pageSize ?? DEFAULT_PAGE_SIZE)
  }
  if (args.state) {
    params.state = args.state
  }
  if (args.keyword?.trim()) {
    params.keyword = args.keyword.trim()
  }
  return params
}

export async function listCnbRepoIssues(
  args: CnbRepoIssuesArgs,
  connectionId?: string | null,
  options: HostedReviewExecutionOptions = {}
): Promise<CnbIssueListResult> {
  const repo = await getCnbRepoRef(args.repoPath, connectionId, options.localGitExecOptions ?? {})
  if (!repo) {
    return { ok: false, error: CNB_ISSUE_FAILURE_COPY.rejected, errorCode: 'rejected' }
  }
  const result = await requestCnbIssueJson<RawCnbIssue[]>(`/${cnbIssueRepoPath(repo)}/-/issues`, {
    searchParams: listSearchParams(args)
  })
  if (!result.ok) {
    return cnbIssueFailure(result.error)
  }
  return {
    ok: true,
    issues: asIssueArray(result.data)
      .map((raw) => mapCnbIssueSummary(raw, repo.slug))
      .filter((issue): issue is CnbIssueSummary => issue !== null)
  }
}

export async function listCnbMyIssues(args: CnbMyIssuesArgs): Promise<CnbIssueListResult> {
  const params: Record<string, string | number> = {
    filter: args.filter,
    page: Math.max(1, args.page ?? 1),
    page_size: Math.max(1, args.pageSize ?? DEFAULT_PAGE_SIZE)
  }
  if (args.state) {
    params.state = args.state
  }
  const result = await requestCnbIssueJson<RawCnbIssue[]>('/user/issues', { searchParams: params })
  if (!result.ok) {
    return cnbIssueFailure(result.error)
  }
  return {
    ok: true,
    issues: asIssueArray(result.data)
      .map((raw) => mapCnbIssueSummary(raw, raw.repo?.path?.trim() || null))
      .filter((issue): issue is CnbIssueSummary => issue !== null)
  }
}

export async function getCnbIssue(
  args: { repoPath: string; number: number },
  connectionId?: string | null,
  options: HostedReviewExecutionOptions = {}
): Promise<CnbIssueDetailResult> {
  const repo = await getCnbRepoRef(args.repoPath, connectionId, options.localGitExecOptions ?? {})
  if (!repo) {
    return { ok: false, error: CNB_ISSUE_FAILURE_COPY.rejected, errorCode: 'rejected' }
  }
  const result = await requestCnbIssueJson<RawCnbIssue>(
    `/${cnbIssueRepoPath(repo)}/-/issues/${encodeURIComponent(String(args.number))}`
  )
  if (!result.ok) {
    return cnbIssueFailure(result.error)
  }
  // Why one round trip: the detail panel shows the description and the comments together, so a
  // second read after the first would only add a frame where the panel looks empty.
  const comments = await listCnbIssueComments(repo, args.number)
  const issue = mapIssueDetail(result.data, repo.slug, comments)
  return issue
    ? { ok: true, issue }
    : { ok: false, error: CNB_ISSUE_FAILURE_COPY.rejected, errorCode: 'rejected' }
}

async function listCnbIssueComments(
  repo: CnbRepoRef,
  number: number
): Promise<RawCnbIssueComment[]> {
  const result = await requestCnbIssueJson<RawCnbIssueComment[]>(
    `/${cnbIssueRepoPath(repo)}/-/issues/${encodeURIComponent(String(number))}/comments`,
    { searchParams: { page: 1, page_size: 50 } }
  )
  // Why: a failed comment read must not fail the issue; the panel then shows an empty thread.
  return result.ok && Array.isArray(result.data) ? result.data : []
}

/**
 * Stitches the issue and its comments into one markdown block, so starting a
 * workspace from a CNB issue gives the agent the same context as a GitHub one.
 */
export async function buildCnbIssueContext(
  args: { repoPath: string; number: number },
  connectionId?: string | null,
  options: HostedReviewExecutionOptions = {}
): Promise<CnbIssueContextResult> {
  const detail = await getCnbIssue(args, connectionId, options)
  if (!detail.ok) {
    return detail
  }
  const issue = detail.issue
  const lines = [
    `# CNB issue #${issue.number}: ${issue.title}`,
    '',
    `- URL: ${issue.url}`,
    `- State: ${issue.state}`,
    ...(issue.priority ? [`- Priority: ${issue.priority}`] : []),
    ...(issue.labels.length > 0 ? [`- Labels: ${issue.labels.join(', ')}`] : []),
    ...(issue.assignees.length > 0 ? [`- Assignees: ${issue.assignees.join(', ')}`] : []),
    ...(issue.author ? [`- Author: ${issue.author}`] : []),
    '',
    '## Description',
    '',
    issue.body.trim() || '_(empty)_'
  ]
  // Why the detail's own comments: the read above already fetched them, so this needs no second round trip.
  if (issue.comments.length > 0) {
    lines.push('', '## Comments', '')
    for (const comment of issue.comments) {
      lines.push(
        `### ${comment.author ?? 'unknown'}${comment.createdAt ? ` · ${comment.createdAt}` : ''}`,
        ''
      )
      lines.push(comment.body.trim() || '_(empty)_', '')
    }
  }
  return { ok: true, markdown: lines.join('\n'), issue }
}
