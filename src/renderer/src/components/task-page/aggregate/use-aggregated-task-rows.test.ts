import { describe, expect, it } from 'vitest'
import { aggregateTaskRows, isPageForView, type TaskSourcePage } from './use-aggregated-task-rows'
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
      take: 10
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
      take: 10
    })
    expect(result.rows.map((entry) => entry.id)).toEqual(['gl-3'])
  })

  it('reports only the providers that actually owe more rows', () => {
    const result = aggregateTaskRows({
      pages: {
        github: page('github', [], { nextCursor: 'g2' }),
        gitlab: page('gitlab', [row('gl-1', '2026-03-01T00:00:00Z', 'gitlab')])
      },
      selectedProviders: [],
      view,
      take: 10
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
      take: 10
    })
    expect(refreshing.loading).toBe(false)

    const firstLoad = aggregateTaskRows({
      pages: { github: page('github', [], { loading: true }) },
      selectedProviders: [],
      view,
      take: 10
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
      take: 10
    })
    expect(result.loading).toBe(false)
  })

  it('bounds the visible list while keeping the rest buffered', () => {
    const result = aggregateTaskRows({
      pages: {
        github: page('github', [
          row('gh-3', '2026-03-03T00:00:00Z', 'github'),
          row('gh-2', '2026-03-02T00:00:00Z', 'github')
        ])
      },
      selectedProviders: [],
      view,
      take: 1
    })
    expect(result.rows.map((entry) => entry.id)).toEqual(['gh-3'])
  })
})

describe('page belongs to view', () => {
  it('accepts a page whose rows match the view', () => {
    expect(isPageForView(page('github', [row('a', '2026-01-01T00:00:00Z', 'github')]), view)).toBe(
      true
    )
  })

  it('rejects a page fetched for a different state or kind', () => {
    const closedRow = row('a', '2026-01-01T00:00:00Z', 'github', { state: 'closed' })
    expect(isPageForView(page('github', [closedRow]), view)).toBe(false)
    const changeRow = row('b', '2026-01-01T00:00:00Z', 'github', { kind: 'change' })
    expect(isPageForView(page('github', [changeRow]), view)).toBe(false)
  })

  it('accepts an empty page, which claims nothing about the view', () => {
    expect(isPageForView(page('github', []), view)).toBe(true)
  })
})
