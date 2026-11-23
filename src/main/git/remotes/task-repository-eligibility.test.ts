import { beforeEach, describe, expect, it, vi } from 'vitest'

const { gitExecFileAsyncMock } = vi.hoisted(() => ({
  gitExecFileAsyncMock: vi.fn()
}))

vi.mock('../command-runner/git-exec-file', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  gitExecFileAsync: gitExecFileAsyncMock
}))
vi.mock('../../github/repositories/github-enterprise-repository', () => ({
  isGitHubHostAuthenticated: async () => false
}))
vi.mock('../../gitlab/projects/gitlab-known-host-probe', () => ({
  getGlabKnownHosts: async () => ['gitlab.com'],
  getGlabPartialHosts: () => []
}))

import { isTaskRepositoryIneligible } from './task-repository-eligibility'

function remotes(...urls: string[]): void {
  gitExecFileAsyncMock.mockResolvedValue({
    stdout: urls.map((url) => `origin\t${url} (fetch)\norigin\t${url} (push)`).join('\n'),
    stderr: ''
  })
}

describe('isTaskRepositoryIneligible', () => {
  beforeEach(() => {
    gitExecFileAsyncMock.mockReset()
  })

  // A cnb.cool project is not a GitHub project, so the Tasks panel must not ask GitHub about it.
  it('treats a CNB-only repository as ineligible for GitHub', async () => {
    remotes('https://cnb.cool/hncart/yifen/medqc.git')
    await expect(isTaskRepositoryIneligible('/repo', 'github')).resolves.toBe(true)
  })

  it('treats a Bitbucket-only repository as ineligible for GitHub', async () => {
    remotes('git@bitbucket.org:team/repo.git')
    await expect(isTaskRepositoryIneligible('/repo', 'github')).resolves.toBe(true)
  })

  it('keeps a GitHub repository eligible', async () => {
    remotes('git@github.com:owner/repo.git')
    await expect(isTaskRepositoryIneligible('/repo', 'github')).resolves.toBe(false)
  })

  // An unrecognized host may still be GitHub Enterprise, so it is never exclusion evidence.
  it('keeps an unknown host eligible for GitHub', async () => {
    remotes('https://git.internal.example.com/owner/repo.git')
    await expect(isTaskRepositoryIneligible('/repo', 'github')).resolves.toBe(false)
  })

  it('keeps a mixed GitHub and CNB remote set eligible', async () => {
    remotes('https://cnb.cool/group/repo.git', 'git@github.com:owner/repo.git')
    await expect(isTaskRepositoryIneligible('/repo', 'github')).resolves.toBe(false)
  })
})
