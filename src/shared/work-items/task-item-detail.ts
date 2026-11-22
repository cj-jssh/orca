import type { ExecutionHostId } from '../execution-host/execution-host'
import type { GitHubWorkItem } from '../github/work-items/work-item-types'
import type { GitLabWorkItem } from '../gitlab/gitlab-types'
import type { CnbIssueSummary } from '../cnb/cnb-issues'
import type { GitLabProjectRef } from '../gitlab/gitlab-types'
import type { TaskProvider } from './task-providers'
import type { TaskSourceContext } from './task-source-context'

/**
 * The source-neutral detail of one work item.
 *
 * Every repository host has the same shape: a number, a title, an open/closed state, a
 * description, labels, assignees, a thread of comments, and a handful of writes over
 * them. Providers differ only in how they fetch and spell those, which is what an
 * adapter translates — so the panel is written once and a new source adds an adapter,
 * not a page.
 */

/** The terminal states every host shares. Hosts with extra states map them onto these. */
export type TaskItemDetailState = 'open' | 'closed'

export type TaskItemDetailComment = {
  id: string
  author: string | null
  avatarUrl: string | null
  body: string
  createdAt: string
}

export type TaskItemDetail = {
  /** Which adapter produced this, so the panel never branches on it for rendering. */
  provider: TaskProvider
  number: number
  title: string
  state: TaskItemDetailState
  url: string
  author: string | null
  labels: readonly string[]
  assignees: readonly string[]
  updatedAt: string
  body: string
  comments: readonly TaskItemDetailComment[]
}

/**
 * Which writes this item actually accepts. The panel hides a control whose capability
 * is false instead of sending a write the host would silently ignore — the same rule
 * the shared task table follows for columns.
 */
export type TaskItemDetailCapabilities = {
  title: boolean
  body: boolean
  state: boolean
  labels: boolean
  assignees: boolean
  comment: boolean
}

/**
 * Enough identity to reload and write one item. `repoPath` is what every host needs;
 * the rest is provider routing already stamped on the list row.
 */
export type TaskItemDetailRef = {
  provider: TaskProvider
  repoPath: string
  repoId?: string | null
  repoHostId?: ExecutionHostId
  number: number
  /** Issues and changes are different resources on GitLab, the same one on CNB. */
  kind: 'issue' | 'change'
  sourceContext?: TaskSourceContext | null
  projectRef?: GitLabProjectRef | null
  /**
   * The list row this ref came from, carried so a provider's rich sections can reuse
   * their own machinery instead of rebuilding identity. Only hosts whose sections need
   * it attach one; the neutral model never reads it.
   */
  row?: { github?: GitHubWorkItem; gitlab?: GitLabWorkItem; cnb?: CnbIssueSummary } | null
}

/** A partial write. An omitted field keeps its stored value. */
export type TaskItemDetailPatch = {
  title?: string
  body?: string
  state?: TaskItemDetailState
  labels?: string[]
  assignees?: string[]
}

export type TaskItemDetailLoadResult =
  | { ok: true; detail: TaskItemDetail }
  | { ok: false; error: string }

export type TaskItemDetailWriteResult = { ok: true } | { ok: false; error: string }

export type TaskItemDetailCommentResult =
  | { ok: true; comment: TaskItemDetailComment }
  | { ok: false; error: string }

/**
 * One adapter per source. `supports` decides routing, so a host with a richer surface
 * (a GitHub pull request, a GitLab merge request) can keep it without the panel
 * switching on the provider name.
 */
export type TaskItemDetailAdapter = {
  capabilities: (ref: TaskItemDetailRef) => TaskItemDetailCapabilities
  /** False when this source has no neutral surface for this kind yet. */
  supports: (ref: TaskItemDetailRef) => boolean
  load: (ref: TaskItemDetailRef) => Promise<TaskItemDetailLoadResult>
  save: (
    ref: TaskItemDetailRef,
    patch: TaskItemDetailPatch,
    current: TaskItemDetail
  ) => Promise<TaskItemDetailWriteResult>
  addComment: (ref: TaskItemDetailRef, body: string) => Promise<TaskItemDetailCommentResult>
}

/** Clamp a host's own state vocabulary onto the two the panel filters on. */
export function toTaskItemDetailState(value: unknown): TaskItemDetailState {
  return value === 'closed' || value === 'merged' ? 'closed' : 'open'
}

export function areTaskItemDetailRefsEqual(
  a: TaskItemDetailRef | null,
  b: TaskItemDetailRef | null
): boolean {
  if (!a || !b) {
    return a === b
  }
  return (
    a.provider === b.provider &&
    a.repoPath === b.repoPath &&
    a.repoId === b.repoId &&
    a.repoHostId === b.repoHostId &&
    a.number === b.number &&
    a.kind === b.kind
  )
}
