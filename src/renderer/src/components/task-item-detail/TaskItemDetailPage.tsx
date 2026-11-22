import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { AlertCircle, MessageSquare } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useTranslate } from '@/i18n/use-translate'
import type {
  TaskItemDetail,
  TaskItemDetailRef
} from '../../../../shared/work-items/task-item-detail'
import { getTaskItemDetailAdapter } from '../../lib/work-items/task-item-detail/task-item-detail-adapters'
import type { TaskItemDetailSlots, TaskItemDetailTab } from './task-item-detail-slots'
import type { GitHubAssignableUser } from '../../../../shared/github/pull-requests/pull-request-types'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import type { PRComment } from '../../../../shared/github/comments/comment-types'
import { useGitHubTaskItemDetailSlots } from './github-task-item-detail-slots'
import { useGitLabTaskItemDetailSlots } from './gitlab-task-item-detail-slots'
import { TaskItemDetailDefaultHeader, toHeaderWorkItem } from './TaskItemDetailDefaultHeader'
import { TaskItemDetailEditSection } from './TaskItemDetailEditSection'
import { ConversationTab } from '../github-item-dialog/discuss-item/conversation-tab'

/**
 * The one detail page every code-hosting work item opens on.
 *
 * The page mounts GitHub's own detail implementation — its header, edit section and
 * conversation — and every source fills it through its adapter: GitHub's helpers are
 * the default writes, other sources inject theirs. A provider contributes slots only
 * for the regions its host owns beyond this (checks, files, pipeline), so all sources
 * are this page instead of each bringing their own.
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
  const capabilities = useMemo(
    () => (target && adapter ? adapter.capabilities(target) : null),
    [adapter, target]
  )

  // Why all hooks run unconditionally: each contribution guards by provider and returns
  // null, so the page composes whichever one claims the target without branching hooks.
  const gitHubSlots = useGitHubSlotsSafe(
    target,
    onClose,
    onCreateWorkspace,
    onReviewRequestsChange,
    refreshExternalKey(target)
  )
  const gitLabSlots = useGitLabSlotsSafe(target, refreshExternalKey(target))
  const slots = gitHubSlots ?? gitLabSlots

  const [detail, setDetail] = useState<TaskItemDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [refreshNonce, setRefreshNonce] = useState(0)
  const [activeTab, setActiveTab] = useState('conversation')
  const [appendedComments, setAppendedComments] = useState<readonly PRComment[]>([])
  const [stateBusy, setStateBusy] = useState(false)
  const [fieldBusy, setFieldBusy] = useState<'labels' | 'assignees' | null>(null)
  const mountedRef = useRef(true)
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
  // previous item's body and optimistic comments before anything is painted.
  useEffect(() => {
    setDetail(null)
    setError(null)
    setAppendedComments([])
    setActiveTab('conversation')
  }, [targetKey])

  useEffect(() => {
    // Why keyed on the header: a provider that claims the whole body (GitHub) loads through
    // its own machinery; a provider adding only tabs (GitLab) still needs the adapter's read.
    if (!target || !adapter || slots?.header) {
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

  // The adapter's comments mapped into the shape GitHub's conversation renders, plus the
  // optimistic ones posted this session.
  const comments = useMemo<PRComment[]>(() => {
    const mapped = (detail?.comments ?? []).map((comment, index) => ({
      id: Number(comment.id) || index + 1,
      author: comment.author ?? '',
      authorAvatarUrl: comment.avatarUrl ?? '',
      body: comment.body,
      createdAt: comment.createdAt,
      url: detail?.url ?? ''
    }))
    return [...mapped, ...appendedComments]
  }, [appendedComments, detail])
  const commentAdded = useCallback((comment: PRComment) => {
    setAppendedComments((current) => [...current, comment])
  }, [])

  const handleToggleState = useCallback(async () => {
    if (!target || !adapter || !detail) {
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
  }, [adapter, detail, refresh, target])

  const saveField = useCallback(
    async (field: 'labels' | 'assignees', values: string[]): Promise<void> => {
      if (!target || !adapter || !detail) {
        return
      }
      setFieldBusy(field)
      try {
        const result = await adapter.save(target, { [field]: values }, detail)
        if (!result.ok) {
          toast.error(result.error)
          return
        }
        refresh()
      } catch (saveError) {
        toast.error(saveError instanceof Error ? saveError.message : String(saveError))
      } finally {
        if (mountedRef.current) {
          setFieldBusy(null)
        }
      }
    },
    [adapter, detail, refresh, target]
  )
  const localState = detail?.state ?? 'open'
  const onLocalStateChange = useCallback((state: 'open' | 'closed' | 'draft' | 'merged') => {
    // Why the fold: the neutral detail has two states; merged/draft are display variants the
    // hosts track — the shared model keeps open/closed.
    setDetail((current) =>
      current ? { ...current, state: state === 'open' ? 'open' : 'closed' } : current
    )
  }, [])

  // Writes GitHub's conversation and edit section use in place of their gh helpers.
  const conversationWrites = useMemo(
    () =>
      target && adapter
        ? {
            saveBody: async (body: string) => {
              if (!detail) {
                return { ok: false as const, error: 'Not loaded yet.' }
              }
              const result = await adapter.save(target, { body }, detail)
              if (result.ok) {
                refresh()
              }
              return result.ok ? { ok: true as const } : { ok: false as const, error: result.error }
            },
            postComment: async (body: string) => {
              const result = await adapter.addComment(target, body)
              if (!result.ok) {
                return null
              }
              return {
                id: Number(result.comment.id) || Date.now() % 1_000_000,
                author: result.comment.author ?? '',
                authorAvatarUrl: '',
                body: result.comment.body,
                createdAt: result.comment.createdAt,
                url: detail?.url ?? ''
              }
            }
          }
        : undefined,
    [adapter, detail, refresh, target]
  )
  if (!target) {
    return null
  }
  const headerWorkItem = toHeaderWorkItem(target, detail)

  const conversationTab: TaskItemDetailTab = {
    id: 'conversation',
    label: t('auto.components.TaskItemDetail.conversation', 'Conversation'),
    icon: <MessageSquare className="size-3.5" />,
    count: detail?.comments.length,
    content: (
      <ConversationTab
        item={headerWorkItem ?? PLACEHOLDER_ITEM}
        repoPath={target.repoPath}
        repoId={target.repoId ?? null}
        sourceContext={target.sourceContext}
        body={detail?.body ?? ''}
        comments={comments}
        files={[]}
        headSha={undefined}
        baseSha={undefined}
        loading={loading}
        detailsLoaded={detail !== null}
        checks={[] as never}
        localState={localState}
        onStateChange={onLocalStateChange}
        projectOrigin={undefined}
        onMutated={refresh}
        onChecksUpdated={() => {}}
        onBodyUpdated={(nextBody) => {
          setDetail((current) => (current ? { ...current, body: nextBody } : current))
        }}
        onCommentAdded={commentAdded}
        onReviewersRequested={() => {}}
        writes={conversationWrites}
      />
    )
  }
  const providerTabs = slots?.tabs ?? []
  const hasProviderConversation = providerTabs.some((tab) => tab.id === 'conversation')
  const tabs: readonly TaskItemDetailTab[] = hasProviderConversation
    ? providerTabs
    : [conversationTab, ...providerTabs]

  const header = slots?.header ?? (
    <TaskItemDetailDefaultHeader
      target={target}
      detail={detail}
      loading={loading}
      onRefresh={async () => refresh()}
      onClose={onClose}
      onUse={() => onCreateWorkspace?.()}
    />
  )
  const editSection = slots?.aboveTabs ?? (
    <TaskItemDetailEditSection
      detail={detail}
      capabilities={capabilities}
      stateBusy={stateBusy}
      fieldBusy={fieldBusy}
      canCreateWorkspace={onCreateWorkspace !== undefined}
      onToggleState={handleToggleState}
      onSaveLabels={(labels) => saveField('labels', labels)}
      onSaveAssignees={(assignees) => saveField('assignees', assignees)}
      onCreateWorkspace={() => onCreateWorkspace?.()}
    />
  )

  return (
    <div
      data-testid="task-item-detail"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border border-border/50 bg-background shadow-sm"
    >
      {header}
      {error && !loading ? (
        <div className="flex-none px-5 pt-3">
          <div className="flex items-center gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            <AlertCircle className="size-3.5 shrink-0" />
            {error}
          </div>
        </div>
      ) : null}
      {editSection}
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
    </div>
  )
}

const PLACEHOLDER_ITEM: GitHubWorkItem = {
  id: 'placeholder',
  repoId: '',
  type: 'issue',
  number: 0,
  title: '',
  state: 'open',
  url: '',
  labels: [],
  updatedAt: '',
  author: null
}

const EMPTY_TARGET: TaskItemDetailRef = {
  provider: 'cnb',
  repoPath: '',
  number: 0,
  kind: 'issue'
}

/** A stable key so the slot hooks' argument objects stay fresh per render without churn. */
function refreshExternalKey(target: TaskItemDetailRef | null): number {
  return target ? target.number : 0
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
