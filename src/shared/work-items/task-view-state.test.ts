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
  getTaskViewKinds,
  isTaskViewOffered,
  normalizeTaskView,
  TASK_PROVIDER_VIEWS,
  type TaskView
} from './task-view-state'

const ALL_PROVIDERS: readonly TaskProvider[] = ['github', 'gitlab', 'cnb']

describe('task view state', () => {
  it('offers every view the panel can dispatch on', () => {
    expect(TASK_PROVIDER_VIEWS.github.views).toEqual([
      { scope: 'repo', kind: 'issue' },
      { scope: 'repo', kind: 'change' },
      { scope: 'account', kind: null }
    ])
    expect(TASK_PROVIDER_VIEWS.gitlab.views).toEqual([
      { scope: 'repo', kind: 'issue' },
      { scope: 'repo', kind: 'change' },
      { scope: 'account', kind: null }
    ])
    // CNB lists issues only, so it has no change kind.
    expect(TASK_PROVIDER_VIEWS.cnb.views).toEqual([
      { scope: 'repo', kind: 'issue' },
      { scope: 'account', kind: null }
    ])
  })

  it('marks GitHub kind as projected from its query rather than stored', () => {
    // Why: GitHub's list kind follows `is:pr` in the search box, so writing it back would fight the query.
    expect(TASK_PROVIDER_VIEWS.github.kindSource).toBe('projected')
    expect(TASK_PROVIDER_VIEWS.gitlab.kindSource).toBe('state')
    expect(TASK_PROVIDER_VIEWS.cnb.kindSource).toBe('state')
  })

  it('reports the repo-scoped kinds only, never an account kind', () => {
    expect(getTaskViewKinds('github')).toEqual(['issue', 'change'])
    expect(getTaskViewKinds('gitlab')).toEqual(['issue', 'change'])
    expect(getTaskViewKinds('cnb')).toEqual(['issue'])
  })

  it('refuses a view the provider does not offer instead of inventing one', () => {
    // CNB has no change kind: the whole view is refused, not silently downgraded.
    expect(normalizeTaskView('cnb', { scope: 'repo', kind: 'change' })).toEqual({
      scope: 'repo',
      kind: 'issue'
    })
    expect(normalizeTaskView('cnb', { scope: 'nope' as never, kind: null })).toEqual({
      scope: 'repo',
      kind: 'issue'
    })
  })

  it('keeps the account view regardless of a stale kind', () => {
    // An account view has no kind, so a leftover one must not change the result.
    expect(normalizeTaskView('gitlab', { scope: 'account', kind: 'change' })).toEqual({
      scope: 'account',
      kind: null
    })
  })

  it('opens every provider on a view it actually offers', () => {
    for (const provider of ALL_PROVIDERS) {
      const view = getDefaultTaskView(provider)
      expect(isTaskViewOffered(provider, view)).toBe(true)
      expect(TASK_PROVIDER_VIEWS[provider].views.some((v) => areTaskViewsEqual(v, view))).toBe(true)
    }
  })
})

describe('legacy task view mapping', () => {
  it.each<[TaskProvider, LegacyTaskViewState, TaskView]>([
    ['github', { githubMode: 'items' }, { scope: 'repo', kind: 'issue' }],
    ['github', { githubMode: 'project' }, { scope: 'account', kind: null }],
    ['gitlab', { gitlabView: 'issues' }, { scope: 'repo', kind: 'issue' }],
    ['gitlab', { gitlabView: 'mrs' }, { scope: 'repo', kind: 'change' }],
    ['gitlab', { gitlabView: 'todos' }, { scope: 'account', kind: null }],
    ['cnb', { cnbScope: 'repo' }, { scope: 'repo', kind: 'issue' }],
    ['cnb', { cnbScope: 'mine' }, { scope: 'account', kind: null }]
  ])('reads %s %o as %o', (provider, legacy, expected) => {
    expect(taskViewFromLegacyState(provider, legacy)).toEqual(expected)
  })

  it('round-trips every stored view so an older build reopens where this one left off', () => {
    for (const provider of ALL_PROVIDERS) {
      for (const view of TASK_PROVIDER_VIEWS[provider].views) {
        const legacy = legacyStateFromTaskView(provider, view)
        expect(taskViewFromLegacyState(provider, legacy)).toEqual(
          // GitHub's kind is projected from its query, so its stored form cannot carry it.
          provider === 'github' && view.scope === 'repo'
            ? { scope: 'repo', kind: 'issue' }
            : view
        )
      }
    }
  })

  it('repairs a profile whose stored view the provider no longer offers', () => {
    expect(taskViewFromLegacyState('cnb', { cnbScope: 'gone' as never })).toEqual({
      scope: 'repo',
      kind: 'issue'
    })
    expect(taskViewFromLegacyState('gitlab', { gitlabView: 'gone' as never })).toEqual({
      scope: 'repo',
      kind: 'issue'
    })
  })

  it('uses the default when nothing was stored', () => {
    for (const provider of ALL_PROVIDERS) {
      expect(taskViewFromLegacyState(provider, null)).toEqual(getDefaultTaskView(provider))
    }
  })
})
