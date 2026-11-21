import { CNB_API_BASE_URL } from './cnb-auth-config'
import { resolveCnbToken } from './resolve-auth'
import { cancelUnreadResponseBody } from '../lib/unread-response-body'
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
}

function authHeaders(): Record<string, string> | null {
  const token = resolveCnbToken()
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

export async function requestCnbIssueJson<T>(
  path: string,
  init: { method?: string; searchParams?: Record<string, string | number>; body?: unknown } = {}
): Promise<{ ok: true; data: T } | { ok: false; error: CnbIssueRequestError }> {
  const headers = authHeaders()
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
      await cancelUnreadResponseBody(response)
      return { ok: false, error: { status: response.status, message: `HTTP ${response.status}` } }
    }
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: CNB's JSON payload is the caller's T; the API shape is documented per endpoint.
    return { ok: true, data: (await response.json()) as T }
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
  const errorCode: keyof typeof CNB_ISSUE_FAILURE_COPY =
    error.status === 401 || error.status === 403
      ? 'authRequired'
      : error.status === null
        ? 'unreachable'
        : 'rejected'
  return { ok: false, error: CNB_ISSUE_FAILURE_COPY[errorCode], errorCode }
}

export function cnbIssueRepoPath(repo: CnbRepoRef): string {
  return repo.slug
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}
