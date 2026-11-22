import { useCallback, useEffect, useEffectEvent, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { FileText, ListChecks, MessageSquare } from 'lucide-react'
import { useAllWorktrees } from '@/store/slices/worktrees/listing/use-worktree-catalog'
import {
  findGithubIssueWorkspaceAttachment,
  findGithubPrWorkspaceAttachment
} from '@/lib/work-items/github/github-work-item-workspace-attachment'
import { activateAndRevealWorktree } from '@/lib/workspace/activation/worktree-activation'
import { getWorktreeAttachmentLabel } from '@/lib/workspace/display/worktree-attachment-label'
import { canUseGitHubRepoContext } from '@/lib/work-items/github/github-source-runtime-context'
import { translate } from '@/i18n/i18n'
import type { GitHubAssignableUser } from '../../../../shared/github/pull-requests/pull-request-types'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import type {
  TaskItemDetailSlots,
  TaskItemDetailSlotArgs,
  TaskItemDetailTab
} from './task-item-detail-slots'
import { useGitHubWorkItemDetails } from '../github-item-dialog/load-item-details/use-github-work-item-details'
import {
  patchCachedPRChecks,
  patchCachedPRReviewRequests,
  patchCachedWorkItemBody
} from '../github-item-dialog/load-item-details/work-item-details-cache'
import { GitHubItemDialogIssueHeader } from '../github-item-dialog/open-dialog/github-item-dialog-issue-header'
import { GitHubItemDialogPRHeader } from '../github-item-dialog/open-dialog/github-item-dialog-pr-header'
import { GHEditSection } from '../github-item-dialog/edit-item-fields/gh-edit-section'
import { ConversationTab } from '../github-item-dialog/discuss-item/conversation-tab'
import { ChecksTab } from '../github-item-dialog/inspect-pull-request/checks-tab'
import { GitHubFilesTabBody } from './github-files-tab-body'
import { useGitHubItemDialogLinkCopy } from '../github-item-dialog/open-dialog/use-github-item-dialog-link-copy'

/**
 * GitHub's contribution to the shared detail page.
 *
 * It reassembles the existing GitHub surface — its header, edit strip and
 * conversation/checks/files tabs — as slots of the one page, so nothing about a GitHub
 * row is reimplemented or lost; only the page it used to own goes away.
 */
export function useGitHubTaskItemDetailSlots(
  args: TaskItemDetailSlotArgs & {
    onClose: () => void
    onReviewRequestsChange?: (
      itemKey: { id: string; repoId: string },
      reviewRequests: GitHubAssignableUser[]
    ) => void
  }
): TaskItemDetailSlots | null {
  const { target, onClose, onUse, onReviewRequestsChange } = args
  const workItem = target.provider === 'github' ? (target.row?.github ?? null) : null
  const effectiveRepoId = target.repoId ?? null
  const detailsModel = useGitHubWorkItemDetails({
    workItem,
    repoPath: target.repoPath,
    effectiveRepoId,
    sourceContext: target.sourceContext,
    initialTab: 'conversation',
    onReviewRequestsChange
  })
  const allWorktrees = useAllWorktrees()
  const { linkCopied, setLinkCopyButtonRef, handleCopyWorkItemLink } =
    useGitHubItemDialogLinkCopy(workItem)
  const [localState, setLocalState] = useState<GitHubWorkItem['state']>(workItem?.state ?? 'open')
  const [localLabels, setLocalLabels] = useState<string[]>(workItem?.labels ?? [])

  const resolvedWorkItemState = detailsModel.details?.item.state ?? workItem?.state
  // Why: the opening list row can be stale; the detail payload has authoritative state, so refresh the local edit UI from it.
  useEffect(() => {
    if (resolvedWorkItemState) {
      setLocalState(resolvedWorkItemState)
    }
  }, [workItem?.id, resolvedWorkItemState])
  const displayedLabels = detailsModel.displayWorkItem?.labels ?? workItem?.labels
  const syncLabels = useEffectEvent(() => {
    if (displayedLabels) {
      setLocalLabels(displayedLabels)
    }
  })
  const displayedLabelsKey = displayedLabels?.join('\0')
  useEffect(() => syncLabels(), [workItem?.id, displayedLabelsKey])

  // Why: a just-closed Radix overlay can leave `pointer-events: none` on <body>, killing header button clicks; poll a few frames to clear it.
  useEffect(() => {
    if (!workItem) {
      return
    }
    let cancelled = false
    let count = 0
    let frameId: number | null = null
    const tick = (): void => {
      frameId = null
      if (cancelled) {
        return
      }
      if (document.body.style.pointerEvents === 'none') {
        document.body.style.pointerEvents = ''
      }
      if (count++ < 5) {
        frameId = requestAnimationFrame(tick)
      }
    }
    tick()
    return () => {
      cancelled = true
      if (frameId !== null) {
        cancelAnimationFrame(frameId)
      }
    }
  }, [workItem])

  const handleUseWorkItem = useCallback((): void => {
    if (!workItem) {
      return
    }
    onUse()
  }, [onUse, workItem])

  const attachedWorkspace = useMemo(() => {
    if (!workItem) {
      return null
    }
    return workItem.type === 'pr'
      ? findGithubPrWorkspaceAttachment(
          allWorktrees,
          effectiveRepoId,
          workItem.number,
          workItem.url
        )
      : findGithubIssueWorkspaceAttachment(
          allWorktrees,
          effectiveRepoId,
          workItem.number,
          workItem.url
        )
  }, [allWorktrees, effectiveRepoId, workItem])
  const attachedWorkspaceLabel = attachedWorkspace
    ? getWorktreeAttachmentLabel(attachedWorkspace)
    : null

  const handleOpenOrUse = useCallback((): void => {
    if (!workItem) {
      return
    }
    if (!attachedWorkspace) {
      handleUseWorkItem()
      return
    }
    const result = activateAndRevealWorktree(attachedWorkspace.id, {
      navigationIntent: 'user-open'
    })
    if (result === false) {
      toast.error(
        workItem.type === 'pr'
          ? translate(
              'auto.components.PullRequestPage.61bfc81ada',
              'Unable to open the workspace attached to this pull request.'
            )
          : translate(
              'auto.components.GitHubItemDialog.2ef631437e',
              'Unable to open the workspace attached to this issue.'
            )
      )
    }
  }, [attachedWorkspace, handleUseWorkItem, workItem])

  if (target.provider !== 'github' || !workItem) {
    return null
  }

  const backLabel = translate('auto.components.sidebar.SidebarNav.fee535205b', 'Tasks')
  const isIssue = workItem.type === 'issue'
  const details = detailsModel.details
  const checks = details?.checks ?? []
  const files = details?.files ?? []
  const filesUnavailable = details?.filesUnavailable ?? false
  const canUseFilesRepoContext = canUseGitHubRepoContext(target.repoPath, target.sourceContext)

  const header = isIssue ? (
    <GitHubItemDialogIssueHeader
      workItem={detailsModel.addressedWorkItem ?? workItem}
      refreshTask={detailsModel.showRefreshTask ? detailsModel.refreshTask : undefined}
      refreshing={detailsModel.refreshing}
      canRefreshTask={detailsModel.canRefreshTask}
      refreshUnsupported={detailsModel.refreshUnsupported}
      backLabel={backLabel}
      onClose={onClose}
      linkCopied={linkCopied}
      setLinkCopyButtonRef={setLinkCopyButtonRef}
      handleCopyWorkItemLink={handleCopyWorkItemLink}
      issueAttachedWorkspace={attachedWorkspace}
      handleOpenOrUseIssueWorkspace={handleOpenOrUse}
      onUse={handleUseWorkItem}
      localState={localState}
      effectiveRepoId={effectiveRepoId}
      repoPath={target.repoPath}
      issueAttachedWorkspaceLabel={attachedWorkspaceLabel}
    />
  ) : (
    <GitHubItemDialogPRHeader
      workItem={workItem}
      backLabel={backLabel}
      onClose={onClose}
      localState={localState}
      issueAttachedWorkspaceLabel={attachedWorkspaceLabel}
      effectiveRepoId={effectiveRepoId}
      repoPath={target.repoPath}
      onUse={handleUseWorkItem}
      linkCopied={linkCopied}
      setLinkCopyButtonRef={setLinkCopyButtonRef}
      handleCopyWorkItemLink={handleCopyWorkItemLink}
    />
  )

  const conversationTab: TaskItemDetailTab = {
    id: 'conversation',
    label: translate('auto.components.GitHubItemDialog.e30a5470c9', 'Conversation'),
    icon: <MessageSquare className="size-3.5" />,
    content: (
      <ConversationTab
        key={detailsModel.detailsCacheKey}
        item={detailsModel.displayWorkItem ?? workItem}
        repoPath={target.repoPath}
        repoId={effectiveRepoId}
        sourceContext={target.sourceContext}
        body={details?.body ?? ''}
        bodyImageUrls={details?.bodyImageUrls}
        comments={details?.comments ?? []}
        timelineItems={details?.timelineItems}
        files={files}
        headSha={details?.headSha}
        baseSha={details?.baseSha}
        loading={detailsModel.loading}
        detailsLoaded={detailsModel.detailsLoaded}
        checks={checks}
        localState={localState}
        onStateChange={setLocalState}
        projectOrigin={undefined}
        onMutated={detailsModel.invalidateCurrentDetailsCache}
        onChecksUpdated={(nextChecks) => {
          if (detailsModel.detailsCacheKey) {
            patchCachedPRChecks(detailsModel.detailsCacheKey, nextChecks)
          }
        }}
        onBodyUpdated={(nextBody, representation) => {
          if (detailsModel.detailsCacheKey) {
            patchCachedWorkItemBody(detailsModel.detailsCacheKey, nextBody, representation)
          }
        }}
        onCommentAdded={detailsModel.appendOptimisticComment}
        onReviewersRequested={(nextReviewRequests) => {
          if (detailsModel.detailsCacheKey) {
            patchCachedPRReviewRequests(detailsModel.detailsCacheKey, nextReviewRequests)
          }
          onReviewRequestsChange?.({ id: workItem.id, repoId: workItem.repoId }, nextReviewRequests)
        }}
      />
    )
  }

  const tabs: TaskItemDetailTab[] = [conversationTab]
  if (!isIssue) {
    tabs.push({
      id: 'checks',
      label: translate('auto.components.GitHubItemDialog.4bd1f5b055', 'Checks'),
      icon: <ListChecks className="size-3.5" />,
      count: checks.length,
      content: (
        <ChecksTab
          item={detailsModel.displayWorkItem ?? workItem}
          repoPath={target.repoPath}
          repoId={effectiveRepoId}
          sourceContext={target.sourceContext}
          headSha={details?.headSha}
          checks={checks}
          loading={detailsModel.loading || !detailsModel.detailsLoaded}
          variant="page"
          onChecksUpdated={(nextChecks) => {
            if (detailsModel.detailsCacheKey) {
              patchCachedPRChecks(detailsModel.detailsCacheKey, nextChecks)
            }
          }}
        />
      )
    })
    tabs.push({
      id: 'files',
      label: translate('auto.components.GitHubItemDialog.999b5ad7d9', 'Files'),
      icon: <FileText className="size-3.5" />,
      count: files.length,
      content: (
        <GitHubFilesTabBody
          loading={detailsModel.loading || !detailsModel.detailsLoaded}
          files={files}
          filesUnavailable={filesUnavailable}
          canUseRepoContext={canUseFilesRepoContext}
          onRetry={detailsModel.invalidateCurrentDetailsCache}
          comments={details?.comments ?? []}
          repoPath={target.repoPath}
          repoId={effectiveRepoId}
          sourceContext={target.sourceContext}
          workItem={workItem}
          headSha={details?.headSha}
          baseSha={details?.baseSha}
          pendingViewedPaths={detailsModel.pendingViewedPaths}
          onCommentAdded={detailsModel.appendOptimisticComment}
          onViewedChange={detailsModel.handlePRFileViewedChange}
        />
      )
    })
  }

  return {
    header,
    aboveTabs:
      isIssue && (detailsModel.canUseDetailsRepoContext || false) ? (
        <GHEditSection
          item={detailsModel.displayWorkItem ?? workItem}
          repoPath={target.repoPath}
          repoId={effectiveRepoId}
          sourceContext={target.sourceContext}
          projectOrigin={undefined}
          localState={localState}
          localLabels={localLabels}
          onStateChange={setLocalState}
          onLabelsChange={setLocalLabels}
          onMutated={detailsModel.invalidateCurrentDetailsCache}
          assignees={details?.assignees ?? []}
          onUse={handleUseWorkItem}
          onOpenOrUse={handleOpenOrUse}
          attachedWorkspaceLabel={attachedWorkspaceLabel}
          layout="horizontal"
        />
      ) : null,
    tabs,
    // Why: GitHub's conversation posts comments and its edit strip changes state itself.
    ownsCommentComposer: true,
    ownsStateActions: true
  }
}
