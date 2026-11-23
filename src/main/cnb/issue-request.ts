import { CNB_API_BASE_URL } from './cnb-auth-config'
import { resolveCnbToken } from './resolve-auth'
import type { CnbRepoRef } from './repository-ref'
import { CNB_ISSUE_FAILURE_COPY } from '../../shared/cnb/cnb-issues'

/**
 * The HTTP plumbing every CNB issue call shares.
 *
 * Kept apart from the read/write endpoints so neither module grows past its size budget
 * and so there is exactly one place that decides auth headers, timeouts and failure copy.
 */
const REQUEST_TIMEOUT_MS = 8000

export type CnbIssueRequestError = {
  status: number | null
  message: string
  /** CNB's own `errmsg`, when the response carried one; it names the exact rejected field. */
  serverMessage?: string
}

async function authHeaders(): Promise<Record<string, string> | null> {
  const token = await resolveCnbToken()
  return token ? { Accept: 'application/json', Authorization: `Bearer ${token}` } : null
}

function apiUrl(path: string, searchParams?: Record<string, string | number>): URL {
  const url = new URL(`${CNB_API_BASE_URL}${path}`)
  if (searchParams) {
    for (const [key, value] of Object.entries(searchParams)) {
      url.searchParams.set(key, String(value))
    }
  }
  return url
}

/** CNB reports failures as `{ errcode, errmsg }`; the message is the only part worth showing. */
async function readServerMessage(response: Response): Promise<string> {
  try {
    const text = await response.text()
    const parsed: unknown = JSON.parse(text)
    if (!parsed || typeof parsed !== 'object' || !('errmsg' in parsed)) {
      return ''
    }
    const message: unknown = parsed.errmsg
    return typeof message === 'string' ? message.trim() : ''
  } catch {
    return ''
  }
}

export async function requestCnbIssueJson<T>(
  path: string,
  init: { method?: string; searchParams?: Record<string, string | number>; body?: unknown } = {}
): Promise<{ ok: true; data: T } | { ok: false; error: CnbIssueRequestError }> {
  const headers = await authHeaders()
  if (!headers) {
    return { ok: false, error: { status: 401, message: CNB_ISSUE_FAILURE_COPY.authRequired } }
  }
  try {
    const response = await fetch(apiUrl(path, init.searchParams), {
      method: init.method ?? 'GET',
      headers:
        init.body === undefined ? headers : { ...headers, 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    })
    if (!response.ok) {
      const serverMessage = await readServerMessage(response)
      return {
        ok: false,
        error: {
          status: response.status,
          message: `HTTP ${response.status}`,
          ...(serverMessage ? { serverMessage } : {})
        }
      }
    }
    // Why not response.json(): some CNB writes answer 2xx with an empty body, and parsing it
    // would report a success as a failure.
    const text = await response.text()
    if (!text.trim()) {
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: an empty body is the caller's "no payload"; endpoints that need fields map null away.
      return { ok: true, data: undefined as T }
    }
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: CNB's JSON payload is the caller's T; the API shape is documented per endpoint.
    return { ok: true, data: JSON.parse(text) as T }
  } catch (error) {
    return {
      ok: false,
      error: { status: null, message: error instanceof Error ? error.message : String(error) }
    }
  }
}

export function cnbIssueFailure(error: CnbIssueRequestError): {
  ok: false
  error: string
  errorCode: keyof typeof CNB_ISSUE_FAILURE_COPY
} {
  // Why 403 is not "authRequired": the token is valid but lacks a scope, so telling the user to
  // reconnect would loop them through a login that cannot grant it.
  const errorCode: keyof typeof CNB_ISSUE_FAILURE_COPY =
    error.status === 401
      ? 'authRequired'
      : error.status === 403
        ? 'forbidden'
        : error.status === null
          ? 'unreachable'
          : 'rejected'
  const copy = CNB_ISSUE_FAILURE_COPY[errorCode]
  return {
    ok: false,
    // CNB's errmsg names the rejected field, so prefer it over our generic sentence.
    error: error.serverMessage ? `${copy} (${error.serverMessage})` : copy,
    errorCode
  }
}

export function cnbIssueRepoPath(repo: CnbRepoRef): string {
  return repo.slug
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}
