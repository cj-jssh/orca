import { useMemo } from 'react'
import { getLocalPreflightContext } from '@/runtime/hosts/preflight/local-preflight-context'
import { localPreflightContextKey } from '@/runtime/hosts/preflight/local-preflight-context-key'
import { useAppStore } from '@/store/index'
import type { TaskProvider } from '../../../../../shared/work-items/task-providers'
import {
  getTaskProviderProbe,
  isTaskProviderProbeConnected
} from '../../../../../shared/work-items/task-provider-capabilities'
import type { TaskProviderReadiness } from './task-source-setup-state'

export function useTaskSourceProviderReadiness(
  visibleProviders: readonly TaskProvider[]
): Record<TaskProvider, TaskProviderReadiness> {
  const preflightStatus = useAppStore((s) => s.preflightStatus)
  const preflightStatusChecked = useAppStore((s) => s.preflightStatusChecked)
  const preflightStatusContextKey = useAppStore((s) => s.preflightStatusContextKey)
  const preflightStatusError = useAppStore((s) => s.preflightStatusError)
  const preflightStatusLoading = useAppStore((s) => s.preflightStatusLoading)
  const expectedPreflightContextKey = useAppStore((s) =>
    localPreflightContextKey(getLocalPreflightContext(s))
  )

  const preflightCurrent = preflightStatusContextKey === expectedPreflightContextKey
  const reviewChecking = preflightStatusLoading || !preflightStatusChecked || !preflightCurrent
  // Failed preflight retains stale status; reject it so Task Sources agrees with Integrations.
  const reviewReadyForConnection = !reviewChecking && preflightStatusError === null
  const reviewUnavailable = !reviewChecking && preflightStatusError !== null
  // One probe per provider, so Settings' "Ready" cannot disagree with the Tasks page.
  const connectedFor = (provider: TaskProvider): boolean =>
    reviewReadyForConnection && isTaskProviderProbeConnected(getTaskProviderProbe(provider, preflightStatus))
  // Normalization returns a new array, so memoize by provider contents.
  const visibleProvidersKey = visibleProviders.join(',')

  return useMemo(() => {
    const visible = new Set(visibleProvidersKey.split(',') as TaskProvider[])
    return {
      github: {
        connected: connectedFor('github'),
        checking: reviewChecking,
        unavailable: reviewUnavailable,
        visible: visible.has('github')
      },
      gitlab: {
        connected: connectedFor('gitlab'),
        checking: reviewChecking,
        unavailable: reviewUnavailable,
        visible: visible.has('gitlab')
      },
      cnb: {
        connected: connectedFor('cnb'),
        checking: reviewChecking,
        unavailable: reviewUnavailable,
        visible: visible.has('cnb')
      }
    }
  }, [preflightStatus, reviewChecking, reviewUnavailable, visibleProvidersKey])
}
