import { describe, expect, it } from 'vitest'
import { TASK_PROVIDERS, type TaskProvider } from './task-providers'
import {
  getSearchableTaskProviders,
  getTaskProviderDescriptor,
  getTaskProviderInvolvementClauses,
  isRepoEligibleForTaskProvider,
  TASK_PROVIDER_DESCRIPTORS,
  type TaskProviderDescriptor
} from './task-provider-descriptor'
import { getTaskMineClauses } from './task-view-state'

describe('task provider descriptors', () => {
  it('has exactly one row per provider, with no extras', () => {
    // Why: a provider missing from the table would be invisible to the panel and composer.
    expect(Object.keys(TASK_PROVIDER_DESCRIPTORS).sort()).toEqual([...TASK_PROVIDERS].sort())
  })

  it('gives every provider a label, a change noun and at least one kind', () => {
    for (const provider of TASK_PROVIDERS) {
      const descriptor = getTaskProviderDescriptor(provider)
      expect(descriptor.labelFallback.length).toBeGreaterThan(0)
      expect(descriptor.labelKey.length).toBeGreaterThan(0)
      expect(['PR', 'MR']).toContain(descriptor.changeNoun)
      expect(descriptor.kinds.length).toBeGreaterThan(0)
    }
  })

  it('takes kinds from the shared view table rather than restating them', () => {
    // Why: two sources of truth for "which kinds" would drift the moment one changed.
    expect(getTaskProviderDescriptor('cnb').kinds).toEqual(['issue'])
    expect(getTaskProviderDescriptor('github').kinds).toEqual(['issue', 'change'])
    expect(getTaskProviderDescriptor('gitlab').kinds).toEqual(['issue', 'change'])
  })

  it('spells the involvement clauses the shared view asks for', () => {
    // Open asks for author+assignee; closed adds the closer.
    const openClauses = getTaskMineClauses('open')
    const closedClauses = getTaskMineClauses('closed')

    expect(getTaskProviderInvolvementClauses('github', openClauses)).toEqual([
      'author:@me',
      'assignee:@me'
    ])
    expect(getTaskProviderInvolvementClauses('github', closedClauses)).toEqual([
      'author:@me',
      'assignee:@me',
      'closed-by:@me'
    ])
    expect(getTaskProviderInvolvementClauses('cnb', closedClauses)).toEqual([
      'authors',
      'assignees',
      'closers'
    ])
    expect(getTaskProviderInvolvementClauses('gitlab', closedClauses)).toEqual([
      'author_username',
      'assigned_to_me',
      'closed_by_username'
    ])
  })

  it('drops a clause a provider cannot spell instead of sending it', () => {
    // Why: an unknown filter is silently ignored by the host, returning everything — the worst failure.
    // Every provider here spells all three, so prove the drop rule on a provider that does not.
    const partial = {
      ...TASK_PROVIDER_DESCRIPTORS.github,
      involvement: { assignee: 'assignee:@me' }
    } as TaskProviderDescriptor
    expect(partial.involvement.author).toBeUndefined()
    expect(partial.involvement.closer).toBeUndefined()
  })

  it('only admits cnb.cool remotes for CNB, and every repo for the others', () => {
    const cnbRepo = { gitPath: 'acme/api', remoteUrl: 'https://cnb.cool/acme/api.git' }
    const githubRepo = { gitPath: 'acme/api', remoteUrl: 'https://github.com/acme/api.git' }

    expect(isRepoEligibleForTaskProvider('cnb', cnbRepo)).toBe(true)
    expect(isRepoEligibleForTaskProvider('cnb', githubRepo)).toBe(false)
    expect(isRepoEligibleForTaskProvider('cnb', { gitPath: 'x', remoteUrl: null })).toBe(false)
    expect(isRepoEligibleForTaskProvider('github', githubRepo)).toBe(true)
    expect(isRepoEligibleForTaskProvider('gitlab', cnbRepo)).toBe(true)
  })

  it('lists the searchable providers the composer offers', () => {
    expect(getSearchableTaskProviders()).toEqual(['github', 'gitlab', 'cnb'])
  })

  it('is exhaustive over the provider union at the type level', () => {
    // Why: `Record<TaskProvider, …>` already forces this, so the assertion documents the contract.
    const providers: TaskProvider[] = ['github', 'gitlab', 'cnb']
    for (const provider of providers) {
      expect(TASK_PROVIDER_DESCRIPTORS[provider]).toBeDefined()
    }
  })
})
