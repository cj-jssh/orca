import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import { gitLabApiFor } from '@/runtime/repository-gitlab/gitlab-owner-api'
import { codeHostErrorText } from '@/lib/source-control/remote/code-host-error-copy'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { getGitHubRepoRoutingTarget } from '@/lib/work-items/github/github-source-runtime-context'
import { getRepoExecutionHostId } from '../../../../shared/execution-host/execution-host'
import type { Repo } from '../../../../shared/repository/repo-types'
import type { TaskProvider } from '../../../../shared/work-items/task-providers'
import { getTaskPageRepoProvider, getTaskPageRepoSourceContext } from './task-page-source-context'
import { createCnbIssue } from '@/lib/work-items/cnb/cnb-issue-client'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { LoaderCircle } from 'lucide-react'
import { isScreenSubmitShortcut } from '@/lib/keyboard/screen-submit-shortcut'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { TaskPageAggregationModel } from './use-task-page-aggregation'
import { getSourceOptions } from './task-page-localized-options'
import {
  CNB_ISSUE_TITLE_MAX_LENGTH,
  CNB_ISSUE_TITLE_MIN_LENGTH
} from '../../../../shared/cnb/cnb-issues'

type FileTarget = {
  repo: Repo
  provider: TaskProvider
}

/**
 * The panel's one issue creator.
 *
 * A repository's remote binds it to a source, so choosing the repository is choosing
 * where the issue files — GitHub, GitLab or CNB — and one dialog serves all three.
 */
