import type { PreflightStatus } from '../../preload/api/preflight/preflight-api'
import type { TaskProvider } from './task-providers'

/** A provider's connection probe result, normalized from preflight so every caller reads one shape. */
export type TaskProviderConnection = {
  installed: boolean
  authenticated: boolean
}

/** `unsupported` means the host's preflight predates this provider — a capability gap, not a missing install. */
export type TaskProviderProbe = TaskProviderConnection | 'unsupported'

/**
 * Where a provider's credential is read. A `desktop` provider's token never leaves the desktop
 * process, so no remote host can answer its list.
 */
export type TaskProviderCredentialScope = 'desktop' | 'any-host'

function connection(installed: boolean, authenticated: boolean): TaskProviderConnection {
  return { installed, authenticated }
}

/**
 * One place per provider that decides "is this provider usable". Callers pass the same preflight
 * payload and get the same answer, so the four hand-rolled copies cannot drift apart again.
 */
export function getTaskProviderProbe(
  provider: TaskProvider,
  preflightStatus: PreflightStatus | null
): TaskProviderProbe | null {
  if (!preflightStatus) {
    return null
  }
  switch (provider) {
    case 'github':
      return preflightStatus.gh ?? connection(false, false)
    case 'gitlab':
      // Older servers can lack GitLab preflight; report a capability gap, not a missing glab install.
      return Object.hasOwn(preflightStatus, 'glab')
        ? (preflightStatus.glab ?? connection(false, false))
        : 'unsupported'
    case 'cnb': {
      // Older servers lack CNB preflight; same capability-gap rule as GitLab.
      if (!Object.hasOwn(preflightStatus, 'cnb')) {
        return 'unsupported'
      }
      // CNB signs in through its CLI, so `configured` is "cnb is installed", like gh/glab.
      const cnb = preflightStatus.cnb
      return connection(cnb?.configured === true, cnb?.authenticated === true)
    }
  }
}

/** A provider is available once its credential is present; `unsupported` counts as unavailable. */
export function isTaskProviderProbeReady(probe: TaskProviderProbe | null): boolean {
  return probe !== null && probe !== 'unsupported' && probe.installed
}

/** Fully connected: present AND authenticated, which is what Settings' "Ready" means. */
export function isTaskProviderProbeConnected(probe: TaskProviderProbe | null): boolean {
  return probe !== null && probe !== 'unsupported' && probe.installed && probe.authenticated
}

export function getTaskProviderCredentialScope(
  provider: TaskProvider
): TaskProviderCredentialScope {
  return provider === 'cnb' ? 'desktop' : 'any-host'
}

/** A `desktop`-scoped provider cannot serve a repo on a remote host, so that host is a capability gap. */
export function isTaskProviderHostSupported(
  provider: TaskProvider,
  desktopOwnedHost: boolean
): boolean {
  return getTaskProviderCredentialScope(provider) === 'any-host' || desktopOwnedHost
}
