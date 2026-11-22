import type { Worktree } from '../../../../shared/worktree/types'
import { getWorkspaceAttachments } from '../../../../shared/workspace-attachments/workspace-attachments'
import type { TaskProvider } from '../../../../shared/work-items/task-providers'

/**
 * The workspace whose linked work item matches one row, whatever host it came from.
 *
 * Matching is by provider + number within the row's repository; a workspace linked to the
 * same number in another repository of the same provider does not claim the row.
 */
export function findWorkItemWorkspaceAttachment(
  worktrees: readonly Worktree[],
  provider: TaskProvider,
  repoId: string | null | undefined,
  number: number
): Worktree | null {
  return (
    worktrees.find((worktree) => {
      if (worktree.isArchived) {
        return false
      }
      return getWorkspaceAttachments(worktree).some((item) => {
        if (item.provider !== provider || item.number !== number) {
          return false
        }
        return item.repoId === repoId || worktree.repoId === repoId
      })
    }) ?? null
  )
}
