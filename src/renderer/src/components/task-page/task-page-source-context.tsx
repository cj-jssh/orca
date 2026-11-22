import { githubCandidateOwner } from '@/store/github/sources/source-preference-ownership'
import { getTaskPageRepoSourceContext } from '@/lib/work-items/task-repo-source-context'
export {
  getTaskPageRepoSourceContext,
  buildGitLabProviderIdentity
} from '@/lib/work-items/task-repo-source-context'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import type { GitLabWorkItem } from '../../../../shared/gitlab/gitlab-types'
import type { CnbIssueSummary } from '../../../../shared/cnb/cnb-issues'
import type { TaskItemDetailRef } from '../../../../shared/work-items/task-item-detail'
import type { TaskProvider } from '../../../../shared/work-items/task-providers'
import type { Repo } from '../../../../shared/repository/repo-types'
import { getWorkItemRepo } from '@/lib/work-items/work-item-repo-row'
import type { TaskPageRepoCacheRowInput } from './task-page-cache-selectors'
import {
  getLinkedWorkItemWorkspaceName,
  getLinkedWorkItemSuggestedName
} from '../../../../shared/workspace/naming/workspace-name'
import {
  type TaskSourceContext,
  getTaskSourceCacheScope
} from '../../../../shared/work-items/task-source-context'
import type { ExecutionHostRegistryEntry } from '../../../../shared/execution-host/execution-host-registry-entry'
import {
  getAccountBackedTaskSourceSummary,
  type TaskSourceContextSummary,
  type TaskSourceHostAvailability
} from './source-selection/task-source-context-summary'
import { TASK_SOURCE_CONTEXT_RUNTIME_CAPABILITY } from '../../../../shared/work-items/task-source-runtime-capabilities'
import { cn } from '@/lib/class-names'
import { formatUiRelativeTimeFromDate } from '@/i18n/relative-time-format'
import type { Translate } from '@/i18n/use-translate'
export const TASK_SEARCH_DEBOUNCE_MS = 300
export const PR_CHECKS_EAGER_PREFETCH_LIMIT = 20
export const GITHUB_TASK_GRID_CLASS =
  'min-w-[790px] grid-cols-[72px_minmax(320px,1fr)_84px_100px_92px_122px]'
export const GITHUB_PR_TASK_GRID_CLASS =
  'min-w-[1020px] grid-cols-[72px_minmax(360px,2fr)_132px_128px_132px_92px_158px]'
// Why: sticky cells need the row's opaque, animated surface to prevent bleed and hover flashes.
export const GITHUB_TASK_ROW_SURFACE_CLASS = 'bg-background transition-colors'
export const GITHUB_TASK_ROW_HOVER_SURFACE_CLASS = 'group-hover/github-task-row:bg-accent'
export const GITHUB_TASK_HEADER_SURFACE_CLASS =
  '[background:color-mix(in_srgb,var(--muted)_25%,var(--background))]'
export function getGitHubWorkItemWorkspaceSeed(item: GitHubWorkItem): string {
  return getLinkedWorkItemWorkspaceName(item)?.seedName ?? getLinkedWorkItemSuggestedName(item)
}
export function getGitLabWorkItemWorkspaceSeed(item: GitLabWorkItem): string {
  return (
    getLinkedWorkItemWorkspaceName({
      type: item.type,
      provider: 'gitlab',
      number: item.number,
      title: item.title
    })?.seedName ?? getLinkedWorkItemSuggestedName(item)
  )
}
export function getCnbIssueWorkspaceSeed(issue: CnbIssueSummary): string {
  return (
    getLinkedWorkItemWorkspaceName({
      type: 'issue',
      provider: 'cnb',
      number: issue.number,
      title: issue.title
    })?.seedName ?? getLinkedWorkItemSuggestedName(issue)
  )
}
/** The neutral surface's routing identity for a CNB row; null when its repo is unknown. */
export function buildCnbTaskItemDetailRef(args: {
  issue: CnbIssueSummary
  repoId: string | null
  repoPath: string | null
  repo: Repo | null
}): TaskItemDetailRef | null {
  if (!args.repoPath || !args.repoId) {
    return null
  }
  return {
    provider: 'cnb',
    repoPath: args.repoPath,
    repoId: args.repoId,
    number: args.issue.number,
    kind: 'issue',
    sourceContext: getTaskPageRepoSourceContext(args.repo, 'cnb'),
    row: { cnb: args.issue }
  }
}

/** The shared page's routing identity for a GitLab row; the row rides along for its host's sections. */
export function buildGitLabTaskItemDetailRef(
  item: GitLabWorkItem,
  repos: readonly Repo[]
): TaskItemDetailRef | null {
  const repo = getWorkItemRepo(repos, item) ?? null
  if (!repo) {
    return null
  }
  return {
    provider: 'gitlab',
    repoPath: repo.path,
    repoId: repo.id,
    ...(item.repoHostId ? { repoHostId: item.repoHostId } : {}),
    number: item.number,
    kind: item.type === 'mr' ? 'change' : 'issue',
    sourceContext: getTaskPageRepoSourceContext(repo, 'gitlab', item.projectRef),
    ...(item.projectRef ? { projectRef: item.projectRef } : {}),
    row: { gitlab: item }
  }
}

