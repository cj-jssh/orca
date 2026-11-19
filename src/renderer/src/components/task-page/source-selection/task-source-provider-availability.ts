import { parseExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import type { TaskProvider } from '../../../../../shared/work-items/task-providers'
import {
  getTaskProviderProbe,
  isTaskProviderHostSupported,
  type TaskProviderProbe
} from '../../../../../shared/work-items/task-provider-capabilities'
import type { PreflightStatus } from '../../../../../preload/api/preflight/preflight-api'
import type { TaskSourceContext } from '../../../../../shared/work-items/task-source-context'
import type { TaskSourceHostAvailability } from './task-source-context-summary'

type ProviderAvailabilityStatus = TaskProviderProbe

export type RuntimeProviderPreflightStatus = {
  checked: boolean
  status: PreflightStatus | null
}

function isDesktopOwnedHost(hostId: TaskSourceContext['hostId']): boolean {
  const parsed = parseExecutionHostId(hostId)
  return parsed?.kind !== 'runtime'
}

function getProviderReason(
  status: ProviderAvailabilityStatus
): TaskSourceHostAvailability['reason'] | null {
  if (status === 'unsupported') {
    return 'unsupported-provider'
  }
  if (!status.installed) {
    return 'unavailable-source-tool'
  }
  if (!status.authenticated) {
    return 'missing-provider-auth'
  }
  return null
}

export function getRepoBackedProviderAvailability(args: {
  provider: Extract<TaskProvider, 'github' | 'gitlab' | 'cnb'>
  contexts: readonly TaskSourceContext[]
  preflightStatus: PreflightStatus | null
  preflightReady: boolean
  runtimePreflightStatusByHostId?: ReadonlyMap<
    TaskSourceContext['hostId'],
    RuntimeProviderPreflightStatus
  >
}): TaskSourceHostAvailability[] {
  return args.contexts.flatMap((context) => {
    const desktopOwned = isDesktopOwnedHost(context.hostId)
    // A desktop-scoped credential can never answer a remote host's list.
    if (!isTaskProviderHostSupported(args.provider, desktopOwned)) {
      return [{ hostId: context.hostId, reason: 'unsupported-provider' }]
    }
    const hostPreflight = desktopOwned
      ? { checked: args.preflightReady, status: args.preflightStatus }
      : args.runtimePreflightStatusByHostId?.get(context.hostId)
    if (!hostPreflight?.checked) {
      return []
    }
    const status = getTaskProviderProbe(args.provider, hostPreflight.status)
    const reason = status ? getProviderReason(status) : null
    return reason ? [{ hostId: context.hostId, reason }] : []
  })
}
