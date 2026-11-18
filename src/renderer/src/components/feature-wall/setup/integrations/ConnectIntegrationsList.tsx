import { Fragment, useState } from 'react'
import { Trans } from 'react-i18next'
import {
  AzureDevOpsIntegrationCard,
  GiteaIntegrationCard
} from '@/components/integrations/source-control/token-source-control-integration-cards'
import { BitbucketIntegrationCard } from '@/components/integrations/source-control/bitbucket-integration-card'
import {
  GitHubIntegrationCard,
  GitLabIntegrationCard
} from '@/components/integrations/source-control/cli-source-control-integration-cards'
import {
  IntegrationCardGroup,
  IntegrationCardPresentationProvider
} from '@/components/integrations/presentation/integration-card-presentation'
import { useIntegrationProviderStatusRefresh } from '@/runtime/hosts/observations/use-integration-provider-status-refresh'
import { IntegrationStep } from './connect-integration-step'
import {
  deriveIntegrationFlowState,
  useIntegrationConnectionStatus
} from './use-integration-connection-status'
import { i18n } from '@/i18n/i18n'
import { useTranslate } from '@/i18n/use-translate'

function TaskSourceNameList(props: { names: readonly string[] }): React.JSX.Element {
  const t = useTranslate()
  return (
    <>
      {props.names.map((name, index) => (
        <Fragment key={name}>
          {index > 0
            ? index === props.names.length - 1
              ? props.names.length > 2
                ? t('auto.components.feature.wall.ConnectIntegrationsList.list_end', ', and ')
                : t('auto.components.feature.wall.ConnectIntegrationsList.list_pair', ' and ')
              : t('auto.components.feature.wall.ConnectIntegrationsList.list_mid', ', ')
            : null}
          <span className="font-semibold text-foreground">{name}</span>
        </Fragment>
      ))}
    </>
  )
}

// Recommend review before tasks without gating either; completion follows real provider status.
export function ConnectIntegrationsList(): React.JSX.Element {
  const t = useTranslate()
  useIntegrationProviderStatusRefresh()
  const status = useIntegrationConnectionStatus()
  const [reviewReopened, setReviewReopened] = useState(false)

  const flow = deriveIntegrationFlowState({
    reviewConnected: status.reviewConnected,
    codeHostTaskProviderName: status.codeHostTaskProviderName
  })
  const reviewDone = status.reviewConnected
  const taskDone = status.codeHostTaskProviderName !== null
  const reviewExpanded = !reviewDone || reviewReopened
  const reviewCanToggle = reviewDone
  // Reset manual expansion when connection facts change so stale choices cannot override the new defaults.
  const [taskToggle, setTaskToggle] = useState<{
    expanded: boolean
    whenTaskDone: boolean
    whenReviewDone: boolean
  } | null>(null)
  const taskToggleCurrent =
    taskToggle !== null &&
    taskToggle.whenTaskDone === taskDone &&
    taskToggle.whenReviewDone === reviewDone
  // Open the task step until a code host can supply issues.
  const taskExpanded = taskToggleCurrent ? taskToggle.expanded : reviewDone && !taskDone

  return (
    <IntegrationCardPresentationProvider value="setup-guide">
      <div className="space-y-2.5">
        <IntegrationStep
          index={0}
          state={flow.review}
          expanded={reviewExpanded}
          title={t(
            'auto.components.feature.wall.ConnectIntegrationsList.review_step_title',
            'See PR status while agents work'
          )}
          description={t(
            'auto.components.feature.wall.ConnectIntegrationsList.review_step_description',
            'Connect a review provider so Orca can show PR or MR status, checks, and reviews.'
          )}
          summary={
            <Trans
              i18n={i18n}
              defaults={t(
                'auto.components.feature.wall.ConnectIntegrationsList.reviewConnectedSummary',
                '<provider>{{provider}}</provider> connected for review status',
                { provider: status.reviewProviderName }
              )}
              components={{ provider: <span className="font-semibold text-foreground" /> }}
            />
          }
          onToggle={() => setReviewReopened((value) => !value)}
          canToggle={reviewCanToggle}
        >
          <IntegrationCardGroup>
            <GitHubIntegrationCard />
            <GitLabIntegrationCard />
            <BitbucketIntegrationCard />
            <AzureDevOpsIntegrationCard />
            <GiteaIntegrationCard />
          </IntegrationCardGroup>
        </IntegrationStep>

        <IntegrationStep
          index={1}
          state={flow.task}
          expanded={taskExpanded}
          title={t(
            'auto.components.feature.wall.ConnectIntegrationsList.task_step_title',
            'Start agents on your tasks without leaving Orca'
          )}
          description={t(
            'auto.components.feature.wall.ConnectIntegrationsList.33b650af52',
            'Connect where your team tracks work. Orca starts workspaces with the issue title, link, and context already attached.'
          )}
          summary={
            taskDone ? (
              <Trans
                i18n={i18n}
                defaults={t(
                  'auto.components.feature.wall.ConnectIntegrationsList.tasksConnectedSummary',
                  '<sources/> connected for tasks'
                )}
                components={{ sources: <TaskSourceNameList names={status.taskSourceNames} /> }}
              />
            ) : null
          }
          onToggle={() =>
            setTaskToggle({
              expanded: !taskExpanded,
              whenTaskDone: taskDone,
              whenReviewDone: reviewDone
            })
          }
        >
          <IntegrationCardGroup>
            <GitHubIntegrationCard />
            <GitLabIntegrationCard />
          </IntegrationCardGroup>
        </IntegrationStep>
      </div>
    </IntegrationCardPresentationProvider>
  )
}
