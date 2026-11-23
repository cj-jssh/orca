import { ExternalLink, Terminal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CnbIcon } from '@/components/icons/CnbIcon'
import { IntegrationCardShell } from '../presentation/integration-card-shell'
import { useIntegrationCommandRowClass } from '../presentation/integration-card-presentation'
import { usePreflightCardStatuses } from './source-control-preflight-card-status'
import {
  integrationStatusLabel,
  ProviderAccountScopeDetails
} from './cli-source-control-integration-cards'
import { useTranslate } from '@/i18n/use-translate'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'

/** CNB signs in through its own CLI, so this card mirrors GitHub's rather than offering a token box. */
export function CnbIntegrationCard(): React.JSX.Element {
  const t = useTranslate()
  const { statuses, unavailable, refresh } = usePreflightCardStatuses('cnb')
  const status = unavailable ? 'unavailable' : statuses.cnbStatus
  const connected = status === 'connected'
  const commandRowClass = useIntegrationCommandRowClass()
  const account = statuses.cnbAccount

  return (
    <IntegrationCardShell
      icon={<CnbIcon className="size-5" />}
      name="CNB"
      description={
        <>
          {t(
            'auto.components.settings.integrations.cnb.description',
            'Pull requests, commit statuses, and issues via the'
          )}{' '}
          <span className="font-mono text-[11px]">
            {t('auto.components.settings.integrations.cnb.cliName', 'cnb')}
          </span>{' '}
          {t('auto.components.settings.integrations.cnb.descriptionTail', 'CLI.')}
        </>
      }
      checking={status === 'checking'}
      statusTone={connected ? 'connected' : 'attention'}
      statusLabel={integrationStatusLabel(status, t)}
    >
      <ProviderAccountScopeDetails>
        {connected && account ? (
          <p className="text-xs text-muted-foreground">
            {t(
              'auto.components.settings.integrations.cnb.connectedAccount',
              'Signed in as {{value0}}',
              {
                value0: account
              }
            )}
          </p>
        ) : null}
        {status !== 'checking' && !connected ? (
          status === 'unavailable' ? (
            <>
              <p className="text-xs text-muted-foreground">
                {t(
                  'auto.components.settings.integrations.cnb.statusUnavailable',
                  'CNB CLI status is not available in this runtime yet.'
                )}
              </p>
              <Button variant="ghost" size="sm" onClick={refresh}>
                {t('auto.components.settings.integrations.cnb.recheck', 'Re-check')}
              </Button>
            </>
          ) : status === 'not-installed' ? (
            <>
              <p className="text-xs text-muted-foreground">
                {t(
                  'auto.components.settings.integrations.cnb.notInstalled',
                  'Install the CNB CLI to enable pull requests, commit statuses, and issues.'
                )}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={(event) =>
                    openAppHttpLink('https://docs.cnb.cool/zh/develops/cnb-cli.html', { event })
                  }
                >
                  <ExternalLink className="size-3.5 mr-1.5" />
                  {t('auto.components.settings.integrations.cnb.installCli', 'Install CNB CLI')}
                </Button>
                <Button variant="ghost" size="sm" onClick={refresh}>
                  {t('auto.components.settings.integrations.cnb.recheck', 'Re-check')}
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                {t(
                  'auto.components.settings.integrations.cnb.notAuthenticated',
                  'The CNB CLI is installed but not signed in. Run this command in a terminal:'
                )}
              </p>
              <div className={commandRowClass}>
                <Terminal className="size-3.5 shrink-0 text-muted-foreground" />
                {t('auto.components.settings.integrations.cnb.loginCommand', 'cnb login')}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={refresh}>
                  {t('auto.components.settings.integrations.cnb.recheck', 'Re-check')}
                </Button>
              </div>
            </>
          )
        ) : null}
      </ProviderAccountScopeDetails>
    </IntegrationCardShell>
  )
}
