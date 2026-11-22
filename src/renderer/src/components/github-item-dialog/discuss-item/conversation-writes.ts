import type { PRComment } from '../../../../../shared/github/comments/comment-types'

/**
 * The writes a conversation needs, supplied by the page. GitHub's own helpers are the
 * default when this is absent; every other source injects its adapter here, so the
 * conversation component stays one implementation.
 */
export type TaskItemConversationWrites = {
  /** Replace the description; the representation carries refreshed body image URLs. */
  saveBody: (
    body: string
  ) => Promise<
    | { ok: true; representation?: { bodyImageUrls?: Record<string, string> } }
    | { ok: false; error?: string }
  >
  /** Post a comment, or a reply when `replyTo` is given. Null means the post failed. */
  postComment: (body: string, replyTo?: PRComment) => Promise<PRComment | null>
}
