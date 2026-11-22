import { useState } from 'react'
import { LoaderCircle, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ImeTextarea } from '@/lib/text-input/ime/ime-text-field'
import { hasBoundedCommentBodyText } from '@/lib/source-control/review/comments/comment-body-submit-state'
import { isScreenSubmitShortcut } from '@/lib/keyboard/screen-submit-shortcut'
import { useTranslate } from '@/i18n/use-translate'

/**
 * The conversation's comment composer for adapter-backed sources — the same placement
 * and submit behavior as GitHub's own, posting through the injected write.
 */
export function ConversationComposer({
  className,
  placeholder,
  disabled,
  onSubmit
}: {
  className?: string
  placeholder: string
  disabled?: boolean
  onSubmit: (body: string) => Promise<boolean>
}): React.JSX.Element {
  const t = useTranslate()
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const canSubmit = hasBoundedCommentBodyText(body) && !disabled && !submitting
  const submit = async (): Promise<void> => {
    if (!canSubmit) {
      return
    }
    setSubmitting(true)
    try {
      const posted = await onSubmit(body.trim())
      if (posted) {
        setBody('')
      }
    } finally {
      setSubmitting(false)
    }
  }
  return (
    <div className={className}>
      <div className="flex items-end gap-2">
        <ImeTextarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder={placeholder}
          rows={2}
          disabled={disabled || submitting}
          className="min-h-9 w-full resize-none rounded-md border border-input bg-transparent px-2.5 py-1.5 text-sm shadow-xs focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/50"
          onKeyDown={(event) => {
            if (isScreenSubmitShortcut(event) && canSubmit) {
              event.preventDefault()
              void submit()
            }
          }}
        />
        <Button
          size="sm"
          disabled={!canSubmit}
          onClick={() => void submit()}
          className="shrink-0 gap-1.5"
        >
          {submitting ? (
            <LoaderCircle className="size-3.5 animate-spin" />
          ) : (
            <Send className="size-3.5" />
          )}
          {t('auto.components.GitHubItemDialog.84012fa8fb', 'Comment')}
        </Button>
      </div>
    </div>
  )
}
