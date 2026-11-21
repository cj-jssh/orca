import type {
  GitLabIssueUpdate,
  GitLabMRUpdate,
  GitLabWorkItem
} from '../../../../../shared/gitlab/gitlab-types'
import type {
  TaskItemDetail,
  TaskItemDetailAdapter,
  TaskItemDetailCommentResult,
  TaskItemDetailLoadResult,
  TaskItemDetailPatch,
  TaskItemDetailRef,
  TaskItemDetailWriteResult
} from '../../../../../shared/work-items/task-item-detail'
import { toTaskItemDetailState } from '../../../../../shared/work-items/task-item-detail'
import { gitLabApiFor } from '@/runtime/repository-gitlab/gitlab-owner-api'

function selectorFor(ref: TaskItemDetailRef) {
  return {
    repoPath: ref.repoPath,
    ...(ref.repoId ? { repoId: ref.repoId } : {}),
    ...(ref.repoHostId ? { repoOwnerExecutionHostId: ref.repoHostId } : {}),
    ...(ref.sourceContext ? { sourceContext: ref.sourceContext } : {})
  }
}

/** GitLab spells "closed" as `opened`/`closed` for issues and adds `merged` for MRs. */
function itemState(item: Pick<GitLabWorkItem, 'state'>): 'open' | 'closed' {
  return toTaskItemDetailState(item.state)
}

/** Only the labels the person actually changed are sent, because glab takes +/- deltas. */
function labelDelta(current: readonly string[], next: readonly string[]) {
  const currentKeys = new Set(current.map((label) => label.toLowerCase()))
  const nextKeys = new Set(next.map((label) => label.toLowerCase()))
  return {
    addLabels: next.filter((label) => !currentKeys.has(label.toLowerCase())),
    removeLabels: current.filter((label) => !nextKeys.has(label.toLowerCase()))
  }
}

function assigneeDelta(current: readonly string[], next: readonly string[]) {
  const currentKeys = new Set(current.map((name) => name.toLowerCase()))
  const nextKeys = new Set(next.map((name) => name.toLowerCase()))
  return {
    addAssignees: next.filter((name) => !currentKeys.has(name.toLowerCase())),
    removeAssignees: current.filter((name) => !nextKeys.has(name.toLowerCase()))
  }
}

/**
 * GitLab's slice of the neutral detail surface.
 *
 * An issue is one resource with one update call; a merge request splits its state
 * across close/reopen and its fields across update, so the adapter composes the calls
 * the panel's single "save" needs.
 */
export const gitlabTaskItemDetailAdapter: TaskItemDetailAdapter = {
  // Why issues only for now: a merge request's files, pipeline and reviewers belong to the
  // richer GitLab dialog, which keeps them until the neutral model expresses those facts.
  supports: (ref) => ref.provider === 'gitlab' && ref.kind === 'issue',

  capabilities: (ref) => ({
    title: true,
    body: true,
    // Why: a merge request's close/reopen goes through the MR state calls, not update.
    state: true,
    labels: true,
    // Why: glab edits issue assignees only; MRs have reviewers instead.
    assignees: ref.kind === 'issue',
    comment: true
  }),

  async load(ref: TaskItemDetailRef): Promise<TaskItemDetailLoadResult> {
    const selector = selectorFor(ref)
    const details = await gitLabApiFor(selector).workItemDetails({
      ...selector,
      iid: ref.number,
      type: ref.kind === 'change' ? 'mr' : 'issue'
    })
    if (!details) {
      return { ok: false, error: 'Could not load this work item.' }
    }
    return {
      ok: true,
      detail: {
        provider: 'gitlab',
        number: details.item.number,
        title: details.item.title,
        state: itemState(details.item),
        url: details.item.url,
        author: details.item.author,
        labels: details.item.labels ?? [],
        assignees: details.assignees ?? [],
        updatedAt: details.item.updatedAt,
        body: details.body,
        comments: details.comments.map((comment) => ({
          id: String(comment.id),
          author: comment.author || null,
          avatarUrl: comment.authorAvatarUrl || null,
          body: comment.body,
          createdAt: comment.createdAt
        }))
      }
    }
  },

  async save(
    ref: TaskItemDetailRef,
    patch: TaskItemDetailPatch,
    current: TaskItemDetail
  ): Promise<TaskItemDetailWriteResult> {
    const selector = selectorFor(ref)
    const api = gitLabApiFor(selector)
    const labels = patch.labels === undefined ? null : labelDelta(current.labels, patch.labels)
    const assignees =
      patch.assignees === undefined ? null : assigneeDelta(current.assignees, patch.assignees)

    if (ref.kind === 'change') {
      const updates: GitLabMRUpdate = {}
      if (patch.title !== undefined) {
        updates.title = patch.title
      }
      if (patch.body !== undefined) {
        updates.body = patch.body
      }
      if (labels && labels.addLabels.length > 0) {
        updates.addLabels = labels.addLabels
      }
      if (labels && labels.removeLabels.length > 0) {
        updates.removeLabels = labels.removeLabels
      }
      if (Object.keys(updates).length > 0) {
        const result = await api.updateMR({ ...selector, iid: ref.number, updates })
        if (!result.ok) {
          return { ok: false, error: result.error }
        }
      }
      if (patch.state !== undefined && patch.state !== current.state) {
        const result =
          patch.state === 'closed'
            ? await api.closeMR({ ...selector, iid: ref.number })
            : await api.reopenMR({ ...selector, iid: ref.number })
        if (!result.ok) {
          return { ok: false, error: result.error }
        }
      }
      return { ok: true }
    }

    const updates: GitLabIssueUpdate = {}
    if (patch.title !== undefined) {
      updates.title = patch.title
    }
    if (patch.body !== undefined) {
      updates.body = patch.body
    }
    if (patch.state !== undefined) {
      updates.state = patch.state === 'closed' ? 'closed' : 'opened'
    }
    if (labels && labels.addLabels.length > 0) {
      updates.addLabels = labels.addLabels
    }
    if (labels && labels.removeLabels.length > 0) {
      updates.removeLabels = labels.removeLabels
    }
    if (assignees && assignees.addAssignees.length > 0) {
      updates.addAssignees = assignees.addAssignees
    }
    if (assignees && assignees.removeAssignees.length > 0) {
      updates.removeAssignees = assignees.removeAssignees
    }
    if (Object.keys(updates).length === 0) {
      return { ok: true }
    }
    const result = await api.updateIssue({ ...selector, number: ref.number, updates })
    return result.ok ? { ok: true } : { ok: false, error: result.error }
  },

  async addComment(ref: TaskItemDetailRef, body: string): Promise<TaskItemDetailCommentResult> {
    const selector = selectorFor(ref)
    const api = gitLabApiFor(selector)
    const result =
      ref.kind === 'change'
        ? await api.addMRComment({ ...selector, iid: ref.number, body })
        : await api.addIssueComment({ ...selector, number: ref.number, body })
    if (!result.ok) {
      return { ok: false, error: result.error }
    }
    const comment = result.comment
    return {
      ok: true,
      comment: {
        id: String(comment.id),
        author: comment.author || null,
        avatarUrl: comment.authorAvatarUrl || null,
        body: comment.body,
        createdAt: comment.createdAt
      }
    }
  }
}
