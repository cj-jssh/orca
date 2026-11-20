import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TASK_PAGE_SIZE,
  normalizeTaskPageSize,
  rowsRequiredPerSourceForPage,
  sliceMergedPage,
  totalPagesForMergedList,
  TASK_PAGE_SIZE_OPTIONS
} from './task-page-pagination'

describe('task page pagination', () => {
  it('offers a coarse set of page sizes and falls back to the default 20', () => {
    expect(TASK_PAGE_SIZE_OPTIONS).toEqual([20, 50, 100])
    expect(DEFAULT_TASK_PAGE_SIZE).toBe(20)
    expect(normalizeTaskPageSize(20)).toBe(20)
    expect(normalizeTaskPageSize(100)).toBe(100)
    // A stale or hand-edited setting must not produce a page of 0 or 7 rows.
    expect(normalizeTaskPageSize(7)).toBe(20)
    expect(normalizeTaskPageSize(undefined)).toBe(20)
    expect(normalizeTaskPageSize('20')).toBe(20)
  })

  it('asks each source for the whole prefix a page needs', () => {
    // Page 0 needs its own page; page 1 needs two pages worth, because the row at
    // position pageSize can come from any source's early rows.
    expect(rowsRequiredPerSourceForPage(0, 50)).toBe(50)
    expect(rowsRequiredPerSourceForPage(1, 50)).toBe(100)
    expect(rowsRequiredPerSourceForPage(2, 25)).toBe(75)
  })

  it('guards against a page or size that would ask for nothing', () => {
    expect(rowsRequiredPerSourceForPage(-3, 50)).toBe(50)
    expect(rowsRequiredPerSourceForPage(0, 0)).toBe(1)
    expect(rowsRequiredPerSourceForPage(Number.NaN, 50)).toBe(50)
  })

  it('slices the window a page shows', () => {
    expect(sliceMergedPage({ rows: [], page: 0, pageSize: 25, anySourceHasMore: false })).toEqual({
      start: 0,
      end: 25,
      hasNextPage: false
    })
    expect(sliceMergedPage({ rows: [], page: 2, pageSize: 25, anySourceHasMore: false })).toEqual({
      start: 50,
      end: 75,
      hasNextPage: false
    })
  })

  it('reports a next page when a source still holds rows past this prefix', () => {
    expect(
      sliceMergedPage({ rows: new Array(25), page: 0, pageSize: 25, anySourceHasMore: true })
        .hasNextPage
    ).toBe(true)
    // Even without that signal, more rows than this page ends at means another page.
    expect(
      sliceMergedPage({ rows: new Array(60), page: 0, pageSize: 25, anySourceHasMore: false })
        .hasNextPage
    ).toBe(true)
  })

  it('counts pages from what is loaded plus what sources still owe', () => {
    expect(totalPagesForMergedList({ rows: 0, pageSize: 50, anySourceHasMore: false })).toBe(1)
    expect(totalPagesForMergedList({ rows: 50, pageSize: 50, anySourceHasMore: false })).toBe(1)
    expect(totalPagesForMergedList({ rows: 51, pageSize: 50, anySourceHasMore: false })).toBe(2)
    // A source that has more than it returned implies at least one further page.
    expect(totalPagesForMergedList({ rows: 50, pageSize: 50, anySourceHasMore: true })).toBe(2)
  })
})
