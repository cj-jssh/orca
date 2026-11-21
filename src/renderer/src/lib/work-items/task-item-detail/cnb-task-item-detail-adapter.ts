import type {
  TaskItemDetailAdapter,
  TaskItemDetailCommentResult,
  TaskItemDetailLoadResult,
  TaskItemDetailPatch,
  TaskItemDetailRef,
  TaskItemDetailWriteResult
} from '../../../../../shared/work-items/task-item-detail'
import { toTaskItemDetailState } from '../../../../../shared/work-items/task-item-detail'
import {
  addCnbIssueComment,
  getCnbIssue,
  updateCnbIssue
} from '@/lib/work-items/cnb/cnb-issue-client'

/**
 * CNB's slice of the neutral detail surface.
 *
 * CNB has one issue resource per repository, so the patch is sent as a full replacement
 * of the fields it carries (labels/assignees included) and everything else keeps its
 * stored value — that is what its PATCH does.
 */
export const cnbTaskItemDetailAdapter: TaskItemDetailAdapter = {
  supports: (ref) => ref.provider === 'cnb' && ref.kind === 'issue',

  capabilities: () => ({
    title: true,
    body: true,
    state: true,
    labels: true,
    assignees: true,
    comment: true
  }),

  async load(ref: TaskItemDetailRef): Promise<TaskItemDetailLoadResult> {
    const result = await getCnbIssue({ repoPath: ref.repoPath, number: ref.number })
    if (!result.ok) {
      return { ok: false, error: result.error }
    }
    const issue = result.issue
    return {
      ok: true,
      detail: {
        provider: 'cnb',
        number: issue.number,
        title: issue.title,
        state: toTaskItemDetailState(issue.state),
        url: issue.url,
        author: issue.author,
        labels: issue.labels,
        assignees: issue.assignees,
        updatedAt: issue.updatedAt,
        body: issue.body,
        comments: issue.comments.map((comment) => ({
          id: comment.id,
          author: comment.author,
          avatarUrl: null,
          body: comment.body,
          createdAt: comment.createdAt
        }))
      }
    }
  },

  async save(
    ref: TaskItemDetailRef,
    patch: TaskItemDetailPatch
  ): Promise<TaskItemDetailWriteResult> {
    const result = await updateCnbIssue({
      repoPath: ref.repoPath,
      number: ref.number,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.body !== undefined ? { body: patch.body } : {}),
      ...(patch.state !== undefined ? { state: patch.state } : {}),
      ...(patch.labels !== undefined ? { labels: patch.labels } : {}),
      ...(patch.assignees !== undefined ? { assignees: patch.assignees } : {})
    })
    return result.ok ? { ok: true } : { ok: false, error: result.error }
  },

  async addComment(ref: TaskItemDetailRef, body: string): Promise<TaskItemDetailCommentResult> {
    const result = await addCnbIssueComment({
      repoPath: ref.repoPath,
      number: ref.number,
      body
    })
    return result.ok
      ? {
          ok: true,
          comment: {
            id: result.comment.id,
            author: result.comment.author,
            avatarUrl: null,
            body: result.comment.body,
            createdAt: result.comment.createdAt
          }
        }
      : { ok: false, error: result.error }
  }
}
