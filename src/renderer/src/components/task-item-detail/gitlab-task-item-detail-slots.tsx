import { useEffect, useState } from 'react'
import { ExternalLink, FileText, LoaderCircle } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { gitLabApiFor } from '@/runtime/repository-gitlab/gitlab-owner-api'
import { cn } from '@/lib/class-names'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import type {
  GitLabMRFile,
  GitLabPipeline,
  GitLabPipelineJob
} from '../../../../shared/gitlab/gitlab-types'
import type {
  TaskItemDetailSlots,
  TaskItemDetailSlotArgs,
  TaskItemDetailTab
} from './task-item-detail-slots'

/**
 * GitLab's contribution to the shared detail page.
 *
 * Issues need nothing beyond the default sections. A merge request adds the two tabs
 * its host owns — pipeline and changed files — as read-only views beside the shared
 * conversation, so an MR maps onto the same page with its host's extra facts.
 */
export function useGitLabTaskItemDetailSlots(
  args: TaskItemDetailSlotArgs
): TaskItemDetailSlots | null {
  const t = useTranslate()
  const { target, reloadKey } = args
  const item = target.provider === 'gitlab' ? (target.row?.gitlab ?? null) : null
  const isMR = item?.type === 'mr'

  const [extras, setExtras] = useState<{
    files: GitLabMRFile[]
    pipeline: GitLabPipeline | null
    jobs: GitLabPipelineJob[]
  } | null>(null)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!isMR || !target.repoPath) {
      setExtras(null)
      setFailed(false)
      return
    }
    let stale = false
    setLoading(true)
    setFailed(false)
    const selector = {
      repoPath: target.repoPath,
      ...(target.repoId ? { repoId: target.repoId } : {}),
      ...(target.repoHostId ? { repoOwnerExecutionHostId: target.repoHostId } : {}),
      ...(target.sourceContext ? { sourceContext: target.sourceContext } : {})
    }
    void gitLabApiFor(selector)
      .workItemDetails({ ...selector, iid: target.number, type: 'mr' })
      .then((details) => {
        if (stale) {
          return
        }
        if (!details) {
          setFailed(true)
          return
        }
        setExtras({
          files: details.files ?? [],
          pipeline: details.pipeline ?? null,
          jobs: details.pipelineJobs ?? []
        })
      })
      .catch(() => {
        if (!stale) {
          setFailed(true)
        }
      })
      .finally(() => {
        if (!stale) {
          setLoading(false)
        }
      })
    return () => {
      stale = true
    }
  }, [
    isMR,
    reloadKey,
    target.number,
    target.repoHostId,
    target.repoId,
    target.repoPath,
    target.sourceContext
  ])

  if (!isMR || !item) {
    return null
  }
  const tabs: TaskItemDetailTab[] = [
    {
      id: 'pipeline',
      label: t('auto.components.GitLabItemDialog.02cbe2de44', 'Pipeline'),
      content: (
        <GitLabPipelineBody
          loading={loading}
          failed={failed}
          pipeline={extras?.pipeline ?? null}
          jobs={extras?.jobs ?? []}
          pipelineUrl={extras?.pipeline?.webUrl ?? null}
        />
      )
    },
    {
      id: 'files',
      label: t('auto.components.GitLabItemDialog.be3d291837', 'Files'),
      count: extras?.files.length,
      content: <GitLabFilesBody loading={loading} failed={failed} files={extras?.files ?? []} />
    }
  ]
  return { tabs }
}

// Keep status tones in the renderer to avoid importing the main-process mapper.
function jobStatusTone(status: string): string {
  switch (status) {
    case 'success':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
    case 'failed':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
    case 'running':
    case 'pending':
    case 'created':
    case 'preparing':
    case 'waiting_for_resource':
    case 'scheduled':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
    case 'warning':
    case 'manual':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
    case 'canceled':
    case 'skipped':
    default:
      return 'bg-muted text-muted-foreground'
  }
}

function GitLabPipelineBody({
  loading,
  failed,
  pipeline,
  jobs,
  pipelineUrl
}: {
  loading: boolean
  failed: boolean
  pipeline: GitLabPipeline | null
  jobs: GitLabPipelineJob[]
  pipelineUrl: string | null
}): React.JSX.Element {
  const t = useTranslate()
  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <LoaderCircle className="size-5 animate-spin text-muted-foreground" />
      </div>
    )
  }
  if (!pipeline && !failed) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        {t('auto.components.GitLabItemDialog.noPipeline', 'No pipeline for this merge request.')}
      </p>
    )
  }
  return (
    <div className="space-y-3">
      {pipeline ? (
        <div className="flex items-center gap-2 text-sm">
          <span
            className={cn(
              'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium uppercase',
              jobStatusTone(pipeline.status)
            )}
          >
            {pipeline.status}
          </span>
          {pipelineUrl ? (
            <button
              type="button"
              onClick={(event) => openAppHttpLink(pipelineUrl, { event })}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <ExternalLink className="size-3" />
              {t('auto.components.GitLabItemDialog.viewPipeline', 'View pipeline')}
            </button>
          ) : null}
        </div>
      ) : null}
      {failed ? (
        <p className="text-sm text-muted-foreground">
          {t('auto.components.GitLabItemDialog.pipelineLoadFailed', 'Could not load the pipeline.')}
        </p>
      ) : null}
      {jobs.length > 0 ? (
        <div className="overflow-hidden rounded-md border border-border/40">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="flex items-center justify-between gap-2 border-b border-border/40 px-3 py-1.5 text-xs last:border-b-0"
            >
              <span className="min-w-0 truncate font-medium">{job.name}</span>
              <span className="flex items-center gap-2 text-muted-foreground">
                <span>{job.stage}</span>
                <span
                  className={cn(
                    'inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium uppercase',
                    jobStatusTone(job.status)
                  )}
                >
                  {job.status}
                </span>
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function GitLabFilesBody({
  loading,
  failed,
  files
}: {
  loading: boolean
  failed: boolean
  files: GitLabMRFile[]
}): React.JSX.Element {
  const t = useTranslate()
  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <LoaderCircle className="size-5 animate-spin text-muted-foreground" />
      </div>
    )
  }
  if (failed) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        {t('auto.components.GitLabItemDialog.filesLoadFailed', 'Could not load changed files.')}
      </p>
    )
  }
  if (files.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        {t('auto.components.GitLabItemDialog.noFilesChanged', 'No files changed.')}
      </p>
    )
  }
  return (
    <div className="overflow-hidden rounded-md border border-border/40">
      {files.map((file) => (
        <div
          key={`${file.oldPath ?? file.path}:${file.status}`}
          className="flex items-center gap-2 border-b border-border/40 px-3 py-1.5 text-xs last:border-b-0"
        >
          <FileText className="size-3 flex-none text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate font-mono">{file.path}</span>
          {file.additions > 0 ? <span className="text-emerald-600">+{file.additions}</span> : null}
          {file.deletions > 0 ? <span className="text-rose-600">-{file.deletions}</span> : null}
        </div>
      ))}
    </div>
  )
}
