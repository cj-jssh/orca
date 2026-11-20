import { describe, expect, it } from 'vitest'
import { buildTaskSourcePages } from './use-task-source-pages'
import type { Translate } from '@/i18n/use-translate'
import type { GitHubWorkItem } from '../../../../../shared/github/work-items/work-item-types'
import type { GitLabWorkItem } from '../../../../../shared/gitlab/gitlab-types'
import type { CnbIssueSummary } from '../../../../../shared/cnb/cnb-issues'

const t = ((_key: string, fallback: string) => fallback) as unknown as Translate

function issue(id: string): GitHubWorkItem {
  return {
    id,
    type: 'issue',
    number: 1,
    title: id,
    state: 'open',
    url: '',
    labels: [],
    updatedAt: '2026-01-01T00:00:00Z',
    author: null,
    repoId: 'repo'
  } as unknown as GitHubWorkItem
}

function pr(id: string): GitHubWorkItem {
  return { ...issue(id), type: 'pr', number: 2 } as unknown as GitHubWorkItem
}

function baseArgs(overrides: Record<string, unknown> = {}) {
  return {
    taskSource: 'github' as const,
    taskSourceFilter: [],
    visibleTaskProviders: ['github'] as const,
    kind: 'issue' as const,
    allLoadedGitHubItems: [],
    gitlabItems: [] as GitLabWorkItem[],
    cnbItems: [] as CnbIssueSummary[],
    githubLoading: false,
    gitlabLoading: false,
    cnbLoading: false,
    githubHasMore: false,
    gitlabHasMore: false,
    cnbHasMore: false,
    ...overrides
  }
}

describe('task source pages', () => {
  it('keeps only the rows matching the panel kind', () => {
    // Why: GitHub's own list kind follows its search preset, which can differ from the panel's;
    // the merged table renders the panel's kind, so the data has to follow it too.
    const args = baseArgs({
      kind: 'change',
      allLoadedGitHubItems: [issue('i-1'), pr('p-1')]
    })
    const pages = buildTaskSourcePages(args, t)
    expect(pages.github?.rows.map((row) => row.id)).toEqual(['p-1'])
  })

  it('drops the other kind entirely rather than mixing both into one table', () => {
    const args = baseArgs({ kind: 'issue', allLoadedGitHubItems: [issue('i-1'), pr('p-1')] })
    const pages = buildTaskSourcePages(args, t)
    expect(pages.github?.rows.map((row) => row.id)).toEqual(['i-1'])
  })

  it('only offers sources configured under Integrations', () => {
    const args = baseArgs({ visibleTaskProviders: ['github', 'cnb'] as const })
    const pages = buildTaskSourcePages(args, t)
    expect(Object.keys(pages).sort()).toEqual(['cnb', 'github'])
  })

  it('reports hasMore per source so the pager knows when a page can still fill', () => {
    const pages = buildTaskSourcePages(
      baseArgs({ visibleTaskProviders: ['github', 'gitlab'] as const, gitlabHasMore: true }),
      t
    )
    expect(pages.github?.hasMore).toBe(false)
    expect(pages.gitlab?.hasMore).toBe(true)
  })
})
