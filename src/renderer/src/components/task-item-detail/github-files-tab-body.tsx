import React from 'react'
import { LoaderCircle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { translate } from '@/i18n/i18n'
import { resolvePullRequestRepo } from '@/components/github/github-work-item-identity'
import type { PRComment } from '../../../../shared/github/comments/comment-types'
import type { TaskSourceContext } from '../../../../shared/work-items/task-source-context'
import type {
  GitHubWorkItem,
  GitHubWorkItemDetails
} from '../../../../shared/github/work-items/work-item-types'
import { PRFilesCombinedDiffViewer } from '../github-item-dialog/inspect-pull-request/pr-files-combined-diff-viewer'

/** The files tab's body, including its load/unavailable/empty guards, as the dialog renders it. */
export function GitHubFilesTabBody({
  loading,
  files,
  filesUnavailable,
  canUseRepoContext,
  onRetry,
  comments,
  repoPath,
  repoId,
  sourceContext,
  workItem,
  headSha,
  baseSha,
  pendingViewedPaths,
  onCommentAdded,
  onViewedChange
}: {
  loading: boolean
  files: NonNullable<GitHubWorkItemDetails['files']>
  filesUnavailable: boolean
  canUseRepoContext: boolean
  onRetry: () => void
  comments: PRComment[]
  repoPath: string | null
  repoId: string | null
  sourceContext?: TaskSourceContext | null
  workItem: GitHubWorkItem
  headSha: string | undefined
  baseSha: string | undefined
  pendingViewedPaths: ReadonlySet<string>
  onCommentAdded: (comment: PRComment) => void
  onViewedChange: (path: string, viewed: boolean) => Promise<boolean>
}): React.JSX.Element {
  if (loading && files.length === 0) {
    return (
      <div className="flex items-center justify-center py-10">
        <LoaderCircle className="size-5 animate-spin text-muted-foreground" />
      </div>
    )
  }
  if (!canUseRepoContext) {
    // Why: without a repo path or runtime host the viewer would call IPC with empty ids; diff loads and review comments both fail silently.
    return (
      <div className="px-4 py-10 text-center text-[12px] text-muted-foreground">
        {translate(
          'auto.components.GitHubItemDialog.00f55cc17b',
          'Repository access is unavailable for this pull request.'
        )}
      </div>
    )
  }
  if (filesUnavailable && files.length === 0) {
    // Why: file fetch failed (rate limit, auth, unresolved remote); offer a retry instead of implying the PR is empty.
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
        <div className="text-[12px] text-muted-foreground">
          {translate(
            'auto.components.GitHubItemDialog.filesUnavailable',
            "Couldn't load changed files."
          )}
        </div>
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="size-3.5" />
          {translate('auto.components.GitHubItemDialog.filesRetry', 'Retry')}
        </Button>
      </div>
    )
  }
  if (files.length === 0) {
    return (
      <div className="px-4 py-10 text-center text-[12px] text-muted-foreground">
        {translate('auto.components.GitHubItemDialog.3cd5ae5b7b', 'No files changed.')}
      </div>
    )
  }
  return (
    <PRFilesCombinedDiffViewer
      files={files}
      comments={comments}
      repoPath={repoPath ?? ''}
      repoId={repoId ?? ''}
      sourceContext={sourceContext}
      prNumber={workItem.number}
      prRepo={resolvePullRequestRepo(workItem)}
      prUrl={workItem.url}
      headSha={headSha}
      baseSha={baseSha}
      pendingViewedPaths={pendingViewedPaths}
      onCommentAdded={onCommentAdded}
      onViewedChange={onViewedChange}
    />
  )
}
