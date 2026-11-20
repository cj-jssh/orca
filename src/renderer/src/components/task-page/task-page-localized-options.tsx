import React from 'react'
import { Github, Gitlab } from 'lucide-react'

import { CnbIcon } from '@/components/icons/CnbIcon'
import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import type { TaskProvider } from '../../../../shared/work-items/task-providers'
import { TASK_PROVIDERS } from '../../../../shared/work-items/task-providers'
import { getTaskProviderDescriptor } from '../../../../shared/work-items/task-provider-descriptor'

/** CNB lists one repository or the token user's assigned issues, filtered by state. */
export type CnbIssueFilter = 'open' | 'closed'
export type CnbIssueScope = 'repo' | 'mine'

export type SourceOption = {
  id: TaskProvider
  label: string
  Icon: (props: { className?: string }) => React.JSX.Element
  disabled?: boolean
}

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
