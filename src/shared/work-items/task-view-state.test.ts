import { describe, expect, it } from 'vitest'
import type { TaskProvider } from './task-providers'
import {
  areTaskViewsEqual,
  getDefaultTaskView,
  getTaskMineClauses,
  isTaskViewKindOffered,
  normalizeTaskView,
  TASK_PROVIDER_VIEWS,
  type TaskView
} from './task-view-state'

const ALL_PROVIDERS: readonly TaskProvider[] = ['github', 'gitlab', 'cnb']

describe('task view state', () => {
  it('offers the kinds each provider can answer', () => {
    expect(TASK_PROVIDER_VIEWS.github.kinds).toEqual(['issue', 'change'])
    expect(TASK_PROVIDER_VIEWS.gitlab.kinds).toEqual(['issue', 'change'])
    // CNB lists issues only, so it has no change kind.
    expect(TASK_PROVIDER_VIEWS.cnb.kinds).toEqual(['issue'])
  })

  it('marks GitHub kind as projected from its query rather than stored', () => {
    // Why: GitHub's list kind follows `is:pr` in the search box, so writing it back would fight the query.
    expect(TASK_PROVIDER_VIEWS.github.kindSource).toBe('projected')
    expect(TASK_PROVIDER_VIEWS.gitlab.kindSource).toBe('state')
    expect(TASK_PROVIDER_VIEWS.cnb.kindSource).toBe('state')
  })

  it('has no all-states tab: the panel opens on open', () => {
    expect(getDefaultTaskView()).toEqual({ state: 'open', kind: 'issue', involvement: 'all' })
  })

  it('counts a person’s own work as authored, assigned, and closed', () => {
    // Open rows have no closer yet, so the third clause only appears for closed.
    expect(getTaskMineClauses('open')).toEqual(['author', 'assignee'])
    expect(getTaskMineClauses('closed')).toEqual(['author', 'assignee', 'closer'])
  })

  it('drops a change kind for a provider that cannot answer it', () => {
    expect(normalizeTaskView('cnb', { state: 'open', kind: 'change', involvement: 'all' })).toEqual(
      {
        state: 'open',
        kind: 'issue',
        involvement: 'all'
      }
    )
    // The other axes survive the repair instead of being reset with it.
    expect(
      normalizeTaskView('cnb', { state: 'closed', kind: 'change', involvement: 'mine' })
    ).toEqual({ state: 'closed', kind: 'issue', involvement: 'mine' })
  })

  it('rejects unknown axis values instead of trusting them', () => {
    expect(
      normalizeTaskView('github', {
        state: 'nope' as never,
        kind: 'nope' as never,
        involvement: 'nope' as never
      })
    ).toEqual(getDefaultTaskView())
  })

  it('treats every provider as offering both involvement axes', () => {
    // Why: "mine" is a filter over the selected repositories, so it is never provider-specific.
    for (const provider of ALL_PROVIDERS) {
      expect(isTaskViewKindOffered(provider, 'issue')).toBe(true)
      expect(
        normalizeTaskView(provider, { state: 'open', kind: 'issue', involvement: 'mine' })
      ).toEqual({ state: 'open', kind: 'issue', involvement: 'mine' })
    }
  })

  it('compares views by all three axes', () => {
    const base: TaskView = { state: 'open', kind: 'issue', involvement: 'all' }
    expect(areTaskViewsEqual(base, { ...base })).toBe(true)
    expect(areTaskViewsEqual(base, { ...base, state: 'closed' })).toBe(false)
    expect(areTaskViewsEqual(base, { ...base, kind: 'change' })).toBe(false)
    expect(areTaskViewsEqual(base, { ...base, involvement: 'mine' })).toBe(false)
  })
})
