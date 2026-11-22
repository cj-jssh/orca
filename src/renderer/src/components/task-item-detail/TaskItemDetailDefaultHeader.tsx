import { toast } from 'sonner'
import { GitHubItemDialogIssueHeader } from '../github-item-dialog/open-dialog/github-item-dialog-issue-header'
import { useGitHubItemDialogLinkCopy } from '../github-item-dialog/open-dialog/use-github-item-dialog-link-copy'
import { findWorkItemWorkspaceAttachment } from '../../lib/work-items/work-item-workspace-attachment'
import { getWorktreeAttachmentLabel } from '@/lib/workspace/display/worktree-attachment-label'
import { activateAndRevealWorktree } from '@/lib/workspace/activation/worktree-activation'
import { getTaskProviderDescriptor } from '../../../../shared/work-items/task-provider-descriptor'
import { useAllWorktrees } from '@/store/slices/worktrees/listing/use-worktree-catalog'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import type {
  TaskItemDetail,
  TaskItemDetailRef
} from '../../../../shared/work-items/task-item-detail'
import { useTranslate } from '@/i18n/use-translate'

/** The row-shaped identity the shared header needs, synthesized from whatever the ref carried. */
export function toHeaderWorkItem(
  target: TaskItemDetailRef,
  detail: TaskItemDetail | null
): GitHubWorkItem | null {
  const row = target.row
  const source = row?.github ?? row?.gitlab ?? row?.cnb ?? null
  const state: 'open' | 'closed' =
    detail?.state ??
    (source ? (source.state === 'closed' || source.state === 'merged' ? 'closed' : 'open') : 'open')
  return {
    id: `${target.provider}:${target.repoPath}:${target.number}`,
    repoId: target.repoId ?? '',
    type: 'issue',
    number: target.number,
    title: source?.title ?? detail?.title ?? '',
    state,
    url: source?.url ?? detail?.url ?? '',
    labels: [...(source?.labels ?? detail?.labels ?? [])],
    updatedAt: source?.updatedAt ?? detail?.updatedAt ?? '',
    author: source?.author ?? detail?.author ?? null
  }
}

/**
 * The default header IS GitHub's issue header: same back row with copy/open shortcuts,
 * same title strip with the workspace action and the state badge. GitLab and CNB fill it
 * with their row; only the host's name in the copy/open tooltips differs.
 */
export function TaskItemDetailDefaultHeader({
  target,
  detail,
  loading,
  onRefresh,
  onClose,
  onUse
}: {
  target: TaskItemDetailRef
  detail: TaskItemDetail | null
  loading: boolean
  onRefresh: () => Promise<void>
  onClose: () => void
  onUse: () => void
}): React.JSX.Element | null {
  const t = useTranslate()
  const worktrees = useAllWorktrees()
  const workItem = toHeaderWorkItem(target, detail)
  const { linkCopied, setLinkCopyButtonRef, handleCopyWorkItemLink } =
    useGitHubItemDialogLinkCopy(workItem)
  const attached = workItem
    ? findWorkItemWorkspaceAttachment(worktrees, target.provider, target.repoId, target.number)
    : null
  const attachedLabel = attached ? getWorktreeAttachmentLabel(attached) : null
  const hostLabel = getTaskProviderDescriptor(target.provider).labelFallback
  if (!workItem) {
    return null
  }
  return (
    <GitHubItemDialogIssueHeader
      workItem={workItem}
      refreshTask={onRefresh}
      refreshing={loading}
      canRefreshTask
      refreshUnsupported={false}
      backLabel={t('auto.components.sidebar.SidebarNav.fee535205b', 'Tasks')}
      onClose={onClose}
      linkCopied={linkCopied}
      setLinkCopyButtonRef={setLinkCopyButtonRef}
      handleCopyWorkItemLink={handleCopyWorkItemLink}
      issueAttachedWorkspace={attached}
      handleOpenOrUseIssueWorkspace={() => {
        if (attached) {
          const result = activateAndRevealWorktree(attached.id, {
            navigationIntent: 'user-open'
          })
          if (result === false) {
            toast.error(
              t(
                'auto.components.GitHubItemDialog.2ef631437e',
                'Unable to open the workspace attached to this issue.'
              )
            )
          }
          return
        }
        onUse()
      }}
      onUse={() => onUse()}
      localState={workItem.state}
      effectiveRepoId={target.repoId ?? null}
      repoPath={target.repoPath}
      issueAttachedWorkspaceLabel={attachedLabel}
      hostLabel={hostLabel}
    />
  )
}
