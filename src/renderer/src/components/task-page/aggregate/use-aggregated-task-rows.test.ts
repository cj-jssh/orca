import { describe, expect, it } from 'vitest'
import { aggregateTaskRows, type TaskSourcePage } from './use-aggregated-task-rows'
import type { TaskRow } from '../../../../../shared/work-items/task-row'

function row(
  id: string,
  updatedAt: string,
  provider: string,
  overrides: Partial<TaskRow> = {}
): TaskRow {
  return {
    id,
    provider,
    kind: 'issue',
    number: 1,
    title: id,
    state: 'open',
    assignee: null,
    updatedAt,
    url: '',
    repoId: null,
    badges: [],
    change: null,
    ...overrides
  }
}

function page(
  provider: TaskSourcePage['provider'],
  rows: TaskRow[],
  extra: Partial<TaskSourcePage> = {}
): TaskSourcePage {
  return { provider, rows, nextCursor: null, loading: false, ...extra }
}

const view = { state: 'open' as const, kind: 'issue' as const, involvement: 'all' as const }

/** Newest-first rows for one provider, so a page of each is realistic. */
function rowsFor(provider: string, count: number, baseIso: string): TaskRow[] {
  const base = Date.parse(baseIso)
  return Array.from({ length: count }, (_, index) =>
    row(`${provider}-${index}`, new Date(base - index * 60_000).toISOString(), provider)
  )
}

describe('aggregated task rows', () => {
  it('merges every linked source newest first', () => {
    const result = aggregateTaskRows({
      pages: {
        github: page('github', [row('gh-2', '2026-03-02T00:00:00Z', 'github')]),
        gitlab: page('gitlab', [row('gl-3', '2026-03-03T00:00:00Z', 'gitlab')]),
        cnb: page('cnb', [row('cnb-1', '2026-03-01T00:00:00Z', 'cnb')])
      },
      selectedProviders: [],
      view,
      page: 0,
      pageSize: 10
    })
    expect(result.rows.map((entry) => entry.id)).toEqual(['gl-3', 'gh-2', 'cnb-1'])
  })

  it('shows only the selected sources when the person filtered', () => {
    const result = aggregateTaskRows({
      pages: {
        github: page('github', [row('gh-2', '2026-03-02T00:00:00Z', 'github')]),
        gitlab: page('gitlab', [row('gl-3', '2026-03-03T00:00:00Z', 'gitlab')])
      },
      selectedProviders: ['gitlab'],
      view,
      page: 0,
      pageSize: 10
    })
    expect(result.rows.map((entry) => entry.id)).toEqual(['gl-3'])
  })

  it('shows only the requested page window', () => {
    const result = aggregateTaskRows({
      pages: { github: page('github', rowsFor('github', 10, '2026-03-10T00:00:00Z')) },
      selectedProviders: [],
      view,
      page: 1,
      pageSize: 4
    })
    // Page 1 of 4 shows positions 4..7 of the merged list.
    expect(result.rows.map((entry) => entry.id)).toEqual([
      'github-4',
      'github-5',
      'github-6',
      'github-7'
    ])
  })

  it('sorts a page correctly across sources, not per source', () => {
    // Why: the row at a page boundary can come from any source, so each must supply the
    // whole prefix rather than its own page N.
    const result = aggregateTaskRows({
      pages: {
        github: page('github', rowsFor('github', 6, '2026-03-10T00:00:00Z')),
        gitlab: page('gitlab', rowsFor('gitlab', 6, '2026-03-10T00:00:30Z'))
      },
      selectedProviders: [],
      view,
      page: 0,
      pageSize: 4
    })
    // gitlab-0 is newest (00:00:30), then github-0 (00:00:00), then gitlab-1 (23:59:30).
    expect(result.rows.map((entry) => entry.id)).toEqual([
      'gitlab-0',
      'github-0',
      'gitlab-1',
      'github-1'
    ])
  })

  it('reports a next page when a source holds rows past the prefix', () => {
    const result = aggregateTaskRows({
      pages: {
        github: page('github', rowsFor('github', 4, '2026-03-10T00:00:00Z'), { hasMore: true })
      },
      selectedProviders: [],
      view,
      page: 0,
      pageSize: 4
    })
    expect(result.hasNextPage).toBe(true)
    expect(result.totalPages).toBeGreaterThan(1)
  })

  it('reports no next page when the sources are exhausted', () => {
    const result = aggregateTaskRows({
      pages: { github: page('github', rowsFor('github', 3, '2026-03-10T00:00:00Z')) },
      selectedProviders: [],
      view,
      page: 0,
      pageSize: 4
    })
    expect(result.hasNextPage).toBe(false)
    expect(result.totalPages).toBe(1)
  })

  it('reports only the providers that actually owe more rows', () => {
    const result = aggregateTaskRows({
      pages: {
        github: page('github', [], { nextCursor: 'g2' }),
        gitlab: page('gitlab', [row('gl-1', '2026-03-01T00:00:00Z', 'gitlab')])
      },
      selectedProviders: [],
      view,
      page: 0,
      pageSize: 10
    })
    expect(result.providersWithMore).toEqual(['github'])
  })

  it('skeletons only when a provider has produced nothing yet', () => {
    // Why: a refresh over existing rows must not blank the table.
    const refreshing = aggregateTaskRows({
      pages: {
        github: page('github', [row('gh-1', '2026-03-01T00:00:00Z', 'github')], { loading: true })
      },
      selectedProviders: [],
      view,
      page: 0,
      pageSize: 10
    })
    expect(refreshing.loading).toBe(false)

    const firstLoad = aggregateTaskRows({
      pages: { github: page('github', [], { loading: true }) },
      selectedProviders: [],
      view,
      page: 0,
      pageSize: 10
    })
    expect(firstLoad.loading).toBe(true)
  })

  it('does not skeleton for a provider the person filtered out', () => {
    const result = aggregateTaskRows({
      pages: {
        github: page('github', [], { loading: true }),
        gitlab: page('gitlab', [row('gl-1', '2026-03-01T00:00:00Z', 'gitlab')])
      },
      selectedProviders: ['gitlab'],
      view,
      page: 0,
      pageSize: 10
    })
    expect(result.loading).toBe(false)
  })

  it('returns an empty page past the end rather than repeating rows', () => {
    const result = aggregateTaskRows({
      pages: { github: page('github', rowsFor('github', 3, '2026-03-10T00:00:00Z')) },
      selectedProviders: [],
      view,
      page: 5,
      pageSize: 4
    })
    expect(result.rows).toEqual([])
  })
})
