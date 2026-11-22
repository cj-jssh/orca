import { useAppStore } from '@/store/index'
import type { WorktreeNavHistoryViewEntry } from '@/store/slices/ui/workspace-navigation-history'
import {
  buildGitHubTaskItemDetailRef,
  buildGitLabTaskItemDetailRef
} from '@/components/task-page/task-page-source-context'

// Replay via setActiveView: open*Page would mutate previousViewBefore* or duplicate history (navigateToIndex).
export function applyWorktreeNavViewEntry(entry: WorktreeNavHistoryViewEntry): void {
  if (entry === 'automations' || entry === 'artifacts' || entry === 'skills') {
    if (entry === 'automations') {
      // Why: Back/Forward is a user navigation; the page focuses its title once it settles.
      useAppStore.setState({ automationsPageFocusTitleOnOpen: true })
    }
    useAppStore.getState().setActiveView(entry)
    return
  }
  if (typeof entry === 'object' && entry.kind === 'automations-page') {
    // Why: the page owns its sub-page state; it applies this request and clears it.
    useAppStore.setState({
      activeView: 'automations',
      automationsPageLocationRequest: entry.location,
      automationsPageFocusTitleOnOpen: true
    })
    return
  }
  if (entry === 'tasks') {
    useAppStore.setState((state) => ({
      activeView: 'tasks',
      taskPageData: {
        ...state.taskPageData,
        openTaskItemDetail: undefined
      }
    }))
    return
  }
  if (entry.source === 'neutral') {
    useAppStore.setState((state) => ({
      activeView: 'tasks',
      taskPageData: {
        ...state.taskPageData,
        taskSource: entry.ref.provider,
        preselectedRepoId: entry.ref.repoId ?? undefined,
        openTaskItemDetail: entry.ref
      }
    }))
    return
  }
  // Legacy github/gitlab history entries predate the neutral ref; rebuild it so old
  // Back/Forward stacks still land on the shared detail page.
  const repos = useAppStore.getState().repos
  const ref =
    entry.source === 'github'
      ? buildGitHubTaskItemDetailRef(entry.workItem, repos)
      : buildGitLabTaskItemDetailRef(entry.workItem, repos)
  useAppStore.setState((state) => ({
    activeView: 'tasks',
    taskPageData: {
      ...state.taskPageData,
      taskSource: entry.source,
      preselectedRepoId: entry.workItem.repoId,
      openTaskItemDetail: ref ?? undefined
    }
  }))
}
