import { ExternalLink, LoaderCircle, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ImeTextarea } from '@/lib/text-input/ime/ime-text-field'
import { isScreenSubmitShortcut } from '@/lib/keyboard/screen-submit-shortcut'
import { useTranslate } from '@/i18n/use-translate'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import type {
  TaskItemDetail,
  TaskItemDetailCapabilities
} from '../../../../shared/work-items/task-item-detail'

/** Write actions for the neutral detail page: comment, open on the host, close/reopen. */
export function TaskItemDetailFooter({
  detail,
  capabilities,
  commentDraft,
  commentSubmitting,
  canSubmitComment,
  stateBusy,
  showComposer,
  showStateActions,
  onCommentChange,
  onSubmitComment,
  onToggleState,
  onCreateWorkspace
}: {
  detail: TaskItemDetail | null
  capabilities: TaskItemDetailCapabilities | null
  commentDraft: string
  commentSubmitting: boolean
  canSubmitComment: boolean
  stateBusy: boolean
  /** False when the provider's own conversation posts comments (GitHub's does). */
  showComposer: boolean
  /** False when the provider's own sections handle close/reopen. */
  showStateActions: boolean
  onCommentChange: (value: string) => void
  onSubmitComment: () => Promise<void>
  onToggleState: () => Promise<void>
  onCreateWorkspace?: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <footer className="flex-none space-y-3 border-t border-border/40 px-5 py-3">
      {showComposer && capabilities?.comment ? (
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
      ) : null}

      <div className="flex items-center justify-between gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={!detail?.url}
          onClick={(event) => {
            if (detail?.url) {
              openAppHttpLink(detail.url, { event })
            }
          }}
          className="gap-1.5"
        >
          <ExternalLink className="size-3.5" />
          {t('auto.components.TaskItemDetail.openInHost', 'Open in browser')}
        </Button>
        <div className="flex items-center gap-2">
          {onCreateWorkspace && detail ? (
            <Button variant="outline" size="sm" onClick={onCreateWorkspace}>
              {t('auto.components.TaskItemDetail.createWorkspace', 'Create workspace')}
            </Button>
          ) : null}
          {capabilities?.state && detail && showStateActions ? (
            <Button
              variant="outline"
              size="sm"
              disabled={stateBusy}
              onClick={() => void onToggleState()}
            >
              {stateBusy ? <LoaderCircle className="size-3.5 animate-spin" /> : null}
              {detail.state === 'open'
                ? t('auto.components.TaskItemDetail.closeIssue', 'Close')
                : t('auto.components.TaskItemDetail.reopenIssue', 'Reopen')}
            </Button>
          ) : null}
        </div>
      </div>
    </footer>
  )
}
