import { describe, expect, it } from 'vitest'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import type { GitLabWorkItem } from '../../../../shared/gitlab/gitlab-types'
import type { CnbIssueSummary } from '../../../../shared/cnb/cnb-issues'
import {
  getTaskColumnGrid,
  getTaskColumns,
  TASK_COLUMNS
} from '../../../../shared/work-items/task-row'
import { gitHubWorkItemToTaskRow } from './task-row-github'
import { cnbIssueToTaskRow, gitLabWorkItemToTaskRow } from './task-row-gitlab-cnb'

const githubIssue = {
  id: 'I_1',
  type: 'issue',
  number: 42,
  title: 'Flaky login',
  state: 'open',
  url: 'https://github.com/acme/api/issues/42',
  labels: ['bug', 'p1', 'auth', 'ignored-fourth'],
  updatedAt: '2026-01-02T03:04:05Z',
  author: 'cj-jssh',
  repoId: 'repo-1',
  assignees: [{ login: 'alice', avatarUrl: 'https://a/alice.png' }]
} as unknown as GitHubWorkItem

const githubPr = {
  ...githubIssue,
  id: 'PR_9',
  type: 'pr',
  number: 9,
  state: 'draft',
  assignees: [],
  reviewDecision: 'CHANGES_REQUESTED',
  reviewRequests: [{ login: 'bob', avatarUrl: null }],
  latestReviews: [{ login: 'carol', avatarUrl: 'https://a/carol.png' }],
  checksSummary: { state: 'failure', total: 5, passed: 3, failed: 1, pending: 1, neutral: 0 },
  mergeable: 'CONFLICTING'
} as unknown as GitHubWorkItem

describe('GitHub row normalization', () => {
  it('carries the issue facts the columns read', () => {
    expect(gitHubWorkItemToTaskRow(githubIssue, null)).toEqual({
      id: 'I_1',
      provider: 'github',
      kind: 'issue',
      number: 42,
      title: 'Flaky login',
      state: 'open',
      assignee: { label: 'alice', avatarUrl: 'https://a/alice.png' },
      updatedAt: '2026-01-02T03:04:05Z',
      url: 'https://github.com/acme/api/issues/42',
      repoId: 'repo-1',
      // Three labels at most: the title cell has no room for more.
      badges: [
        { kind: 'label', text: 'bug' },
        { kind: 'label', text: 'p1' },
        { kind: 'label', text: 'auth' }
      ],
      change: null
    })
  })

  it('carries the change facts and maps GitHub states onto the shared vocabulary', () => {
    const row = gitHubWorkItemToTaskRow(githubPr, '+12 -3')
    expect(row.state).toBe('open')
    expect(row.change).toEqual({
      review: {
        decision: 'changes-requested',
        requestedFrom: [{ label: 'bob', avatarUrl: null }],
        answeredBy: [{ label: 'carol', avatarUrl: 'https://a/carol.png' }]
      },
      checks: { total: 5, passing: 3, failing: 1, pending: 1, status: 'failure' },
      merge: { mergeable: false, canMerge: false }
    })
    expect(row.badges).toEqual([
      { kind: 'draft' },
      { kind: 'label', text: 'bug' },
      { kind: 'label', text: 'p1' },
      { kind: 'label', text: 'auth' },
      { kind: 'delta', text: '+12 -3' }
    ])
  })

  it('treats a merged change as closed and an uncomputed merge as not mergeable', () => {
    const merged = gitHubWorkItemToTaskRow(
      { ...githubPr, state: 'merged', mergeable: 'UNKNOWN' } as unknown as GitHubWorkItem,
      null
    )
    expect(merged.state).toBe('closed')
    expect(merged.change?.merge).toEqual({ mergeable: null, canMerge: false })
  })

  it('reports no checks as null rather than a zero-count failure', () => {
    const row = gitHubWorkItemToTaskRow(
      {
        ...githubPr,
        checksSummary: { state: 'none', total: 0, passed: 0, failed: 0, pending: 0, neutral: 0 }
      } as unknown as GitHubWorkItem,
      null
    )
    expect(row.change?.checks.status).toBeNull()
  })
})

