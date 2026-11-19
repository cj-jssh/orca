import React from 'react'
import { Github, Gitlab } from 'lucide-react'

import { CnbIcon } from '@/components/icons/CnbIcon'
import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import { getTaskPresetQuery } from '../../../../shared/work-items/task-preset-query'
import type { GitLabMRInvolvement } from '../../../../shared/gitlab/gitlab-types'
import type { GitHubPRStateChip, GitHubPRWhoChip } from './github/listing/task-page-pr-chips'
import type { TaskProvider } from '../../../../shared/work-items/task-providers'
import { TASK_PROVIDERS } from '../../../../shared/work-items/task-providers'
import { getTaskProviderDescriptor } from '../../../../shared/work-items/task-provider-descriptor'
import type { TaskViewPresetId } from '../../../../shared/ui-chrome/ui-chrome-types'

export type GitLabTaskFilter = 'opened' | 'merged' | 'closed' | 'all'
export type GitLabIssueFilter = 'opened' | 'assigned-to-me'

/** CNB lists one repository or the token user's assigned issues, filtered by state. */
export type CnbIssueFilter = 'open' | 'closed' | 'all'
export type CnbIssueScope = 'repo' | 'mine'

export type TaskQueryPreset = {
  id: TaskViewPresetId
  label: string
  query: string
}

export type GitHubTaskKind = 'issues' | 'prs'

export type SourceOption = {
  id: TaskProvider
  label: string
  Icon: (props: { className?: string }) => React.JSX.Element
  disabled?: boolean
}

export type GitHubModeButton = { id: GitHubTaskKind | 'project'; label: string }

export const getGitLabMRFilters = createLocalizedCatalog(
  (): { id: GitLabTaskFilter; label: string }[] => [
    { id: 'opened', label: translate('auto.components.TaskPage.606a85c774', 'Open') },
    { id: 'merged', label: translate('auto.components.TaskPage.37a82eaaf8', 'Merged') },
    { id: 'closed', label: translate('auto.components.TaskPage.d09bf34db7', 'Closed') },
    { id: 'all', label: translate('auto.components.TaskPage.c2268a9982', 'All') }
  ]
)

// Who the MR list is narrowed to, chosen alongside its state; null lists everyone's.
export const getGitLabMRInvolvementFilters = createLocalizedCatalog(
  (): { id: GitLabMRInvolvement | null; label: string }[] => [
    {
      id: null,
      label: translate('auto.components.TaskPage.gitlabInvolvementEveryone', 'Everyone')
    },
    { id: 'authored', label: translate('auto.components.TaskPage.7698af5263', 'Mine') },
    {
      id: 'reviewing',
      label: translate('auto.components.TaskPage.gitlabInvolvementReviewing', 'Reviewing')
    }
  ]
)

export const getGitLabIssueFilters = createLocalizedCatalog(
  (): { id: GitLabIssueFilter; label: string }[] => [
    { id: 'opened', label: translate('auto.components.TaskPage.606a85c774', 'Open') },
    {
      id: 'assigned-to-me',
      label: translate('auto.components.TaskPage.94f0339621', 'Assigned to me')
    }
  ]
)

export const getIssueTaskQueryPresets = createLocalizedCatalog((): TaskQueryPreset[] => [
  {
    id: 'issues',
    label: translate('auto.components.TaskPage.606a85c774', 'Open'),
    query: getTaskPresetQuery('issues')
  },
  {
    id: 'my-issues',
    label: translate('auto.components.TaskPage.94f0339621', 'Assigned to me'),
    query: getTaskPresetQuery('my-issues')
  }
])

export const getGitHubPRStateChips = createLocalizedCatalog(
  (): { id: GitHubPRStateChip; label: string }[] => [
    { id: 'open', label: translate('auto.components.TaskPage.606a85c774', 'Open') },
    { id: 'merged', label: translate('auto.components.TaskPage.37a82eaaf8', 'Merged') },
    { id: 'closed', label: translate('auto.components.TaskPage.d09bf34db7', 'Closed') },
    { id: 'all', label: translate('auto.components.TaskPage.c2268a9982', 'All') }
  ]
)

// Same who choices and labels as GitLab MRs.
export const getGitHubPRWhoChips = createLocalizedCatalog(
  (): { id: GitHubPRWhoChip; label: string }[] => [
    {
      id: 'everyone',
      label: translate('auto.components.TaskPage.gitlabInvolvementEveryone', 'Everyone')
    },
    { id: 'mine', label: translate('auto.components.TaskPage.7698af5263', 'Mine') },
    {
      id: 'reviewing',
      label: translate('auto.components.TaskPage.gitlabInvolvementReviewing', 'Reviewing')
    }
  ]
)

export const getCnbIssueStateFilters = createLocalizedCatalog(
  (): { id: CnbIssueFilter; label: string }[] => [
    { id: 'open', label: translate('auto.components.TaskPage.606a85c774', 'Open') },
    { id: 'closed', label: translate('auto.components.TaskPage.d09bf34db7', 'Closed') },
    { id: 'all', label: translate('auto.components.TaskPage.c2268a9982', 'All') }
  ]
)

export const getCnbIssueScopeFilters = createLocalizedCatalog(
  (): { id: CnbIssueScope; label: string }[] => [
    { id: 'repo', label: translate('auto.components.TaskPage.cnbScopeRepo', 'This project') },
    { id: 'mine', label: translate('auto.components.TaskPage.94f0339621', 'Assigned to me') }
  ]
)

/** Icon per provider. The label comes from the descriptor, so this map only holds visuals. */
const SOURCE_ICONS: Record<TaskProvider, SourceOption['Icon']> = {
  github: ({ className }) => <Github className={className} />,
  gitlab: ({ className }) => <Gitlab className={className} />,
  cnb: ({ className }) => <CnbIcon className={className} />
}

/** Built from the descriptor table, so a new provider appears here without editing this file. */
export const getSourceOptions = createLocalizedCatalog((): SourceOption[] =>
  TASK_PROVIDERS.map((provider) => {
    const descriptor = getTaskProviderDescriptor(provider)
    return {
      id: provider,
      label: translate(descriptor.labelKey, descriptor.labelFallback),
      Icon: SOURCE_ICONS[provider]
    }
  })
)

export const getGitHubModeButtons = createLocalizedCatalog((): GitHubModeButton[] => [
  { id: 'issues', label: translate('auto.components.TaskPage.dfc0c79bd8', 'Issues') },
  { id: 'prs', label: translate('auto.components.TaskPage.137e2a8a01', 'PRs') },
  { id: 'project', label: translate('auto.components.TaskPage.727069bee5', 'Projects') }
])
