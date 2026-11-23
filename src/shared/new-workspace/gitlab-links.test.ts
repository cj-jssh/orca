import { describe, expect, it } from 'vitest'
import { parseGitLabIssueOrMRLink } from './gitlab-links'
import { getWorkspaceSourceProvider, isGitLabIssueUrl } from './workspace-source'

// CNB and Bitbucket serve GitLab's `/-/issues/<n>` path, so the path alone cannot identify a source.
function itemOf(type: 'issue' | 'pr', url: string) {
  return { type, url, number: 1, title: 'title' }
}
describe('GitLab link recognition', () => {
  it('does not read a cnb.cool issue as GitLab', () => {
    const url = 'https://cnb.cool/GeeShin/Alkaid/etainov-v1/-/issues/3'

    expect(parseGitLabIssueOrMRLink(url)).toBeNull()
    expect(isGitLabIssueUrl(url)).toBe(false)
    expect(getWorkspaceSourceProvider(itemOf('issue', url))).toBe('cnb')
  })

  it('does not read a bitbucket.org issue as GitLab', () => {
    const url = 'https://bitbucket.org/team/repo/issues/3'

    expect(parseGitLabIssueOrMRLink(url)).toBeNull()
    expect(isGitLabIssueUrl(url)).toBe(false)
  })

  it('still reads gitlab.com and a self-hosted GitLab', () => {
    for (const url of [
      'https://gitlab.com/group/proj/-/issues/3',
      'https://gitlab.example.internal/group/proj/-/issues/3'
    ]) {
      expect(parseGitLabIssueOrMRLink(url)).toEqual({
        slug: { host: new URL(url).host, path: 'group/proj' },
        type: 'issue',
        number: 3
      })
      expect(getWorkspaceSourceProvider(itemOf('issue', url))).toBe('gitlab')
    }
  })

  it('reads a cnb.cool pull request as CNB', () => {
    const url = 'https://cnb.cool/group/repo/-/pulls/5'

    expect(getWorkspaceSourceProvider(itemOf('pr', url))).toBe('cnb')
  })
})
