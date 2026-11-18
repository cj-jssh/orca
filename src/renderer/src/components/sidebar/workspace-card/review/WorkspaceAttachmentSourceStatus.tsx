import type React from 'react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'

export function WorkspaceAttachmentSourceStatus({
  error,
  onRetry
}: {
  error: string | null
  onRetry: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const message: string | null =
    error ?? t('workspace.links.inlineSearchHint', 'Select a result to attach it.')
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground"
    >
      {message ? <span>{message}</span> : null}
      {error ? (
        <Button type="button" variant="link" size="xs" onClick={onRetry}>
          {t('workspace.links.retrySource', 'Retry')}
        </Button>
      ) : null}
    </div>
  )
}
