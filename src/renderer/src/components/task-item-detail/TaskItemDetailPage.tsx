import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { CircleDot, GitMerge, MessageSquare } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { hasBoundedCommentBodyText } from '@/lib/source-control/review/comments/comment-body-submit-state'
import { useTranslate } from '@/i18n/use-translate'
import type { GitHubAssignableUser } from '../../../../shared/github/pull-requests/pull-request-types'
import type {
  TaskItemDetail,
  TaskItemDetailCapabilities,
  TaskItemDetailPatch,
  TaskItemDetailRef
} from '../../../../shared/work-items/task-item-detail'
import { getTaskItemDetailAdapter } from '../../lib/work-items/task-item-detail/task-item-detail-adapters'
import { useGitHubTaskItemDetailSlots } from './github-task-item-detail-slots'
import { useGitLabTaskItemDetailSlots } from './gitlab-task-item-detail-slots'
import type { TaskItemDetailSlots, TaskItemDetailTab } from './task-item-detail-slots'
import { TaskItemDetailHeader } from './TaskItemDetailHeader'
import { TaskItemDetailBody, type TaskItemDetailDrafts } from './TaskItemDetailBody'
import { TaskItemDetailFooter } from './TaskItemDetailFooter'
import { TaskItemDetailEditStrip } from './TaskItemDetailEditStrip'

const EMPTY_DRAFTS: TaskItemDetailDrafts = { title: '', body: '', labels: '', assignees: '' }

function draftsFromDetail(detail: TaskItemDetail): TaskItemDetailDrafts {
  return {
    title: detail.title,
    body: detail.body,
    labels: detail.labels.join(', '),
    assignees: detail.assignees.join(', ')
  }
}

/** A comma-separated draft is how these hosts take a list, so parsing is shared. */
function parseList(value: string): string[] {
  const seen = new Set<string>()
  const parsed: string[] = []
  for (const entry of value.split(',')) {
    const trimmed = entry.trim()
    const key = trimmed.toLowerCase()
    if (!trimmed || seen.has(key)) {
      continue
    }
    seen.add(key)
    parsed.push(trimmed)
  }
  return parsed
}

/**
 * The one detail page every code-hosting work item opens on.
 *
 * The page owns the frame — routing, back, the tab bar, and a default header, body and
 * footer driven by the provider's neutral adapter. A provider contributes slots for the
 * regions it already owns richer machinery for (GitHub's header, edit strip and
 * conversation/checks/files tabs), so every source maps onto this page instead of
 * bringing its own.
 */
