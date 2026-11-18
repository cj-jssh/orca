import type { WorkspaceAttachment } from '../../../../../../shared/worktree/types'
import { parseGitHubIssueOrPRLink } from '../../../../../../shared/github/repositories/links'
import { parseGitLabIssueOrMRLink } from '../../../../../../shared/new-workspace/gitlab-links'
import { getWorkspaceAttachmentUrlScope } from '../../../../../../shared/workspace-attachments/workspace-attachment-normalization'

function urlLabel(value: string | null | undefined): string | null {
  if (!value) {
    return null
  }
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
      return null
    }
    return `${url.host}${url.pathname.replace(/\/+$/, '')}`
  } catch {
    return null
  }
}

export function getWorkspaceAttachmentSourceLabel(item: WorkspaceAttachment): string | null {
  const source = item.taskSourceContext?.provider === item.provider ? item.taskSourceContext : null
  const identity = source?.providerIdentity
  if (item.provider === 'github') {
    const repo =
      (item.url ? parseGitHubIssueOrPRLink(item.url)?.slug : null) ??
      (identity?.provider === 'github' ? identity : null)
    if (repo) {
      const host = repo.host && repo.host.toLowerCase() !== 'github.com' ? `${repo.host}/` : ''
      return `${host}${repo.owner}/${repo.repo}`
    }
  }
  if (item.provider === 'gitlab') {
    const parsed = item.url ? parseGitLabIssueOrMRLink(item.url) : null
    if (parsed) {
      return `${parsed.slug.host}/${parsed.slug.path}`
    }
    if (identity?.provider === 'gitlab') {
      return (
        urlLabel(identity.webUrl) ??
        (identity.namespace && identity.project
          ? `${identity.namespace}/${identity.project}`
          : null)
      )
    }
  }
  return urlLabel(getWorkspaceAttachmentUrlScope(item))
}
