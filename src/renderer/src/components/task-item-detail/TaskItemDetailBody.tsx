import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TabsContent } from '@/components/ui/tabs'
import CommentMarkdown from '@/components/comment-markdown/CommentMarkdown'
import { useTranslate } from '@/i18n/use-translate'
import type {
  TaskItemDetail,
  TaskItemDetailCapabilities
} from '../../../../shared/work-items/task-item-detail'

export type TaskItemDetailDrafts = {
  title: string
  body: string
  labels: string
  assignees: string
}

/** The editable body of the neutral detail panel: description, edit form and the thread. */
export function TaskItemDetailBody({
  capabilities,
  detail,
  error,
  loading,
  editing,
  saving,
  drafts,
  canEdit,
  onDraftChange,
  onStartEdit,
  onCancelEdit,
  onSave
}: {
  capabilities: TaskItemDetailCapabilities | null
  detail: TaskItemDetail | null
  error: string | null
  loading: boolean
  editing: boolean
  saving: boolean
  drafts: TaskItemDetailDrafts
  canEdit: boolean
  onDraftChange: (next: (current: TaskItemDetailDrafts) => TaskItemDetailDrafts) => void
  onStartEdit: () => void
  onCancelEdit: () => void
  onSave: () => Promise<void>
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 scrollbar-sleek">
      {/* Why: a failed reread keeps the loaded content; the error names what failed without blanking it. */}
      {error ? (
        <div className="mb-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      ) : null}
      <TabsContent value="description" className="mt-0 space-y-3">
        {loading && !detail ? (
          <div className="flex items-center justify-center py-12">
            <LoaderCircle className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : editing ? (
          <div className="space-y-3">
            {capabilities?.title ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  {t('auto.components.TaskItemDetail.fieldTitle', 'Title')}
                </label>
                <input
                  value={drafts.title}
                  onChange={(event) =>
                    onDraftChange((current) => ({ ...current, title: event.target.value }))
                  }
                  disabled={saving}
                  className="h-9 w-full rounded-md border border-input bg-transparent px-2.5 text-sm shadow-xs focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/50"
                />
              </div>
            ) : null}
            {capabilities?.body ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  {t('auto.components.TaskItemDetail.fieldDescription', 'Description')}
                </label>
                <textarea
                  value={drafts.body}
                  onChange={(event) =>
                    onDraftChange((current) => ({ ...current, body: event.target.value }))
                  }
                  rows={8}
                  disabled={saving}
                  className="min-h-40 w-full resize-y rounded-md border border-input bg-transparent px-2.5 py-2 text-sm shadow-xs focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/50"
                />
              </div>
            ) : null}
            {capabilities?.labels ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  {t('auto.components.TaskItemDetail.fieldLabels', 'Labels')}
                </label>
                <input
                  value={drafts.labels}
                  onChange={(event) =>
                    onDraftChange((current) => ({ ...current, labels: event.target.value }))
                  }
                  disabled={saving}
                  placeholder="bug, backend"
                  className="h-9 w-full rounded-md border border-input bg-transparent px-2.5 text-sm shadow-xs focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/50"
                />
              </div>
            ) : null}
            {capabilities?.assignees ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  {t('auto.components.TaskItemDetail.fieldAssignees', 'Assignees')}
                </label>
                <input
                  value={drafts.assignees}
                  onChange={(event) =>
                    onDraftChange((current) => ({ ...current, assignees: event.target.value }))
                  }
                  disabled={saving}
                  placeholder="octocat, hubot"
                  className="h-9 w-full rounded-md border border-input bg-transparent px-2.5 text-sm shadow-xs focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/50"
                />
              </div>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={onCancelEdit}
              >
                {t('auto.components.TaskItemDetail.cancel', 'Cancel')}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={saving || (capabilities?.title === true && !drafts.title.trim())}
                onClick={() => void onSave()}
              >
                {saving ? <LoaderCircle className="size-3.5 animate-spin" /> : null}
                {t('auto.components.TaskItemDetail.save', 'Save')}
              </Button>
            </div>
          </div>
        ) : detail ? (
          <div>
            {canEdit ? (
              <div className="mb-3 flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onStartEdit}
                  className="gap-1.5"
                >
                  {t('auto.components.TaskItemDetail.edit', 'Edit')}
                </Button>
              </div>
            ) : null}
            {detail.body.trim() ? (
              <CommentMarkdown
                content={detail.body}
                variant="document"
                className="min-w-0 max-w-full overflow-hidden break-words text-[13px] leading-relaxed [&_a]:break-all [&_code]:break-words [&_pre]:max-w-full"
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                {t('auto.components.TaskItemDetail.noDescription', 'No description.')}
              </p>
            )}
          </div>
        ) : null}
      </TabsContent>

      <TabsContent value="conversation" className="mt-0 space-y-3">
        {detail && detail.comments.length > 0 ? (
          detail.comments.map((comment) => (
            <div key={comment.id} className="rounded-md border border-border/40 bg-muted/30 p-3">
              <div className="mb-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  {comment.author ?? t('auto.components.TaskItemDetail.unknownAuthor', 'unknown')}
                </span>
                {comment.createdAt ? <span>{comment.createdAt}</span> : null}
              </div>
              <CommentMarkdown
                content={comment.body}
                className="min-w-0 max-w-full overflow-hidden break-words text-[13px] leading-relaxed [&_a]:break-all [&_code]:break-words [&_pre]:max-w-full"
              />
            </div>
          ))
        ) : loading && !detail ? (
          <div className="flex items-center justify-center py-12">
            <LoaderCircle className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t('auto.components.TaskItemDetail.noComments', 'No comments yet.')}
          </p>
        )}
      </TabsContent>
    </div>
  )
}