export function TaskItemDetailPage({
  target,
  onClose,
  onCreateWorkspace,
  onReviewRequestsChange
}: {
  target: TaskItemDetailRef | null
  onClose: () => void
  onCreateWorkspace?: () => void
  onReviewRequestsChange?: (
    itemKey: { id: string; repoId: string },
    reviewRequests: GitHubAssignableUser[]
  ) => void
}): React.JSX.Element | null {
  const t = useTranslate()
  const adapter = useMemo(() => (target ? getTaskItemDetailAdapter(target) : null), [target])
  const capabilities: TaskItemDetailCapabilities | null = useMemo(
    () => (target && adapter ? adapter.capabilities(target) : null),
    [adapter, target]
  )

  const [detail, setDetail] = useState<TaskItemDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [refreshNonce, setRefreshNonce] = useState(0)
  const [activeTab, setActiveTab] = useState('conversation')
  const [editing, setEditing] = useState(false)
  const [drafts, setDrafts] = useState<TaskItemDetailDrafts>(EMPTY_DRAFTS)
  const [saving, setSaving] = useState(false)
  const [stateBusy, setStateBusy] = useState(false)
  const [commentDraft, setCommentDraft] = useState('')
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const mountedRef = useRef(true)

  // Why all hooks run unconditionally: each contribution guards by provider and returns
  // null, so the page composes whichever one claims the target without branching hooks.
  const gitHubSlots = useGitHubSlotsSafe(
    target,
    onClose,
    onCreateWorkspace,
    onReviewRequestsChange,
    refreshNonce
  )
  const gitLabSlots = useGitLabSlotsSafe(target, refreshNonce)
  const slots = gitHubSlots ?? gitLabSlots

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const targetKey = target
    ? [target.provider, target.repoPath, target.repoId ?? '', target.kind, target.number].join(
        '\u0000'
      )
    : null

  // Why keyed on the target: a re-render must not refetch, but switching rows must drop the
  // previous item's body and drafts before anything is painted.
  useEffect(() => {
    setDetail(null)
    setEditing(false)
    setDrafts(EMPTY_DRAFTS)
    setError(null)
    setCommentDraft('')
    setActiveTab('conversation')
  }, [targetKey])

  useEffect(() => {
    // Why: a provider that supplies its own sections loads through its own machinery, so
    // the neutral adapter stays idle for it and owns the loading flag itself.
    if (!target || !adapter || slots) {
      setLoading(false)
      return
    }
    let stale = false
    setLoading(true)
    setError(null)
    void adapter
      .load(target)
      .then((result) => {
        if (stale) {
          return
        }
        if (result.ok) {
          setDetail(result.detail)
        } else {
          setError(result.error)
        }
      })
      .catch((loadError: unknown) => {
        if (!stale) {
          setError(loadError instanceof Error ? loadError.message : String(loadError))
        }
      })
      .finally(() => {
        if (!stale) {
          setLoading(false)
        }
      })
    return () => {
      stale = true
    }
  }, [adapter, refreshNonce, slots, target])

  const refresh = useCallback(() => setRefreshNonce((nonce) => nonce + 1), [])

  const handleStartEdit = useCallback(() => {
    if (!detail) {
      return
    }
    setDrafts(draftsFromDetail(detail))
    setEditing(true)
  }, [detail])

  const handleCancelEdit = useCallback(() => {
    setEditing(false)
    setDrafts(EMPTY_DRAFTS)
  }, [])

  const handleSave = useCallback(async () => {
    if (!target || !adapter || !detail || !capabilities) {
      return
    }
    const nextTitle = drafts.title.trim()
    if (capabilities.title && !nextTitle) {
      toast.error(t('auto.components.TaskItemDetail.titleRequired', 'Enter a title.'))
      return
    }
    const patch: TaskItemDetailPatch = {}
    if (capabilities.title && nextTitle !== detail.title) {
      patch.title = nextTitle
    }
    if (capabilities.body && drafts.body !== detail.body) {
      patch.body = drafts.body
    }
    if (capabilities.labels) {
      const labels = parseList(drafts.labels)
      if (labels.join('\u0000') !== detail.labels.join('\u0000')) {
        patch.labels = labels
      }
    }
    if (capabilities.assignees) {
      const assignees = parseList(drafts.assignees)
      if (assignees.join('\u0000') !== detail.assignees.join('\u0000')) {
        patch.assignees = assignees
      }
    }
    if (Object.keys(patch).length === 0) {
      handleCancelEdit()
      return
    }
    setSaving(true)
    try {
      const result = await adapter.save(target, patch, detail)
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setEditing(false)
      setDrafts(EMPTY_DRAFTS)
      refresh()
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : String(saveError))
    } finally {
      if (mountedRef.current) {
        setSaving(false)
      }
    }
  }, [adapter, capabilities, detail, drafts, handleCancelEdit, refresh, t, target])

  const handleToggleState = useCallback(async () => {
    if (!target || !adapter || !detail || !capabilities?.state) {
      return
    }
    setStateBusy(true)
    try {
      const result = await adapter.save(
        target,
        { state: detail.state === 'open' ? 'closed' : 'open' },
        detail
      )
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      refresh()
    } catch (stateError) {
      toast.error(stateError instanceof Error ? stateError.message : String(stateError))
    } finally {
      if (mountedRef.current) {
        setStateBusy(false)
      }
    }
  }, [adapter, capabilities, detail, refresh, target])

  const canSubmitComment = hasBoundedCommentBodyText(commentDraft)
  const handleSubmitComment = useCallback(async () => {
    if (!target || !adapter || !capabilities?.comment || !canSubmitComment || commentSubmitting) {
      return
    }
    setCommentSubmitting(true)
    try {
      const result = await adapter.addComment(target, commentDraft.trim())
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setCommentDraft('')
      refresh()
    } catch (commentError) {
      toast.error(commentError instanceof Error ? commentError.message : String(commentError))
    } finally {
      if (mountedRef.current) {
        setCommentSubmitting(false)
      }
    }
  }, [adapter, canSubmitComment, capabilities, commentDraft, commentSubmitting, refresh, target])

  if (!target) {
    return null
  }

  const Icon = target.kind === 'change' ? GitMerge : CircleDot
  const prefix = target.kind === 'change' && target.provider === 'gitlab' ? '!' : '#'
  const canEdit =
    capabilities !== null &&
    (capabilities.title || capabilities.body || capabilities.labels || capabilities.assignees)

  const conversationTab: TaskItemDetailTab = {
    id: 'conversation',
    label: t('auto.components.TaskItemDetail.conversation', 'Conversation'),
    icon: <MessageSquare className="size-3.5" />,
    count: detail?.comments.length,
    content: (
      <TaskItemDetailBody
        capabilities={capabilities}
        detail={detail}
        error={error}
        loading={loading}
        editing={editing}
        saving={saving}
        drafts={drafts}
        canEdit={canEdit}
        onDraftChange={setDrafts}
        onStartEdit={handleStartEdit}
        onCancelEdit={handleCancelEdit}
        onSave={handleSave}
      />
    )
  }
  const providerTabs = slots?.tabs ?? []
  const hasProviderConversation = providerTabs.some((tab) => tab.id === 'conversation')
  const tabs: readonly TaskItemDetailTab[] = hasProviderConversation
    ? providerTabs
    : [conversationTab, ...providerTabs]

  const header = slots?.header ?? (
    <TaskItemDetailHeader
      detail={detail}
      number={target.number}
      prefix={prefix}
      icon={<Icon className="mt-0.5 size-5 text-muted-foreground" />}
      loading={loading}
      onRefresh={refresh}
      onClose={onClose}
    />
  )
  const editStrip = slots?.aboveTabs ?? (
    <TaskItemDetailEditStrip
      detail={detail}
      capabilities={capabilities}
      stateBusy={stateBusy}
      canEdit={canEdit}
      canCreateWorkspace={onCreateWorkspace !== undefined}
      onToggleState={handleToggleState}
      onStartEdit={handleStartEdit}
      onCreateWorkspace={() => onCreateWorkspace?.()}
    />
  )

  return (
    <div
      data-testid="task-item-detail"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border border-border/50 bg-background shadow-sm"
    >
      {header}
      {editStrip}
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="flex min-h-0 flex-1 flex-col gap-0"
      >
        <TabsList
          variant="line"
          className="mx-4 mt-2 justify-start gap-3 border-b border-border/60 bg-transparent"
        >
          {tabs.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id} className="px-2">
              {tab.icon}
              {tab.label}
              {tab.count !== undefined && tab.count > 0 ? (
                <span className="ml-1 text-[10px] text-muted-foreground">{tab.count}</span>
              ) : null}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-sleek">
          {tabs.map((tab) => (
            <TabsContent key={tab.id} value={tab.id} className="mt-0 min-h-0">
              {tab.content}
            </TabsContent>
          ))}
        </div>
      </Tabs>
      <TaskItemDetailFooter
        detail={detail}
        capabilities={capabilities}
        commentDraft={commentDraft}
        commentSubmitting={commentSubmitting}
        canSubmitComment={canSubmitComment}
        showComposer={!slots?.ownsCommentComposer}
        onCommentChange={setCommentDraft}
        onSubmitComment={handleSubmitComment}
      />
    </div>
  )
}

