import { describe, expect, it } from 'vitest'
import type { TaskProvider } from './task-providers'
import {
  legacyStateFromTaskView,
  taskViewFromLegacyState,
  type LegacyTaskViewState
} from './task-view-legacy-state'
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
    expect(normalizeTaskView('cnb', { state: 'open', kind: 'change', involvement: 'all' })).toEqual({
      state: 'open',
      kind: 'issue',
      involvement: 'all'
    })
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

describe('legacy task view mapping', () => {
  it.each<[TaskProvider, LegacyTaskViewState, TaskView]>([
    ['github', { githubMode: 'items' }, { state: 'open', kind: 'issue', involvement: 'all' }],
    ['github', { githubMode: 'project' }, { state: 'open', kind: 'issue', involvement: 'all' }],
    ['gitlab', { gitlabView: 'issues' }, { state: 'open', kind: 'issue', involvement: 'all' }],
    ['gitlab', { gitlabView: 'mrs' }, { state: 'open', kind: 'change', involvement: 'all' }],
    ['gitlab', { gitlabView: 'todos' }, { state: 'open', kind: 'issue', involvement: 'mine' }],
    ['cnb', { cnbScope: 'repo' }, { state: 'open', kind: 'issue', involvement: 'all' }],
    ['cnb', { cnbScope: 'mine' }, { state: 'open', kind: 'issue', involvement: 'mine' }]
  ])('reads %s %o as %o', (provider, legacy, expected) => {
    expect(taskViewFromLegacyState(provider, legacy)).toEqual(expected)
  })

  it('round-trips only what the legacy variables could carry', () => {
    // Why lossy: `gitlabView: 'issues'` cannot say "issues, mine" — the old vocabulary squeezed
    // kind and involvement into one variable, which is exactly why the panel needed two axes.
    for (const provider of ALL_PROVIDERS) {
      const view: TaskView = { state: 'open', kind: 'issue', involvement: 'mine' }
      const restored = taskViewFromLegacyState(provider, legacyStateFromTaskView(provider, view))
      expect(restored).toEqual(
        // GitHub stored neither involvement nor kind; GitLab stored kind but not involvement.
        provider === 'cnb'
          ? { state: 'open', kind: 'issue', involvement: 'mine' }
          : { state: 'open', kind: 'issue', involvement: 'all' }
      )
    }
  })

  it('keeps the kind GitLab could encode, and only that kind', () => {
    expect(
      taskViewFromLegacyState(
        'gitlab',
        legacyStateFromTaskView('gitlab', { state: 'open', kind: 'change', involvement: 'all' })
      )
    ).toEqual({ state: 'open', kind: 'change', involvement: 'all' })
  })

  it('repairs a profile whose stored view the provider no longer offers', () => {
    expect(taskViewFromLegacyState('cnb', { cnbScope: 'gone' as never })).toEqual(
      getDefaultTaskView()
    )
    expect(taskViewFromLegacyState('gitlab', { gitlabView: 'gone' as never })).toEqual(
      getDefaultTaskView()
    )
  })

  it('uses the default when nothing was stored', () => {
    for (const provider of ALL_PROVIDERS) {
      expect(taskViewFromLegacyState(provider, null)).toEqual(getDefaultTaskView())
    }
  })
})
