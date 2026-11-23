export type CnbIssueState = 'open' | 'closed'

/** CNB identifies issues by a string number, like its reviews. */
export type CnbIssueSummary = {
  number: number
  title: string
  state: CnbIssueState
  url: string
  repoSlug: string | null
  updatedAt: string
  labels: string[]
  priority: string | null
  assignees: string[]
  author: string | null
  commentCount: number
}

export type CnbIssueComment = {
  id: string
  author: string | null
  body: string
  createdAt: string
}

export type CnbIssueDetail = CnbIssueSummary & {
  body: string
  comments: CnbIssueComment[]
}

/** Partial update of one issue; omitted fields keep their current value. */
export type CnbUpdateIssueArgs = {
  repoPath: string
  number: number
  title?: string
  body?: string
  state?: CnbIssueState
  labels?: string[]
  assignees?: string[]
}

export type CnbAddIssueCommentArgs = {
  repoPath: string
  number: number
  body: string
}

/** Issues assigned to, or created by, the token's user across every CNB repository. */
export type CnbMyIssuesArgs = {
  filter: 'assigned' | 'created'
  state?: CnbIssueState
  page?: number
  pageSize?: number
}

export type CnbRepoIssuesArgs = {
  repoPath: string
  state?: CnbIssueState
  keyword?: string
  page?: number
  pageSize?: number
}

export type CnbIssueRefArgs = {
  repoPath: string
  number: number
}

/** What the panel needs to reopen one issue's detail surface: which repo, and which issue. */
export type CnbIssueRef = CnbIssueRefArgs & {
  repoId?: string | null
}

export type CnbCreateIssueArgs = {
  repoPath: string
  title: string
  body?: string
  labels?: string[]
  priority?: string
  assignees?: string[]
  invisible?: boolean
}

export type CnbIssueListResult =
  | { ok: true; issues: CnbIssueSummary[] }
  | { ok: false; error: string; errorCode?: string }

export type CnbIssueDetailResult =
  | { ok: true; issue: CnbIssueDetail }
  | { ok: false; error: string; errorCode?: string }

export type CnbCreateIssueResult =
  | { ok: true; issue: CnbIssueSummary }
  | { ok: false; error: string; errorCode?: string }

export type CnbUpdateIssueResult = CnbCreateIssueResult

export type CnbAddIssueCommentResult =
  | { ok: true; comment: CnbIssueComment }
  | { ok: false; error: string; errorCode?: string }

/** Single markdown block a workspace can paste into an agent prompt. */
export type CnbIssueContextResult =
  | { ok: true; markdown: string; issue: CnbIssueDetail }
  | { ok: false; error: string; errorCode?: string }

export const CNB_ISSUE_FAILURE_COPY = {
  authRequired: 'CNB is not authenticated. Next step: run cnb login in a terminal, then try again.',
  forbidden:
    'The CNB token lacks permission for this action. Next step: check the token scope in cnb.cool, or run cnb login again.',
  unreachable: 'Could not reach CNB. Check your connection, then try again.',
  rejected: 'CNB rejected the request. Check the repository, issue number, and token permissions.',
  titleRequired: 'Enter an issue title.',
  titleLength: 'An issue title must be 2 to 255 characters.',
  commentRequired: 'Enter a comment before posting.'
} as const

/** CNB rejects titles outside this range, so the dialog and the mutation agree on it. */
export const CNB_ISSUE_TITLE_MIN_LENGTH = 2
export const CNB_ISSUE_TITLE_MAX_LENGTH = 255

export type CnbIssueFailureCode = keyof typeof CNB_ISSUE_FAILURE_COPY
