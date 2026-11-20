import React from 'react'
import { toast } from 'sonner'
import { useTranslate } from '@/i18n/use-translate'
import TaskProjectSourceCombobox from './source-selection/task-project-source-combobox'
import { normalizeTaskRepoSelection } from '../../../../shared/work-items/task-repo-selection'
import type { TaskPageAggregationModel } from './use-task-page-aggregation'

/**
 * The panel's project picker.
 *
 * One picker for the whole panel: every source is asked about the same repositories, so a
 * per-provider copy would let two rows disagree about what "these repositories" means. It leads
 * the chrome row ahead of the view chips, because the chips' state/kind/involvement are all
 * scoped to these repositories.
 */
export function TaskProjectPicker({
  model
}: {
  model: TaskPageAggregationModel
}): React.JSX.Element | null {
  const t = useTranslate()
  const {
    updateSettings,
    eligibleRepos,
    repoSelection,
    setRepoSelection,
    taskPickerGroups,
    taskPickerRepos,
    getTaskPickerRepoHostLabel
  } = model
  if (taskPickerGroups.length === 0) {
    return null
  }
  return (
    <div className="min-w-0 max-w-[220px] shrink-0">
      <TaskProjectSourceCombobox
        groups={taskPickerGroups}
        selected={repoSelection}
        getRepoHostLabel={getTaskPickerRepoHostLabel}
        onChange={(next) => {
          const normalized = normalizeTaskRepoSelection(eligibleRepos, next)
          setRepoSelection(normalized)
          void updateSettings({
            defaultRepoSelection: [...normalized]
          }).catch(() => {
            toast.error(
              t('auto.components.TaskPage.dfd72673e7', 'Failed to save project selection.')
            )
          })
        }}
        onSelectAll={() => {
          const allIds = new Set(taskPickerRepos.map((repo) => repo.id))
          setRepoSelection(allIds)
          void updateSettings({
            defaultRepoSelection: null
          }).catch(() => {
            toast.error(
              t('auto.components.TaskPage.dfd72673e7', 'Failed to save project selection.')
            )
          })
        }}
        triggerClassName="h-8 w-auto max-w-[220px] rounded-md border border-border/50 bg-muted/50 px-2 text-xs font-medium shadow-sm transition hover:bg-muted/50 focus:ring-2 focus:ring-ring/20 focus:outline-none"
      />
    </div>
  )
}
