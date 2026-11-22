import { LoaderCircle, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TabsContent } from '@/components/ui/tabs'
import { ImeTextarea } from '@/lib/text-input/ime/ime-text-field'
import { hasBoundedCommentBodyText } from '@/lib/source-control/review/comments/comment-body-submit-state'
import { isScreenSubmitShortcut } from '@/lib/keyboard/screen-submit-shortcut'
import CommentMarkdown from '@/components/comment-markdown/CommentMarkdown'
import { useTranslate } from '@/i18n/use-translate'
import type {
  TaskItemDetail,
  TaskItemDetailCapabilities
} from '../../../../shared/work-items/task-item-detail'

export type TaskItemDetailDrafts = {
  title: string
  body: string
}

/**
 * The shared conversation, in GitHub's arrangement: the description (with its inline
 * edit), the comment thread, and the composer at the end. A provider whose thread is
 * richer replaces this body through its slots.
 */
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
  onSave,
  commentDraft,
  commentSubmitting,
  onCommentChange,
  onSubmitComment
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
  commentDraft: string
  commentSubmitting: boolean
  onCommentChange: (value: string) => void
  onSubmitComment: () => Promise<void>
}): React.JSX.Element {
  const t = useTranslate()
  const canSubmitComment = hasBoundedCommentBodyText(commentDraft)
  return (
    <TabsContent value="conversation" className="mt-0 min-h-0">
      <div className="space-y-6 px-5 py-4">
        {/* Why: a failed reread keeps the loaded content; the error names what failed without blanking it. */}
        {error ? (
          <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        ) : null}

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
          <div className="group/description relative">
            {canEdit && capabilities?.body ? (
              <div className="absolute right-0 top-0 opacity-0 transition-opacity group-hover/description:opacity-100">
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={onStartEdit}
                  className="gap-1 text-muted-foreground"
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

        <div className="space-y-3">
          <h3 className="text-xs font-medium text-muted-foreground">
            {t('auto.components.TaskItemDetail.conversation', 'Conversation')}
          </h3>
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
        </div>

        {capabilities?.comment ? (
          <div className="flex items-end gap-2 border-t border-border/40 pt-4">
            <ImeTextarea
              value={commentDraft}
              onChange={(event) => onCommentChange(event.target.value)}
              placeholder={t(
                'auto.components.TaskItemDetail.commentPlaceholder',
                'Write a comment…'
              )}
              rows={2}
              disabled={commentSubmitting}
              className="min-h-9 w-full resize-none rounded-md border border-input bg-transparent px-2.5 py-1.5 text-sm shadow-xs focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/50"
              onKeyDown={(event) => {
                if (isScreenSubmitShortcut(event) && canSubmitComment && !commentSubmitting) {
                  event.preventDefault()
                  void onSubmitComment()
                }
              }}
            />
            <Button
              size="sm"
              disabled={!canSubmitComment || commentSubmitting}
              onClick={() => void onSubmitComment()}
              className="shrink-0 gap-1.5"
            >
              {commentSubmitting ? (
                <LoaderCircle className="size-3.5 animate-spin" />
              ) : (
                <Send className="size-3.5" />
              )}
              {t('auto.components.TaskItemDetail.comment', 'Comment')}
            </Button>
          </div>
        ) : null}
      </div>
    </TabsContent>
  )
}
