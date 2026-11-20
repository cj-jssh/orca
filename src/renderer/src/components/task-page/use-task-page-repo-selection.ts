import type { TaskPageStoreBindingsModel } from './use-task-page-store-bindings'
import { useMemo, useState, useRef, useEffect } from 'react'
import {
  getTaskEligibleRepos,
  normalizeTaskRepoSelection,
  getDefaultTaskRepoSelection,
  getTaskProjectPickerGroups
} from '../../../../shared/work-items/task-repo-selection'
import { areStringSetsEqual } from '@/components/task-page/task-page-string-set-equality'
import { buildSelectedReposKey } from '@/components/task-page/task-page-work-item-pagination'
import {
  normalizeVisibleTaskProviders,
  restoreAvailableDefaultTaskProvider,
  taskProviderAvailabilityFromPreflight
} from '../../../../shared/work-items/task-providers'
import { getSourceOptions } from '@/components/task-page/task-page-localized-options'
import { getTaskPageRepoSourceContext } from '../../lib/work-items/task-repo-source-context'
export function useTaskPageRepoSelection(model: TaskPageStoreBindingsModel) {
  const { settings, pageData, repos, preflightStatus, preflightStatusCurrent } = model
  const eligibleRepos = useMemo(() => getTaskEligibleRepos(repos), [repos])

  // Explicit repo preselection overrides saved defaults so repo-scoped entry points stay single-repo.
  const resolvedInitialSelection = useMemo<ReadonlySet<string>>(() => {
    const preferred = pageData.preselectedRepoId
    if (preferred && eligibleRepos.some((repo) => repo.id === preferred)) {
      return new Set([preferred])
    }
    const persisted = settings?.defaultRepoSelection
    if (Array.isArray(persisted)) {
      return normalizeTaskRepoSelection(eligibleRepos, new Set(persisted))
    }
    return getDefaultTaskRepoSelection(eligibleRepos)
  }, [eligibleRepos, pageData.preselectedRepoId, settings?.defaultRepoSelection])
  const [repoSelection, setRepoSelection] = useState<ReadonlySet<string>>(resolvedInitialSelection)
  const taskPickerGroups = useMemo(
    () => getTaskProjectPickerGroups(eligibleRepos, repoSelection),
    [eligibleRepos, repoSelection]
  )
  const taskPickerRepos = useMemo(
    () => taskPickerGroups.map((group) => group.repo),
    [taskPickerGroups]
  )

  // Prune removed repos while preserving sticky-all and unchanged Set identity to avoid fetch churn.
  const prevTaskPickerCountRef = useRef(taskPickerRepos.length)
  useEffect(() => {
    const prevCount = prevTaskPickerCountRef.current
    prevTaskPickerCountRef.current = taskPickerRepos.length
    const eligibleIds = new Set(eligibleRepos.map((r) => r.id))
    const wasAll = repoSelection.size === prevCount && prevCount > 0
    const pruned = new Set<string>()
    for (const id of repoSelection) {
      if (eligibleIds.has(id)) {
        pruned.add(id)
      }
    }
    if (wasAll) {
      const allNow = new Set(taskPickerRepos.map((repo) => repo.id))
      if (!areStringSetsEqual(allNow, repoSelection)) {
        setRepoSelection(allNow)
      }
      return
    }
    if (pruned.size === 0 && eligibleIds.size === 0) {
      return
    }
    const normalized = normalizeTaskRepoSelection(eligibleRepos, pruned)
    if (!areStringSetsEqual(normalized, repoSelection)) {
      setRepoSelection(normalized)
    }
  }, [eligibleRepos, repoSelection, taskPickerRepos])
  const selectedRepos = useMemo(
    () => eligibleRepos.filter((r) => repoSelection.has(r.id)),
    [eligibleRepos, repoSelection]
  )

  // Reuse this provider-independent key while GitLab supplies no projectRef; adding one requires GitLab provider identity in the key.
  const selectedReposKey = useMemo(
    () => buildSelectedReposKey(selectedRepos, (r) => getTaskPageRepoSourceContext(r, 'github')),
    [selectedRepos]
  )

  const primaryRepo = selectedRepos[0] ?? null
  const preferredVisibleTaskProviders = useMemo(
    () => normalizeVisibleTaskProviders(settings?.visibleTaskProviders),
    [settings?.visibleTaskProviders]
  )
  const defaultTaskSource = settings?.defaultTaskSource ?? 'github'
  const visibleTaskProviders = useMemo(
    () =>
      restoreAvailableDefaultTaskProvider(
        preferredVisibleTaskProviders,
        taskProviderAvailabilityFromPreflight(preflightStatus, preflightStatusCurrent),
        defaultTaskSource
      ),
    [defaultTaskSource, preferredVisibleTaskProviders, preflightStatus, preflightStatusCurrent]
  )
  const sourceOptions = getSourceOptions()
  // Seed preset/query synchronously to avoid a throwaway initial empty-query request.
  const nextModel = model as typeof model & {
    eligibleRepos: typeof eligibleRepos
    resolvedInitialSelection: typeof resolvedInitialSelection
    repoSelection: typeof repoSelection
    setRepoSelection: typeof setRepoSelection
    taskPickerGroups: typeof taskPickerGroups
    taskPickerRepos: typeof taskPickerRepos
    prevTaskPickerCountRef: typeof prevTaskPickerCountRef
    selectedRepos: typeof selectedRepos
    selectedReposKey: typeof selectedReposKey
    primaryRepo: typeof primaryRepo
    preferredVisibleTaskProviders: typeof preferredVisibleTaskProviders
    defaultTaskSource: typeof defaultTaskSource
    visibleTaskProviders: typeof visibleTaskProviders
    sourceOptions: typeof sourceOptions
  }
  nextModel.eligibleRepos = eligibleRepos
  nextModel.resolvedInitialSelection = resolvedInitialSelection
  nextModel.repoSelection = repoSelection
  nextModel.setRepoSelection = setRepoSelection
  nextModel.taskPickerGroups = taskPickerGroups
  nextModel.taskPickerRepos = taskPickerRepos
  nextModel.prevTaskPickerCountRef = prevTaskPickerCountRef
  nextModel.selectedRepos = selectedRepos
  nextModel.selectedReposKey = selectedReposKey
  nextModel.primaryRepo = primaryRepo
  nextModel.preferredVisibleTaskProviders = preferredVisibleTaskProviders
  nextModel.defaultTaskSource = defaultTaskSource
  nextModel.visibleTaskProviders = visibleTaskProviders
  nextModel.sourceOptions = sourceOptions
  return nextModel
}
export type TaskPageRepoSelectionModel = ReturnType<typeof useTaskPageRepoSelection>
