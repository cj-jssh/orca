import { useCallback, useMemo } from 'react'
import { toast } from 'sonner'
import { canUseGitHubRepoContext } from '@/lib/work-items/github/github-source-runtime-context'
import {
  getCommentReplyTargetCandidates,
  resolveCommentReplyTarget
} from '@/components/github/comment-reply-target-state'
import {
  canPostPRReviewThreadReply,
  attachPRReviewReplyParent
} from '@/components/right-sidebar/checks-panel/comments/pr-comments-ai-launch-ack'
import { buildPRCommentConversationReplyBody } from '@/components/right-sidebar/checks-panel/comments/pr-comment-fixing-reply-body'
import { codeHostErrorText } from '@/lib/source-control/remote/code-host-error-copy'
import { translate } from '@/i18n/i18n'
import { resolvePullRequestRepo } from '@/components/github/github-work-item-identity'
import { parseGitHubItemRepository } from '../../../../../shared/github/work-items/work-item-target'
import {
  addIssueCommentForRepo,
  addPRReviewCommentReplyForRepo
} from '@/components/github/github-work-item-comment-mutations'
import type { PRComment } from '../../../../../shared/github/comments/comment-types'
import type { GitHubPRFile } from '../../../../../shared/github/pull-requests/pull-request-types'
import type { GitHubWorkItem } from '../../../../../shared/github/work-items/work-item-types'
import type { TaskSourceContext } from '../../../../../shared/work-items/task-source-context'
import type { TaskItemConversationWrites } from './conversation-writes'
import type { GitHubItemDialogProjectOrigin } from '../load-item-details/github-item-dialog-types'

type ReplyState = {
  replyingTo: number | null
  setReplyingTo: (next: number | null | ((current: number | null) => number | null)) => void
}

/**
 * The thread's reply machinery, extracted from the conversation body: reply targeting,
 * the gh write (or the injected adapter write), and the props the comment cards receive.
 */
export function useConversationCommentThread(args: {
  item: GitHubWorkItem
  repoPath: string | null
  repoId: string | null
  sourceContext?: TaskSourceContext | null
  projectOrigin?: GitHubItemDialogProjectOrigin
  comments: PRComment[]
  visibleComments: PRComment[]
  files: GitHubPRFile[]
  headSha: string | undefined
  baseSha: string | undefined
  writes?: TaskItemConversationWrites
  onCommentAdded: (comment: PRComment) => void
  replyState: ReplyState
}): {
  resolvedReplyingTo: number | null
  markdownGitHubRepo: { owner: string; repo: string } | null
  prRepo: ReturnType<typeof resolvePullRequestRepo>
  commentCardProps: {
    repoPath: string | null
    repoId: string
    sourceContext?: TaskSourceContext | null
    prNumber: number
    prRepo: ReturnType<typeof resolvePullRequestRepo>
    files: GitHubPRFile[]
    headSha: string | undefined
    baseSha: string | undefined
    markdownGitHubRepo: { owner: string; repo: string } | null
    resolvedReplyingTo: number | null
    onToggleReply: (commentId: number) => void
    onReply: (comment: PRComment, replyBody: string) => Promise<boolean>
    onCancelReply: () => void
  }
} {
  const {
    item,
    repoPath,
    repoId,
    sourceContext,
    projectOrigin,
    comments,
    visibleComments,
    writes,
    onCommentAdded,
    replyState
  } = args
  const canUseRepoMutationContext = canUseGitHubRepoContext(repoPath, sourceContext)
  const replyTargetComments = getCommentReplyTargetCandidates(item.type, comments, visibleComments)
  const resolvedReplyingTo = resolveCommentReplyTarget(replyState.replyingTo, replyTargetComments)
  const prRepo = useMemo(() => resolvePullRequestRepo(item, projectOrigin), [item, projectOrigin])
  const bodySlug = useMemo(() => parseGitHubItemRepository(item.url), [item.url])
  const markdownGitHubRepo = useMemo(
    () => (projectOrigin ? { owner: projectOrigin.owner, repo: projectOrigin.repo } : bodySlug),
    [bodySlug, projectOrigin]
  )

  const handleReply = useCallback(
    async (comment: PRComment, replyBody: string): Promise<boolean> => {
      if (!canUseRepoMutationContext && !writes?.postComment) {
        toast.error(
          translate(
            'auto.components.GitHubItemDialog.745c9089ec',
            'Unable to reply without a repository path.'
          )
        )
        return false
      }
      // Reply within review threads instead of creating unrelated top-level conversation comments.
      const isReviewThreadReply = item.type === 'pr' && canPostPRReviewThreadReply(comment)
      if (writes?.postComment) {
        const posted = await writes.postComment(
          replyBody,
          isReviewThreadReply ? comment : undefined
        )
        if (!posted) {
          toast.error(
            translate('auto.components.GitHubItemDialog.283699bc82', 'Failed to post reply.')
          )
          return false
        }
        onCommentAdded(posted)
        replyState.setReplyingTo(null)
        toast.success(translate('auto.components.GitHubItemDialog.10f4ff5be8', 'Reply posted.'))
        return true
      }
      const result = isReviewThreadReply
        ? await addPRReviewCommentReplyForRepo({
            repoPath: repoPath ?? '',
            repoId: repoId ?? item.repoId,
            sourceContext,
            prNumber: item.number,
            prRepo,
            commentId: comment.id,
            body: replyBody,
            threadId: comment.threadId,
            path: comment.path,
            line: comment.line
          })
        : await addIssueCommentForRepo({
            repoPath: repoPath ?? '',
            repoId: repoId ?? item.repoId,
            sourceContext,
            number: item.number,
            // Why: a GitHub App login carries a [bot] suffix that never resolves as a mention.
            body: buildPRCommentConversationReplyBody(comment.author, replyBody),
            type: item.type,
            prRepo
          })

      if (!result.ok) {
        toast.error(
          codeHostErrorText(result) ||
            translate('auto.components.GitHubItemDialog.283699bc82', 'Failed to post reply.')
        )
        return false
      }
      onCommentAdded(
        isReviewThreadReply ? attachPRReviewReplyParent(result.comment, comment) : result.comment
      )
      replyState.setReplyingTo(null)
      toast.success(translate('auto.components.GitHubItemDialog.10f4ff5be8', 'Reply posted.'))
      return true
    },
    [
      canUseRepoMutationContext,
      item.number,
      item.repoId,
      item.type,
      onCommentAdded,
      prRepo,
      repoId,
      repoPath,
      sourceContext,
      replyState,
      writes
    ]
  )

  const commentCardProps = {
    repoPath,
    repoId: repoId ?? item.repoId,
    sourceContext,
    prNumber: item.number,
    prRepo,
    files: args.files,
    headSha: args.headSha,
    baseSha: args.baseSha,
    markdownGitHubRepo,
    resolvedReplyingTo,
    onToggleReply: (commentId: number) => {
      replyState.setReplyingTo((current: number | null) =>
        current === commentId ? null : commentId
      )
    },
    onReply: handleReply,
    onCancelReply: () => replyState.setReplyingTo(null)
  }

  return {
    markdownGitHubRepo,
    resolvedReplyingTo,
    prRepo,
    commentCardProps
  }
}
