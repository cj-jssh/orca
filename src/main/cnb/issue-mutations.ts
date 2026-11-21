import type { HostedReviewExecutionOptions } from '../source-control/hosted-review-git-options'
import { getCnbRepoRef } from './repository-ref'
import { mapCnbIssueSummary, mapIssueComment, type RawCnbIssue } from './issue-mappers'
import { cnbIssueFailure, cnbIssueRepoPath, requestCnbIssueJson } from './issue-request'
import {
  CNB_ISSUE_FAILURE_COPY,
  type CnbAddIssueCommentArgs,
  type CnbAddIssueCommentResult,
  type CnbCreateIssueArgs,
  type CnbCreateIssueResult,
  type CnbUpdateIssueArgs,
  type CnbUpdateIssueResult
} from '../../shared/cnb/cnb-issues'

export async function createCnbIssue(
  args: CnbCreateIssueArgs,
  connectionId?: string | null,
  options: HostedReviewExecutionOptions = {}
): Promise<CnbCreateIssueResult> {
  const title = args.title.trim()
  if (!title) {
    return { ok: false, error: CNB_ISSUE_FAILURE_COPY.titleRequired, errorCode: 'titleRequired' }
  }
  const repo = await getCnbRepoRef(args.repoPath, connectionId, options.localGitExecOptions ?? {})
  if (!repo) {
    return { ok: false, error: CNB_ISSUE_FAILURE_COPY.rejected, errorCode: 'rejected' }
  }
  const body: Record<string, unknown> = { title }
  if (args.body?.trim()) {
    body.body = args.body
  }
  if (args.labels?.length) {
    body.labels = args.labels
  }
  if (args.priority) {
    body.priority = args.priority
  }
  if (args.assignees?.length) {
    body.assignees = args.assignees
  }
  if (args.invisible === true) {
    body.invisible = true
  }
  const result = await requestCnbIssueJson<RawCnbIssue>(`/${cnbIssueRepoPath(repo)}/-/issues`, {
    method: 'POST',
    body
  })
  if (!result.ok) {
    return cnbIssueFailure(result.error)
  }
  const issue = mapCnbIssueSummary(result.data, repo.slug)
  return issue
    ? { ok: true, issue }
    : { ok: false, error: CNB_ISSUE_FAILURE_COPY.rejected, errorCode: 'rejected' }
}

/**
 * Partial update of one issue. CNB answers PATCH (a PUT is 404), and every field the
 * caller omits keeps its stored value.
 */
export async function updateCnbIssue(
  args: CnbUpdateIssueArgs,
  connectionId?: string | null,
  options: HostedReviewExecutionOptions = {}
): Promise<CnbUpdateIssueResult> {
  const repo = await getCnbRepoRef(args.repoPath, connectionId, options.localGitExecOptions ?? {})
  if (!repo) {
    return { ok: false, error: CNB_ISSUE_FAILURE_COPY.rejected, errorCode: 'rejected' }
  }
  const body: Record<string, unknown> = {}
  if (args.title !== undefined) {
    const title = args.title.trim()
    if (!title) {
      return { ok: false, error: CNB_ISSUE_FAILURE_COPY.titleRequired, errorCode: 'titleRequired' }
    }
    body.title = title
  }
  if (args.body !== undefined) {
    body.body = args.body
  }
  if (args.state !== undefined) {
    body.state = args.state
  }
  if (args.labels !== undefined) {
    body.labels = args.labels
  }
  if (args.assignees !== undefined) {
    body.assignees = args.assignees
  }
  if (Object.keys(body).length === 0) {
    return { ok: false, error: CNB_ISSUE_FAILURE_COPY.rejected, errorCode: 'rejected' }
  }
  const result = await requestCnbIssueJson<RawCnbIssue>(
    `/${cnbIssueRepoPath(repo)}/-/issues/${encodeURIComponent(String(args.number))}`,
    { method: 'PATCH', body }
  )
  if (!result.ok) {
    return cnbIssueFailure(result.error)
  }
  const issue = mapCnbIssueSummary(result.data, repo.slug)
  return issue
    ? { ok: true, issue }
    : { ok: false, error: CNB_ISSUE_FAILURE_COPY.rejected, errorCode: 'rejected' }
}

export async function addCnbIssueComment(
  args: CnbAddIssueCommentArgs,
  connectionId?: string | null,
  options: HostedReviewExecutionOptions = {}
): Promise<CnbAddIssueCommentResult> {
  const body = args.body.trim()
  if (!body) {
    return {
      ok: false,
      error: CNB_ISSUE_FAILURE_COPY.commentRequired,
      errorCode: 'commentRequired'
    }
  }
  const repo = await getCnbRepoRef(args.repoPath, connectionId, options.localGitExecOptions ?? {})
  if (!repo) {
    return { ok: false, error: CNB_ISSUE_FAILURE_COPY.rejected, errorCode: 'rejected' }
  }
  const result = await requestCnbIssueJson<Parameters<typeof mapIssueComment>[0]>(
    `/${cnbIssueRepoPath(repo)}/-/issues/${encodeURIComponent(String(args.number))}/comments`,
    { method: 'POST', body: { body } }
  )
  if (!result.ok) {
    return cnbIssueFailure(result.error)
  }
  const comment = mapIssueComment(result.data)
  return comment
    ? { ok: true, comment }
    : { ok: false, error: CNB_ISSUE_FAILURE_COPY.rejected, errorCode: 'rejected' }
}
