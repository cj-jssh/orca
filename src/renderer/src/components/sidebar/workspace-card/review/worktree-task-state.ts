import {
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleX,
  Contrast,
  type LucideIcon
} from 'lucide-react'
import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'
import type { IssueInfo } from '../../../../../../shared/github/pull-requests/pull-request-types'

export type WorktreeTaskState = {
  Icon: LucideIcon
  tone: string
  label: string
}

type TaskStateKind = 'open' | 'backlog' | 'active' | 'done' | 'cancelled'

const TONES: Record<TaskStateKind, string> = {
  open: 'text-emerald-500/80',
  backlog: 'text-muted-foreground/60',
  active: 'text-amber-500/85',
  done: 'text-purple-600/70 dark:text-purple-400/70',
  cancelled: 'text-muted-foreground/60'
}

const ICONS: Record<TaskStateKind, LucideIcon> = {
  open: CircleDot,
  backlog: CircleDashed,
  active: Contrast,
  done: CircleCheck,
  cancelled: CircleX
}

function present(kind: TaskStateKind, label: string): WorktreeTaskState {
  return { Icon: ICONS[kind], tone: TONES[kind], label }
}

export function getIssueTaskState(
  state: IssueInfo['state'] | undefined,
  t: Translate = translate
): WorktreeTaskState | null {
  if (state === 'closed') {
    return present(
      'done',
      t('auto.components.sidebar.WorktreeCardMetadataStatusBadges.e888362def', 'State: Closed')
    )
  }
  if (state === 'open') {
    return present(
      'open',
      t('auto.components.sidebar.WorktreeCardMetadataStatusBadges.fe188062a1', 'State: Open')
    )
  }
  return null
}
