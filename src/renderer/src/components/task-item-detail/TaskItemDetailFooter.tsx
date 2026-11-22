import { LoaderCircle, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ImeTextarea } from '@/lib/text-input/ime/ime-text-field'
import { isScreenSubmitShortcut } from '@/lib/keyboard/screen-submit-shortcut'
import { useTranslate } from '@/i18n/use-translate'
import type {
  TaskItemDetail,
  TaskItemDetailCapabilities
} from '../../../../shared/work-items/task-item-detail'

/**
 * The shared page's comment composer. State changes, field edits and the workspace
 * action live in the edit strip above the conversation, GitHub-style; only the
 * thread's composer stays at the bottom.
 */
export function TaskItemDetailFooter({
  capabilities,
  commentDraft,
  commentSubmitting,
  canSubmitComment,
  showComposer,
  onCommentChange,
  onSubmitComment
}: {
  detail: TaskItemDetail | null
  capabilities: TaskItemDetailCapabilities | null
  commentDraft: string
  commentSubmitting: boolean
  canSubmitComment: boolean
  /** False when the provider's own conversation posts comments (GitHub's does). */
  showComposer: boolean
  onCommentChange: (value: string) => void
  onSubmitComment: () => Promise<void>
}): React.JSX.Element {
  const t = useTranslate()
  if (!showComposer || !capabilities?.comment) {
    return <footer className="flex-none border-t border-border/40" />
  }
  return (
    <footer className="flex-none border-t border-border/40 px-5 py-3">
      <div className="flex items-end gap-2">
        <ImeTextarea
          value={commentDraft}
          onChange={(event) => onCommentChange(event.target.value)}
          placeholder={t('auto.components.TaskItemDetail.commentPlaceholder', 'Write a comment…')}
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
    </footer>
  )
}
