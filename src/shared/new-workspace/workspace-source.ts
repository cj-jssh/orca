import { branchRefLabel } from '../git/refs/branch-ref-label'
import { getPublicForgeProviderForHost } from '../git/remotes/public-forge-host'
import type { WorkspaceLinkedItem as FolderWorkspaceLinkedTask } from '../worktree/types'
import {
  getLinkedWorkItemSuggestedName,
  getLinkedWorkItemWorkspaceName,
  type WorkspaceIntentWorkItem
} from '../workspace/naming/workspace-name'
import { isWorkItemLookupText } from './work-item-lookup-text'

export type WorkspaceSourceProvider = FolderWorkspaceLinkedTask['provider']

export type WorkspaceSourceLinkedItem = FolderWorkspaceLinkedTask

export type GitHubWorkspaceSource = WorkspaceSourceLinkedItem & {
  provider: 'github'
  type: 'issue' | 'pr'
}

export type GitLabWorkspaceSource = WorkspaceSourceLinkedItem & {
  provider: 'gitlab'
  type: 'issue' | 'mr'
}

export type CnbWorkspaceSource = WorkspaceSourceLinkedItem & {
  provider: 'cnb'
  type: 'issue'
}

export type WorkspaceSourceItemLike = Omit<WorkspaceSourceLinkedItem, 'provider'> & {
  provider?: WorkspaceSourceProvider
}

export type WorkspaceSourceSelectionKind =
  | 'github-pr'
  | 'github-issue'
  | 'gitlab-mr'
  | 'gitlab-issue'
  | 'cnb-issue'
  | 'branch'

export type WorkspaceSourceSelection = {
  kind: WorkspaceSourceSelectionKind
  label: string
  url?: string
}

const GITLAB_ISSUE_PATH_RE = /\/-\/(?:issues|work_items)\//i

/** CNB and Bitbucket serve the same `/-/issues/` path, so the host has to agree as well. */
function isForeignForgeIssueHost(host: string): boolean {
  const owner = getPublicForgeProviderForHost(host)
  return owner !== null && owner !== 'gitlab'
}

export function isGitLabIssueUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return !isForeignForgeIssueHost(parsed.host) && GITLAB_ISSUE_PATH_RE.test(parsed.pathname)
  } catch {
    return GITLAB_ISSUE_PATH_RE.test(url)
  }
}

/**
 * Guess a link's source when the caller did not carry one. The host decides, because CNB and
 * Bitbucket share GitLab's `/-/issues/<n>` path and must not be reported as GitLab.
 */
export function getWorkspaceSourceProvider(item: WorkspaceSourceItemLike): WorkspaceSourceProvider {
  if (item.provider) {
    return item.provider
  }
  if (item.type === 'mr') {
    return 'gitlab'
  }
  try {
    const host = new URL(item.url).host
    if (getPublicForgeProviderForHost(host) === 'cnb') {
      return 'cnb'
    }
  } catch {
    // An unparseable link falls through to the path-based guesses below.
  }
  return isGitLabIssueUrl(item.url) ? 'gitlab' : 'github'
}

export function buildGitHubWorkspaceSource(item: {
  type: 'issue' | 'pr'
  number: number
  title: string
  url: string
  repoId?: string
}): GitHubWorkspaceSource {
  return { provider: 'github', ...item }
}

export function buildGitLabWorkspaceSource(item: {
  type: 'issue' | 'mr'
  number: number
  title: string
  url: string
  repoId?: string
}): GitLabWorkspaceSource {
  return { provider: 'gitlab', ...item }
}

export function buildCnbWorkspaceSource(item: {
  number: number
  title: string
  url: string
  repoId?: string
}): CnbWorkspaceSource {
  return { provider: 'cnb', type: 'issue', ...item }
}

export function shouldApplyWorkspaceSourceAutoName(args: {
  currentName: string
  lastAutoName: string
  lookupTextIsQuery?: boolean
}): boolean {
  return (
    !args.currentName.trim() ||
    args.currentName === args.lastAutoName ||
    // A selected source exposes a name field; its manual edits are no longer lookup queries.
    (args.lookupTextIsQuery !== false && isWorkItemLookupText(args.currentName))
  )
}

function toWorkspaceIntentItem(item: WorkspaceSourceItemLike): WorkspaceIntentWorkItem {
  return { ...item, provider: getWorkspaceSourceProvider(item) }
}

export function getWorkspaceSourceName(item: WorkspaceSourceItemLike): {
  seedName: string
  displayName: string
} {
  const normalized = toWorkspaceIntentItem(item)
  const resolved = getLinkedWorkItemWorkspaceName(normalized)
  return {
    seedName: resolved?.seedName ?? getLinkedWorkItemSuggestedName(normalized),
    displayName: resolved?.displayName ?? item.title.trim()
  }
}

export function buildWorkspaceSourceSelection(args: {
  linkedWorkItem: WorkspaceSourceItemLike | null
  baseBranch?: string
}): WorkspaceSourceSelection | null {
  const { linkedWorkItem, baseBranch } = args
  if (!linkedWorkItem) {
    return baseBranch ? { kind: 'branch', label: branchRefLabel(baseBranch) } : null
  }
  const provider = getWorkspaceSourceProvider(linkedWorkItem)
  const kind: WorkspaceSourceSelectionKind =
    provider === 'gitlab'
      ? linkedWorkItem.type === 'mr'
        ? 'gitlab-mr'
        : 'gitlab-issue'
      : provider === 'cnb'
        ? 'cnb-issue'
        : linkedWorkItem.type === 'pr'
          ? 'github-pr'
          : 'github-issue'
  return {
    kind,
    label:
      linkedWorkItem.number === 0
        ? linkedWorkItem.title
        : `#${linkedWorkItem.number} ${linkedWorkItem.title}`,
    url: linkedWorkItem.url
  }
}

export function shouldPreserveWorkspaceSourceOnRepoChange(
  _item: WorkspaceSourceItemLike | null
): boolean {
  return false
}
