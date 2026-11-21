import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { CircleDot, GitMerge } from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { hasBoundedCommentBodyText } from '@/lib/source-control/review/comments/comment-body-submit-state'
import { useTranslate } from '@/i18n/use-translate'
import type {
  TaskItemDetail,
  TaskItemDetailCapabilities,
  TaskItemDetailPatch,
  TaskItemDetailRef
} from '../../../../shared/work-items/task-item-detail'
import { getTaskItemDetailAdapter } from '../../lib/work-items/task-item-detail/task-item-detail-adapters'
import { TaskItemDetailHeader } from './TaskItemDetailHeader'
import { TaskItemDetailBody, type TaskItemDetailDrafts } from './TaskItemDetailBody'
import { TaskItemDetailFooter } from './TaskItemDetailFooter'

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
 * The one work-item detail surface.
 *
 * It knows nothing about any host: the adapter for the row's provider loads the detail,
 * and writes go back through the same adapter. Adding a source adds an adapter, not a
 * page — which is the whole point of the neutral model.
 */
export function TaskItemDetailPanel({
  target,
  onClose,
  onCreateWorkspace
}: {
  target: TaskItemDetailRef | null
  onClose: () => void
  onCreateWorkspace?: () => void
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
  const [editing, setEditing] = useState(false)
  const [drafts, setDrafts] = useState<TaskItemDetailDrafts>(EMPTY_DRAFTS)
  const [saving, setSaving] = useState(false)
  const [stateBusy, setStateBusy] = useState(false)
  const [commentDraft, setCommentDraft] = useState('')
  const [commentSubmitting, setCommentSubmitting] = useState(false)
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
  // previous item's body and drafts before anything is painted.
  useEffect(() => {
    setDetail(null)
    setEditing(false)
    setDrafts(EMPTY_DRAFTS)
    setError(null)
    setCommentDraft('')
  }, [targetKey])

  useEffect(() => {
    if (!target || !adapter) {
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
  }, [adapter, refreshNonce, target])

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

  const Icon = target?.kind === 'change' ? GitMerge : CircleDot
  const prefix = target?.kind === 'change' && target.provider === 'gitlab' ? '!' : '#'
  const canEdit =
    capabilities !== null &&
    (capabilities.title || capabilities.body || capabilities.labels || capabilities.assignees)

  return (
    <Sheet open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl"
      >
        <SheetTitle className="sr-only">
          {detail?.title ?? t('auto.components.TaskItemDetail.untitled', 'Work item')}
        </SheetTitle>
        <SheetDescription className="sr-only">
          {t('auto.components.TaskItemDetail.subtitle', 'Work item detail')}
        </SheetDescription>

        <TaskItemDetailHeader
          detail={detail}
          number={target?.number ?? null}
          icon={<Icon className="mt-0.5 size-5 text-muted-foreground" />}
          prefix={prefix}
          loading={loading}
          onRefresh={refresh}
          onClose={onClose}
        />

        <Tabs defaultValue="description" className="flex min-h-0 flex-1 flex-col">
          <TabsList className="mx-5 mt-3 self-start">
            <TabsTrigger value="description">
              {t('auto.components.TaskItemDetail.description', 'Description')}
            </TabsTrigger>
            <TabsTrigger value="conversation">
              {t('auto.components.TaskItemDetail.conversation', 'Conversation')}
              {detail && detail.comments.length > 0 ? (
                <span className="ml-1.5 rounded-full bg-muted px-1.5 text-[10px] font-medium">
                  {detail.comments.length}
                </span>
              ) : null}
            </TabsTrigger>
          </TabsList>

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
        </Tabs>

        <TaskItemDetailFooter
          detail={detail}
          capabilities={capabilities}
          commentDraft={commentDraft}
          commentSubmitting={commentSubmitting}
          canSubmitComment={canSubmitComment}
          stateBusy={stateBusy}
          onCommentChange={setCommentDraft}
          onSubmitComment={handleSubmitComment}
          onToggleState={handleToggleState}
          {...(onCreateWorkspace ? { onCreateWorkspace } : {})}
        />
      </SheetContent>
    </Sheet>
  )
}
