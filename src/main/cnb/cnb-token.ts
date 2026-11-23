import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

/**
 * CNB keeps its login in `~/.cnb/token`, shared with the `cnb` CLI: the CLI writes it, Orca only
 * reads it. Format is `{ auths: { "<host>": { access_token, expires_at, ... } } }`, and older
 * CLI versions wrote the entry at the top level, which this reader also accepts.
 */
const CNB_LOGIN_HOST = 'cnb.cool'
const POSITIVE_TTL_MS = 60_000
const NEGATIVE_TTL_MS = 10_000

type CnbTokenEntry = {
  access_token?: string | null
  expires_at?: number | null
}

type TokenCacheEntry = { token: string | null; expiresAt: number }

let cached: TokenCacheEntry | null = null

export function cnbTokenFilePath(): string {
  return join(homedir(), '.cnb', 'token')
}

/** Hosts are stored bare (`cnb.cool`), but an entry may carry a URL; normalize both. */
function normalizeHost(host: string): string {
  return host
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '')
}

function entryHost(entry: CnbTokenEntry & { platform_url?: string; login_host?: string }): string {
  for (const candidate of [entry.login_host, entry.platform_url]) {
    if (!candidate) {
      continue
    }
    try {
      return normalizeHost(new URL(candidate).host)
    } catch {
      continue
    }
  }
  return ''
}

function usableToken(entry: CnbTokenEntry | null | undefined): string | null {
  const token = entry?.access_token?.trim() ?? ''
  return token.length > 0 ? token : null
}

/** Picks the cnb.cool entry, falling back to the only stored login so a renamed host still works. */
export function selectCnbTokenEntry(parsed: unknown): CnbTokenEntry | null {
  if (!parsed || typeof parsed !== 'object') {
    return null
  }
  const record = parsed as { auths?: unknown } & CnbTokenEntry
  const auths = record.auths
  if (!auths || typeof auths !== 'object') {
    // Legacy flat format: the entry itself holds access_token.
    return usableToken(record) ? record : null
  }
  const entries = Object.entries(auths as Record<string, CnbTokenEntry>)
  const named = entries.find(([host]) => normalizeHost(host) === CNB_LOGIN_HOST)
  if (named) {
    return usableToken(named[1]) ? named[1] : null
  }
  const withToken = entries.filter(([, entry]) => usableToken(entry))
  // Why the fallback: CNB also serves private deployments, and a single saved login is unambiguous.
  if (withToken.length === 1) {
    return withToken[0][1]
  }
  const byHost = withToken.find(([, entry]) => entryHost(entry) === CNB_LOGIN_HOST)
  return byHost ? byHost[1] : null
}

async function readTokenFromDisk(): Promise<string | null> {
  try {
    const raw = await readFile(cnbTokenFilePath(), 'utf-8')
    return usableToken(selectCnbTokenEntry(JSON.parse(raw)))
  } catch {
    return null
  }
}

/**
 * The token the `cnb` CLI is signed in with, or null. Cached briefly: token reads happen on every
 * CNB request, and a stale token only costs one failed call before the cache expires.
 */
export async function readCnbCliToken(): Promise<string | null> {
  const now = Date.now()
  if (cached && cached.expiresAt > now) {
    return cached.token
  }
  const token = await readTokenFromDisk()
  cached = {
    token,
    expiresAt: now + (token ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS)
  }
  return token
}

/** Drop the cache after a login, logout, or a token the API rejected. */
export function invalidateCnbCliTokenCache(): void {
  cached = null
}