const gitlabMr = {
  id: 'mr-7',
  type: 'mr',
  number: 7,
  title: 'Add CNB support',
  state: 'opened',
  url: 'https://gitlab.com/acme/api/-/merge_requests/7',
  labels: ['feature'],
  updatedAt: '2026-02-03T04:05:06Z',
  author: 'cj-jssh',
  repoId: 'repo-2',
  reviewDecision: 'approved',
  checksSummary: { state: 'success', total: 2, passed: 2, failed: 0, pending: 0, neutral: 0 },
  mergeable: 'MERGEABLE'
} as unknown as GitLabWorkItem

describe('GitLab row normalization', () => {
  it('maps the MR onto the same row the GitHub change produces', () => {
    const row = gitLabWorkItemToTaskRow(gitlabMr)
    expect(row).toEqual({
      id: 'repo-2:mr:7',
      provider: 'gitlab',
      kind: 'change',
      number: 7,
      title: 'Add CNB support',
      state: 'open',
      assignee: null,
      updatedAt: '2026-02-03T04:05:06Z',
      url: 'https://gitlab.com/acme/api/-/merge_requests/7',
      repoId: 'repo-2',
      badges: [{ kind: 'label', text: 'feature' }],
      change: {
        review: { decision: 'approved', requestedFrom: [], answeredBy: [] },
        checks: { total: 2, passing: 2, failing: 0, pending: 0, status: 'success' },
        merge: { mergeable: true, canMerge: true }
      }
    })
  })

  it('treats locked and draft as open, and merged as closed', () => {
    expect(gitLabWorkItemToTaskRow({ ...gitlabMr, state: 'draft' }).state).toBe('open')
    expect(gitLabWorkItemToTaskRow({ ...gitlabMr, state: 'locked' }).state).toBe('open')
    expect(gitLabWorkItemToTaskRow({ ...gitlabMr, state: 'merged' }).state).toBe('closed')
  })
})

const cnbIssue = {
  number: 12,
  title: 'Crash on start',
  state: 'closed',
  url: 'https://cnb.cool/acme/api/-/issues/12',
  repoSlug: 'acme/api',
  updatedAt: '2026-03-04T05:06:07Z',
  labels: ['bug'],
  priority: 'high',
  assignees: ['alice', 'bob'],
  author: 'cj-jssh',
  commentCount: 3
} as unknown as CnbIssueSummary

describe('CNB row normalization', () => {
  it('maps the issue onto the shared row with no change facts', () => {
    expect(cnbIssueToTaskRow(cnbIssue)).toEqual({
      id: 'acme/api:12',
      provider: 'cnb',
      kind: 'issue',
      number: 12,
      title: 'Crash on start',
      state: 'closed',
      assignee: { label: 'alice', avatarUrl: null },
      updatedAt: '2026-03-04T05:06:07Z',
      url: 'https://cnb.cool/acme/api/-/issues/12',
      repoId: null,
      badges: [{ kind: 'label', text: 'bug' }],
      change: null
    })
  })

  it('reports no assignee when the host listed none', () => {
    expect(cnbIssueToTaskRow({ ...cnbIssue, assignees: [] }).assignee).toBeNull()
  })
})

describe('shared columns', () => {
  it('fixes the column set per kind, so no provider can add or reorder one', () => {
    expect(TASK_COLUMNS.issue).toEqual(['id', 'title', 'state', 'assignee', 'updated', 'actions'])
    expect(TASK_COLUMNS.change).toEqual([
      'id',
      'title',
      'review',
      'checks',
      'merge',
      'updated',
      'actions'
    ])
  })

  it('gives every kind a grid whose track count matches its column count', () => {
    for (const kind of ['issue', 'change'] as const) {
      const tracks = getTaskColumnGrid(kind).match(/grid-cols-\[(.*)\]/)?.[1]
      expect(tracks).toBeDefined()
      // Bracketed minmax() values contain commas, so count the tracks by their `_` separators.
      expect(tracks?.split('_').length).toBe(getTaskColumns(kind).length)
    }
  })
})
