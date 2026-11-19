import type { TaskProvider } from './task-providers'
import type { TaskViewKind } from './task-view-state'
import { TASK_PROVIDER_VIEWS } from './task-view-state'

/**
 * One row per provider. This table describes what a provider can supply — labels,
 * which kinds it answers, how it decides a repository can serve it, and how it
 * translates the shared "involves me" clauses into its own query syntax.
 *
 * The panel, the chrome, the composer and Settings read this instead of branching on
 * the provider name. Adding a provider is one row here plus its fetch entry point.
 */

/** How a provider names its own change kind, e.g. "PR" for GitHub, "MR" for GitLab. */
export type TaskChangeNoun = 'PR' | 'MR'

/**
 * How one provider spells each shared "involves me" clause. A provider omits a clause
 * it cannot express, and the panel then knows that clause is unavailable there rather
 * than silently returning everything.
 */
export type TaskProviderInvolvement = {
  author?: string
  assignee?: string
  closer?: string
}

export type TaskProviderDescriptor = {
  /** Chrome label, already localized by the caller's catalog. */
  labelKey: string
  labelFallback: string
  /** The kinds this provider answers. Read from the shared view table so there is one source. */
  kinds: readonly TaskViewKind[]
  /** What this provider calls a change, for column headers and row copy. */
  changeNoun: TaskChangeNoun
  /**
   * Whether a repository can answer this provider. Providers that serve every git
   * repository omit it; CNB requires a cnb.cool remote.
   */
  repoEligible?: (repo: { gitPath: string; remoteUrl: string | null }) => boolean
  /** The provider's spelling of each involvement clause. */
  involvement: TaskProviderInvolvement
  /** Whether the composer may search this provider by name. */
  searchable: boolean
}

/**
 * CNB serves one public host, so its eligibility is "the remote parses as cnb.cool".
 * Kept as a predicate over the remote rather than the Repo type so shared code and the
 * renderer can both call it.
 */
function isCnbRemote(remoteUrl: string | null): boolean {
  if (!remoteUrl) {
    return false
  }
  // The parser lives in shared; this predicate only answers "would it parse".
  return /(^|@|\/\/)cnb\.cool[/:]/i.test(remoteUrl)
}

export const TASK_PROVIDER_DESCRIPTORS: Record<TaskProvider, TaskProviderDescriptor> = {
  github: {
    labelKey: 'auto.components.TaskPage.acef77f7ca',
    labelFallback: 'GitHub',
    kinds: TASK_PROVIDER_VIEWS.github.kinds,
    changeNoun: 'PR',
    involvement: {
      // GitHub spells all three as query qualifiers.
      author: 'author:@me',
      assignee: 'assignee:@me',
      closer: 'closed-by:@me'
    },
    searchable: true
  },
  gitlab: {
    labelKey: 'auto.components.TaskPage.11a828abf8',
    labelFallback: 'GitLab',
    kinds: TASK_PROVIDER_VIEWS.gitlab.kinds,
    changeNoun: 'MR',
    involvement: {
      // GitLab filters issues by scope/username parameters, not query text.
      author: 'author_username',
      assignee: 'assigned_to_me',
      closer: 'closed_by_username'
    },
    searchable: true
  },
  cnb: {
    labelKey: 'auto.components.TaskPage.cnbSource',
    labelFallback: 'CNB',
    kinds: TASK_PROVIDER_VIEWS.cnb.kinds,
    changeNoun: 'MR',
    repoEligible: (repo) => isCnbRemote(repo.remoteUrl),
    involvement: {
      // CNB takes one query parameter per clause.
      author: 'authors',
      assignee: 'assignees',
      closer: 'closers'
    },
    searchable: true
  }
}

export function getTaskProviderDescriptor(provider: TaskProvider): TaskProviderDescriptor {
  return TASK_PROVIDER_DESCRIPTORS[provider]
}

/** Providers whose repository can answer this provider; used to filter the task picker. */
export function isRepoEligibleForTaskProvider(
  provider: TaskProvider,
  repo: { gitPath: string; remoteUrl: string | null }
): boolean {
  const eligible = TASK_PROVIDER_DESCRIPTORS[provider].repoEligible
  return eligible ? eligible(repo) : true
}

/** Providers the composer may search, in table order. */
export function getSearchableTaskProviders(): readonly TaskProvider[] {
  return (Object.keys(TASK_PROVIDER_DESCRIPTORS) as TaskProvider[]).filter(
    (provider) => TASK_PROVIDER_DESCRIPTORS[provider].searchable
  )
}

/**
 * Translate the shared involvement into this provider's own spelling. Returns the
 * clauses the provider can express, so a caller never sends a filter the host would
 * silently ignore and return everything for.
 */
export function getTaskProviderInvolvementClauses(
  provider: TaskProvider,
  clauses: readonly ('author' | 'assignee' | 'closer')[]
): string[] {
  const spelling = TASK_PROVIDER_DESCRIPTORS[provider].involvement
  return clauses.flatMap((clause) => {
    const value = spelling[clause]
    return value ? [value] : []
  })
}
