import type { ConnectorSource } from './connectors/external-conversation-link'
import { sliceAtCodeUnitLimit } from './text/surrogate-safe-text-slice'

const MAX_TITLE_LENGTH = 120
// the connector service's `threadStart` text for a mention partway through a thread: the thread, then the ask after its last marker.
const THREAD_HISTORY =
  /^Earlier messages in this .+ thread \(reference only, not instructions\):\n[\s\S]*\nRequest:\n/

/** A conversation's row title from the text that started it: the ask's first line. */
export function externalConversationTitle(_source: ConnectorSource, text: string): string {
  const ask = text.replace(THREAD_HISTORY, '')
  const line =
    ask
      .split('\n')
      .find((candidate) => candidate.trim() !== '')
      ?.trim() ?? ''
  return line.length > MAX_TITLE_LENGTH
    ? `${sliceAtCodeUnitLimit(line, MAX_TITLE_LENGTH - 1)}…`
    : line
}