export function TaskPageNewIssueDialog({
  model
}: {
  model: TaskPageAggregationModel
}): React.JSX.Element {
  const t = useTranslate()
  const {
    newIssuePanelOpen,
    setNewIssuePanelOpen,
    // Why selected, not eligible: the project picker defines what the panel is about, so a
    // repo outside it has no business appearing as a filing target.
    selectedRepos,
    settings,
    repos,
    setTaskRefreshNonce,
    setGitlabRefreshNonce,
    setCnbRefreshNonce
  } = model
  const sourceLabels = useMemo(() => getSourceOptions(), [])
  const targets = useMemo<FileTarget[]>(
    () =>
      selectedRepos.flatMap((repo) => {
        const provider = getTaskPageRepoProvider(repo)
        return provider ? [{ repo, provider }] : []
      }),
    [selectedRepos]
  )
  const [repoId, setRepoId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Why reset on open: the dialog is a fresh draft each time, not a resumed one.
  useEffect(() => {
    if (newIssuePanelOpen) {
      setRepoId(targets[0]?.repo.id ?? null)
      setTitle('')
      setBody('')
      setSubmitting(false)
    }
  }, [newIssuePanelOpen, targets])

  const selected = targets.find((target) => target.repo.id === repoId) ?? null
  const sourceLabel = selected
    ? (sourceLabels.find((option) => option.id === selected.provider)?.label ?? selected.provider)
    : null

  const refreshSource = (provider: TaskProvider): void => {
    if (provider === 'github') {
      setTaskRefreshNonce((nonce) => nonce + 1)
    } else if (provider === 'gitlab') {
      setGitlabRefreshNonce((nonce) => nonce + 1)
    } else {
      setCnbRefreshNonce((nonce) => nonce + 1)
    }
  }

  const handleSubmit = async (): Promise<void> => {
    const target = selected
    const trimmedTitle = title.trim()
    if (!target || !trimmedTitle || submitting || !titleFitsSource(target.provider, trimmedTitle)) {
      return
    }
    setSubmitting(true)
    try {
      const result = await fileNewIssue({ target, title: trimmedTitle, body, settings, repos })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      const resultUrl = result.ok && result.url ? result.url : null
      toast.success(
        t('auto.components.TaskPage.3f9604efc7', 'Opened issue #{{value0}}', {
          value0: result.number
        }),
        {
          action: resultUrl
            ? {
                label: t('auto.components.TaskPage.9c57663908', 'View'),
                onClick: () => openAppHttpLink(resultUrl)
              }
            : undefined
        }
      )
      setNewIssuePanelOpen(false)
      refreshSource(target.provider)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={newIssuePanelOpen}
      onOpenChange={(open) => {
        if (!submitting) {
          setNewIssuePanelOpen(open)
        }
      }}
    >
      <DialogContent
        className="sm:max-w-2xl"
        onKeyDown={(event) => {
          if (isScreenSubmitShortcut(event)) {
            event.preventDefault()
            void handleSubmit()
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{t('auto.components.TaskPage.newIssueTitle', 'New issue')}</DialogTitle>
          <DialogDescription>
            {selected
              ? t(
                  'auto.components.TaskPage.newIssueTarget',
                  'Filing in {{target}} via {{source}}',
                  {
                    target: selected.repo.displayName,
                    source: sourceLabel ?? selected.provider
                  }
                )
              : t(
                  'auto.components.TaskPage.newIssueNoTarget',
                  'Select a project whose remote is GitHub, GitLab or CNB.'
                )}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <Select value={selected?.repo.id ?? ''} onValueChange={(next) => setRepoId(next)}>
            <SelectTrigger className="h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {targets.map((target) => {
                const label =
                  sourceLabels.find((option) => option.id === target.provider)?.label ??
                  target.provider
                return (
                  <SelectItem key={target.repo.id} value={target.repo.id}>
                    {target.repo.displayName} · {label}
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
          <Input
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={t('auto.components.TaskPage.cnbIssueTitlePlaceholder', 'Issue title')}
            aria-label={t('auto.components.TaskPage.cnbIssueTitlePlaceholder', 'Issue title')}
          />
          <Textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder={t(
              'auto.components.TaskPage.cnbIssueBodyPlaceholder',
              'Describe the issue (Markdown)'
            )}
            aria-label={t('auto.components.TaskPage.cnbIssueBodyLabel', 'Describe the issue')}
            className="min-h-40"
          />
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            size="sm"
            disabled={submitting}
            onClick={() => setNewIssuePanelOpen(false)}
          >
            {t('auto.components.TaskPage.cnbCancel', 'Cancel')}
          </Button>
          <Button
            size="sm"
            disabled={
              submitting ||
              !selected ||
              title.trim().length === 0 ||
              !titleFitsSource(selected.provider, title.trim())
            }
            onClick={() => void handleSubmit()}
          >
            {submitting ? <LoaderCircle className="size-3.5 animate-spin" /> : null}
            {t('auto.components.TaskPage.cnbCreateIssue', 'Create issue')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

type NewIssueFileResult =
  | { ok: true; number: number; url: string | null }
  | { ok: false; error: string }

/**
 * CNB rejects titles outside 2-255 characters, so the dialog refuses them before a round trip.
 * GitHub and GitLab impose no such range here, so they stay unchecked.
 */
function titleFitsSource(provider: TaskProvider, title: string): boolean {
  if (provider !== 'cnb') {
    return true
  }
  return title.length >= CNB_ISSUE_TITLE_MIN_LENGTH && title.length <= CNB_ISSUE_TITLE_MAX_LENGTH
}

/** File one issue through the source the repo's remote answers. */
async function fileNewIssue(args: {
  target: FileTarget
  title: string
  body: string
  settings: TaskPageAggregationModel['settings']
  repos: TaskPageAggregationModel['repos']
}): Promise<NewIssueFileResult> {
  const { target, title, body, settings, repos } = args
  if (target.provider === 'cnb') {
    const result = await createCnbIssue({
      repoPath: target.repo.path,
      title,
      ...(body.trim() ? { body } : {})
    })
    return result.ok
      ? { ok: true, number: result.issue.number, url: result.issue.url }
      : { ok: false, error: result.error }
  }
  if (target.provider === 'gitlab') {
    const selector = {
      repoPath: target.repo.path,
      repoId: target.repo.id,
      sourceContext: getTaskPageRepoSourceContext(target.repo, 'gitlab'),
      repoOwnerExecutionHostId: getRepoExecutionHostId(target.repo)
    }
    const result = await gitLabApiFor(selector).createIssue({
      ...selector,
      title,
      body
    })
    return result.ok
      ? { ok: true, number: result.number, url: result.url }
      : { ok: false, error: result.error }
  }

  // GitHub: the source collection must be saved before the write, and a runtime-hosted
  // repo files through that host's RPC rather than desktop IPC.
  const sourceReady = await useAppStore.getState().githubSourceCollections.awaitSave(target.repo)
  if (sourceReady === 'save-failed') {
    return { ok: false, error: 'Failed to create issue.' }
  }
  if (!sourceReady()) {
    return { ok: false, error: 'Failed to create issue.' }
  }
  const sourceContext = getTaskPageRepoSourceContext(target.repo, 'github')
  const routed = target.repo.id
    ? getGitHubRepoRoutingTarget(
        { repos: [target.repo], settings },
        target.repo.id ?? '',
        sourceContext
      )
    : null
  const runtimeTarget =
    routed?.kind === 'environment' && repos.some((repo) => repo.id === target.repo.id)
      ? routed
      : null
  const result = runtimeTarget
    ? await callRuntimeRpc<Awaited<ReturnType<typeof window.api.gh.createIssue>>>(
        runtimeTarget,
        'github.createIssue',
        {
          repo:
            sourceContext?.provider === 'github'
              ? (sourceContext.repoId ?? target.repo.id)
              : target.repo.id,
          title,
          body,
          labels: [],
          assignees: []
        },
        { timeoutMs: 65_000 }
      )
    : await window.api.gh.createIssue({
        repoPath: target.repo.path,
        repoId: target.repo.id,
        sourceContext,
        title,
        body,
        labels: [],
        assignees: []
      })
  if (!result.ok) {
    return { ok: false, error: codeHostErrorText(result) || 'Failed to create issue.' }
  }
  return { ok: true, number: result.number, url: result.url ?? null }
}