const EMPTY_TARGET: TaskItemDetailRef = {
  provider: 'cnb',
  repoPath: '',
  number: 0,
  kind: 'issue'
}

/**
 * The GitHub contribution behind a stable hook identity: it runs its own hooks
 * unconditionally and yields slots only when a GitHub row is the target.
 */
function useGitHubSlotsSafe(
  target: TaskItemDetailRef | null,
  onClose: () => void,
  onUse: (() => void) | undefined,
  onReviewRequestsChange:
    | ((itemKey: { id: string; repoId: string }, reviewRequests: GitHubAssignableUser[]) => void)
    | undefined,
  reloadKey: number
): TaskItemDetailSlots | null {
  const noop = useCallback(() => {}, [])
  const slots = useGitHubTaskItemDetailSlots({
    target: target ?? EMPTY_TARGET,
    reloadKey,
    onUse: onUse ?? noop,
    onClose,
    ...(onReviewRequestsChange ? { onReviewRequestsChange } : {})
  })
  return target?.provider === 'github' ? slots : null
}

/** Same rule for GitLab: the hook always runs, the slots only claim GitLab rows. */
function useGitLabSlotsSafe(
  target: TaskItemDetailRef | null,
  reloadKey: number
): TaskItemDetailSlots | null {
  const slots = useGitLabTaskItemDetailSlots({
    target: target ?? EMPTY_TARGET,
    reloadKey,
    onUse: () => {}
  })
  return target?.provider === 'gitlab' ? slots : null
}
