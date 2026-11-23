/**
 * CNB has no in-app credential store: its login lives in the `cnb` CLI's own `~/.cnb/token`,
 * so signing in is `cnb login` in a terminal and Orca only reads the result.
 */
export type CnbConnectionStatus = {
  configured: boolean
  account: string | null
}
