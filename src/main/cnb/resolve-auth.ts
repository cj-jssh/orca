import { readCnbCliToken } from './cnb-token'

/**
 * CNB authentication is the `cnb` CLI's, exactly like GitHub's is `gh`'s: Orca never stores its
 * own CNB token. Whatever `cnb login` saved in `~/.cnb/token` is what CNB requests use.
 */
export function resolveCnbToken(): Promise<string | null> {
  return readCnbCliToken()
}
