import { CNB_API_BASE_URL } from './cnb-auth-config'
import type { CnbConnectionStatus } from '../../shared/cnb/cnb-credentials'
import { cancelUnreadResponseBody } from '../lib/unread-response-body'
import { readCnbCliToken } from './cnb-token'

export type { CnbConnectionStatus }

const VERIFY_TIMEOUT_MS = 6000

export type CnbUserResult =
  | { ok: true; account: string | null }
  | { ok: false; reason: 'rejected' | 'unreachable' }

function normalize(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed.length > 0 ? trimmed : null
}

type RawCnbUser = {
  username?: string | null
  nickname?: string | null
}

export function cnbAccountName(user: RawCnbUser | null): string | null {
  return normalize(user?.username) ?? normalize(user?.nickname)
}

export async function fetchCnbUserResult(
  token: string,
  timeoutMs: number = VERIFY_TIMEOUT_MS
): Promise<CnbUserResult> {
  try {
    const response = await fetch(`${CNB_API_BASE_URL}/user`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(timeoutMs)
    })
    if (response.status === 401 || response.status === 403) {
      await cancelUnreadResponseBody(response)
      return { ok: false, reason: 'rejected' }
    }
    if (!response.ok) {
      await cancelUnreadResponseBody(response)
      return { ok: false, reason: 'unreachable' }
    }
    const user: RawCnbUser = await response.json()
    return { ok: true, account: cnbAccountName(user) }
  } catch {
    return { ok: false, reason: 'unreachable' }
  }
}

/**
 * Whether the `cnb` CLI is signed in. Like `gh`, CNB's login belongs to its CLI, so Orca reads the
 * token the CLI already saved and never keeps one of its own.
 *
 * Preflight calls this without `resolveAccount`: preflight must stay local, and the account name
 * is display-only, so it costs a network read only where a human is looking.
 */
export async function getCnbConnectionStatus(
  options: { resolveAccount?: boolean } = {}
): Promise<CnbConnectionStatus> {
  const token = await readCnbCliToken()
  if (!token) {
    return { configured: false, account: null }
  }
  const account = options.resolveAccount === true ? await readCnbAccount(token) : null
  return { configured: true, account }
}

/** Account name is display-only; a failed read must not report the connection as missing. */
async function readCnbAccount(token: string): Promise<string | null> {
  const result = await fetchCnbUserResult(token)
  return result.ok ? result.account : null
}
