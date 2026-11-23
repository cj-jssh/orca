import { ipcRenderer } from 'electron'
import type { PreloadApi } from '../../api-types'
import type { CnbConnectionStatus } from '../../../shared/cnb/cnb-credentials'
import type {
  CnbAddIssueCommentArgs,
  CnbAddIssueCommentResult,
  CnbCreateIssueArgs,
  CnbCreateIssueResult,
  CnbIssueContextResult,
  CnbIssueDetailResult,
  CnbIssueListResult,
  CnbMyIssuesArgs,
  CnbRepoIssuesArgs,
  CnbUpdateIssueArgs,
  CnbUpdateIssueResult
} from '../../../shared/cnb/cnb-issues'

// No connect/disconnect: CNB signs in through the cnb CLI, exactly like gh for GitHub.
export const cnbApi = {
  status: (): Promise<CnbConnectionStatus> => ipcRenderer.invoke('cnb:status'),

  listRepoIssues: (args: CnbRepoIssuesArgs): Promise<CnbIssueListResult> =>
    ipcRenderer.invoke('cnb:issues:repo', args),

  listMyIssues: (args: CnbMyIssuesArgs): Promise<CnbIssueListResult> =>
    ipcRenderer.invoke('cnb:issues:mine', args),

  getIssue: (args: { repoPath: string; number: number }): Promise<CnbIssueDetailResult> =>
    ipcRenderer.invoke('cnb:issue:get', args),

  issueContext: (args: { repoPath: string; number: number }): Promise<CnbIssueContextResult> =>
    ipcRenderer.invoke('cnb:issue:context', args),

  createIssue: (args: CnbCreateIssueArgs): Promise<CnbCreateIssueResult> =>
    ipcRenderer.invoke('cnb:issue:create', args),

  updateIssue: (args: CnbUpdateIssueArgs): Promise<CnbUpdateIssueResult> =>
    ipcRenderer.invoke('cnb:issue:update', args),

  addIssueComment: (args: CnbAddIssueCommentArgs): Promise<CnbAddIssueCommentResult> =>
    ipcRenderer.invoke('cnb:issue:comment', args)
} satisfies PreloadApi['cnb']