/** The shared page's routing identity for a GitHub row; the row rides along for its host's sections. */
export function buildGitHubTaskItemDetailRef(
  item: GitHubWorkItem,
  repos: readonly Repo[]
): TaskItemDetailRef | null {
  const repo = getWorkItemRepo(repos, item) ?? null
  if (!repo) {
    return null
  }
  return {
    provider: 'github',
    repoPath: repo.path,
    repoId: repo.id,
    ...(item.repoHostId ? { repoHostId: item.repoHostId } : {}),
    number: item.number,
    kind: item.type === 'pr' ? 'change' : 'issue',
    sourceContext: getTaskPageRepoSourceContext(repo, 'github'),
    row: { github: item }
  }
}

/** The GitHub fan-out's repo arguments; a repo on a host known unreachable is marked, not dialled. */
/**
 * Which task source a repository's remote answers, from its canonical remote host.
 *
 * The panel files issues by repo choice, and the repo's remote is what binds it to a
 * source — so this is the only classification the unified creator needs.
 */
export function getTaskPageRepoProvider(
  repo: Pick<Repo, 'gitRemoteIdentity'>
): TaskProvider | null {
  const host = repo.gitRemoteIdentity?.canonicalKey.split('/')[0]?.toLowerCase() ?? ''
  if (!host) {
    return null
  }
  if (host === 'cnb.cool') {
    return 'cnb'
  }
  if (host === 'github.com' || host.endsWith('.github.com')) {
    return 'github'
  }
  if (host === 'gitlab.com' || host.includes('gitlab')) {
    return 'gitlab'
  }
  return null
}

export function getTaskPageGitHubRepoArgs(
  repos: readonly Repo[],
  unreachableHostIds: ReadonlySet<TaskSourceContext['hostId']>
) {
  return repos.map((repo) => {
    const sourceContext = getTaskPageRepoSourceContext(repo, 'github')
    return {
      repoId: repo.id,
      path: repo.path,
      executionHostId: repo.executionHostId,
      sourceContext,
      hostUnreachable: Boolean(sourceContext && unreachableHostIds.has(sourceContext.hostId))
    }
  })
}
export function getTaskSourceHostAvailabilityForHost(
  host: ExecutionHostRegistryEntry | null | undefined,
  hostId: TaskSourceContext['hostId']
): TaskSourceHostAvailability | null {
  if (!host) {
    return null
  }
  if (host.kind === 'runtime') {
    if (!host.capabilities) {
      return {
        hostId,
        reason: 'checking-task-source-capability'
      }
    }
    if (!host.capabilities.includes(TASK_SOURCE_CONTEXT_RUNTIME_CAPABILITY)) {
      return {
        hostId,
        reason: 'missing-task-source-capability'
      }
    }
  }
  if (host.health === 'local' || host.health === 'available') {
    return null
  }
  return {
    hostId,
    health: host.health,
    status: host.connectionStatus
  }
}
/** Projects boards have no source row: name the shared row-less host, not the selected repos. */
export function getGitHubProjectSourceSummary(
  args: {
    providerLabel: string
    hostId: TaskSourceContext['hostId']
    host: ExecutionHostRegistryEntry | null | undefined
    hostLabelById: ReadonlyMap<string, string>
  },
  t?: Translate
): TaskSourceContextSummary {
  const availability = getTaskSourceHostAvailabilityForHost(args.host, args.hostId)
  return getAccountBackedTaskSourceSummary(
    args.providerLabel,
    {
      accountLabel: null,
      accountHostId: args.hostId,
      hostLabelById: args.hostLabelById,
      // Why: boards need no task-source capability, so only host health applies.
      hostAvailability: availability && !availability.reason ? [availability] : []
    },
    t
  )
}
export function getTaskPageRepoCacheInput(repo: Repo): TaskPageRepoCacheRowInput {
  const sourceContext = getTaskPageRepoSourceContext(repo, 'github')
  return {
    ...repo,
    candidateOwner: githubCandidateOwner(repo),
    sourceCacheScope:
      sourceContext?.provider === 'github' ? getTaskSourceCacheScope(sourceContext) : null
  }
}

// Why: opaque sticky headers and a padding-gap cover prevent vertical and horizontal bleed.
export const GITHUB_TASK_STICKY_ID_HEADER_CLASS = cn(
  // Why: full-height flex keeps the sticky fill from shrinking around its label.
  'sticky left-3 z-30 flex items-center before:absolute before:-left-3 before:top-0 before:bottom-0 before:w-3 before:bg-inherit',
  GITHUB_TASK_HEADER_SURFACE_CLASS
)
export const GITHUB_TASK_STICKY_TITLE_HEADER_CLASS = cn(
  'sticky left-[92px] z-30 flex items-center border-r border-border/40 before:absolute before:-left-2 before:top-0 before:bottom-0 before:w-2 before:bg-inherit',
  GITHUB_TASK_HEADER_SURFACE_CLASS
)
export const GITHUB_TASK_STICKY_ID_CELL_CLASS = cn(
  'sticky left-3 z-20 flex items-center before:absolute before:-left-3 before:top-0 before:bottom-0 before:w-3 before:bg-inherit',
  GITHUB_TASK_ROW_SURFACE_CLASS,
  GITHUB_TASK_ROW_HOVER_SURFACE_CLASS
)
export const GITHUB_TASK_STICKY_TITLE_CELL_CLASS = cn(
  'sticky left-[92px] z-20 flex min-w-0 flex-col justify-center border-r border-border/40 pr-2 before:absolute before:-left-2 before:top-0 before:bottom-0 before:w-2 before:bg-inherit',
  GITHUB_TASK_ROW_SURFACE_CLASS,
  GITHUB_TASK_ROW_HOVER_SURFACE_CLASS
)
export function formatRelativeTime(input: string): string {
  return formatUiRelativeTimeFromDate(input)
}
