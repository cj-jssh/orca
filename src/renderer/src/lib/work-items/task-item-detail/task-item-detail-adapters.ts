import type {
  TaskItemDetailAdapter,
  TaskItemDetailRef
} from '../../../../../shared/work-items/task-item-detail'
import type { TaskProvider } from '../../../../../shared/work-items/task-providers'
import { cnbTaskItemDetailAdapter } from './cnb-task-item-detail-adapter'
import { gitlabTaskItemDetailAdapter } from './gitlab-task-item-detail-adapter'

/**
 * Which sources the neutral detail surface currently serves.
 *
 * GitHub is deliberately absent: its existing panel owns pull-request checks, files and
 * reviews, which the neutral model does not express yet. Migrating it is one more entry
 * here once those facts have a home — not a second page.
 */
const TASK_ITEM_DETAIL_ADAPTERS: Partial<Record<TaskProvider, TaskItemDetailAdapter>> = {
  gitlab: gitlabTaskItemDetailAdapter,
  cnb: cnbTaskItemDetailAdapter
}

/** The adapter that answers this row, or null when its source keeps its own surface. */
export function getTaskItemDetailAdapter(ref: TaskItemDetailRef): TaskItemDetailAdapter | null {
  const adapter = TASK_ITEM_DETAIL_ADAPTERS[ref.provider]
  return adapter && adapter.supports(ref) ? adapter : null
}

export function supportsTaskItemDetail(ref: TaskItemDetailRef): boolean {
  return getTaskItemDetailAdapter(ref) !== null
}
