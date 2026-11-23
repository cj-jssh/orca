import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runProcess } from '@orca/process-host'
import { afterEach, expect, it } from 'vitest'
import { getCnbRepoRef } from './repository-ref'

let directory: string | null = null

afterEach(async () => {
  if (directory) {
    await rm(directory, { recursive: true, force: true })
    directory = null
  }
})

async function createRepoWithRemotes(remotes: Record<string, string>): Promise<string> {
  const repo = await mkdtemp(join(tmpdir(), 'orca-cnb-repo-ref-'))
  directory = repo
  const git = async (args: string[]): Promise<void> => {
    const result = await runProcess({ program: 'git', args, cwd: repo })
    if (result.code !== 0) {
      throw new Error(result.stderr)
    }
  }
  await git(['init', '-q'])
  for (const [name, url] of Object.entries(remotes)) {
    await git(['remote', 'add', name, url])
  }
  return repo
}

// A CNB clone commonly names its remote `cnb`, not `origin`; reading only `origin` reported every
// issue and pull-request call as "CNB rejected the request".
it('resolves a CNB repository whose remote is named cnb', async () => {
  const repo = await createRepoWithRemotes({
    cnb: 'https://cnb.cool/GeeShin/Alkaid/etainov-v1'
  })

  expect(await getCnbRepoRef(repo)).toEqual({
    host: 'cnb.cool',
    slug: 'GeeShin/Alkaid/etainov-v1',
    webBaseUrl: 'https://cnb.cool'
  })
})

it('prefers origin when it is the CNB remote', async () => {
  const repo = await createRepoWithRemotes({
    origin: 'https://cnb.cool/group/repo.git',
    cnb: 'https://cnb.cool/group/other.git'
  })

  expect((await getCnbRepoRef(repo))?.slug).toBe('group/repo')
})
