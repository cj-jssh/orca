import { describe, expect, it } from 'vitest'
import {
  createTaskRowCursor,
  filterTaskRowCursors,
  getProvidersNeedingMoreRows,
  mergeTaskRowCursors,
  type TaskRowCursor
} from './task-row-merge'
import type { TaskRow } from './task-row'

function row(id: string, updatedAt: string, provider = 'github'): TaskRow {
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
    change: null
  }
}

function cursor(provider: string, rows: TaskRow[], nextCursor: string | null): TaskRowCursor {
  return createTaskRowCursor({ provider, rows, nextCursor })
}

describe('task row merge', () => {
  it('merges sorted sources into one newest-first list', () => {
    const merged = mergeTaskRowCursors(
      [
        cursor('github', [row('gh-3', '2026-03-03T00:00:00Z'), row('gh-1', '2026-03-01T00:00:00Z')], 'g2'),
        cursor('gitlab', [row('gl-4', '2026-03-04T00:00:00Z'), row('gl-2', '2026-03-02T00:00:00Z')], 'l2'),
        cursor('cnb', [row('cnb-5', '2026-03-05T00:00:00Z')], null)
      ],
      10
    )
    expect(merged.rows.map((entry) => entry.id)).toEqual(['cnb-5', 'gl-4', 'gh-3', 'gl-2', 'gh-1'])
  })

  it('stops at the take limit and keeps the rest buffered', () => {
    const merged = mergeTaskRowCursors(
      [
        cursor('github', [row('gh-3', '2026-03-03T00:00:00Z'), row('gh-1', '2026-03-01T00:00:00Z')], 'g2'),
        cursor('gitlab', [row('gl-4', '2026-03-04T00:00:00Z'), row('gl-2', '2026-03-02T00:00:00Z')], 'l2')
      ],
      2
    )
    expect(merged.rows.map((entry) => entry.id)).toEqual(['gl-4', 'gh-3'])
    // The untouched rows stay on their cursors, so the next call continues rather than refetching.
    expect(merged.cursors.find((c) => c.provider === 'github')?.buffered.map((r) => r.id)).toEqual([
      'gh-1'
    ])
    expect(merged.cursors.find((c) => c.provider === 'gitlab')?.buffered.map((r) => r.id)).toEqual([
      'gl-2'
    ])
  })

  it('resumes where the previous merge stopped', () => {
    const first = mergeTaskRowCursors(
      [
        cursor('github', [row('gh-3', '2026-03-03T00:00:00Z'), row('gh-1', '2026-03-01T00:00:00Z')], null),
        cursor('gitlab', [row('gl-4', '2026-03-04T00:00:00Z'), row('gl-2', '2026-03-02T00:00:00Z')], null)
      ],
      2
    )
    const second = mergeTaskRowCursors(first.cursors, 10)
    expect(second.rows.map((entry) => entry.id)).toEqual(['gl-2', 'gh-1'])
  })

  it('drops a duplicate the two sources both report', () => {
    // Why: the same work can arrive from a repo path and an account view; it must appear once.
    const merged = mergeTaskRowCursors(
      [
        cursor('github', [row('shared-1', '2026-03-02T00:00:00Z')], null),
        cursor('gitlab', [row('shared-1', '2026-03-01T00:00:00Z')], null)
      ],
      10
    )
    expect(merged.rows.map((entry) => entry.id)).toEqual(['shared-1'])
  })

  it('names the providers that still owe rows, and the exhausted ones', () => {
    const merged = mergeTaskRowCursors(
      [
        cursor('github', [], 'g2'),
        cursor('gitlab', [row('gl-1', '2026-03-01T00:00:00Z')], null),
        cursor('cnb', [], null)
      ],
      10
    )
    expect(getProvidersNeedingMoreRows(merged.cursors)).toEqual(['github'])
    expect(merged.exhaustedProviders.sort()).toEqual(['cnb', 'gitlab'])
  })

  it('treats an unparseable timestamp as oldest instead of poisoning the sort', () => {
    const merged = mergeTaskRowCursors(
      [
        cursor('github', [row('bad', 'not-a-date'), row('good', '2026-03-01T00:00:00Z')], null)
      ],
      10
    )
    expect(merged.rows.map((entry) => entry.id)).toEqual(['good', 'bad'])
  })

  it('filters to the selected sources, and treats an empty selection as all', () => {
    const cursors = [cursor('github', [], null), cursor('gitlab', [], null), cursor('cnb', [], null)]
    expect(filterTaskRowCursors(cursors, []).map((c) => c.provider)).toEqual([
      'github',
      'gitlab',
      'cnb'
    ])
    expect(filterTaskRowCursors(cursors, ['gitlab', 'cnb']).map((c) => c.provider)).toEqual([
      'gitlab',
      'cnb'
    ])
  })

  it('returns nothing when every source is empty', () => {
    expect(mergeTaskRowCursors([], 10)).toEqual({
      rows: [],
      cursors: [],
      exhaustedProviders: []
    })
  })
})
