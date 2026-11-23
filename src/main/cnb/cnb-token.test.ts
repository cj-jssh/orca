import { describe, expect, it } from 'vitest'
import { selectCnbTokenEntry } from './cnb-token'

// The cnb CLI owns this file, so the reader must accept every shape it has written.
describe('selectCnbTokenEntry', () => {
  it('reads the cnb.cool entry from the auths map', () => {
    const entry = selectCnbTokenEntry({
      auths: {
        'cnb.cool': { access_token: 'token-from-cli' },
        'cnb.example.com': { access_token: 'other-host' }
      }
    })
    expect(entry?.access_token).toBe('token-from-cli')
  })

  it('accepts the legacy flat format where the entry sits at the top level', () => {
    expect(selectCnbTokenEntry({ access_token: 'legacy-token' })?.access_token).toBe('legacy-token')
  })

  it('falls back to a single saved login when no host is named cnb.cool', () => {
    const entry = selectCnbTokenEntry({ auths: { 'cnb.example.com': { access_token: 'private' } } })
    expect(entry?.access_token).toBe('private')
  })

  it('refuses to guess between several unnamed hosts', () => {
    const entry = selectCnbTokenEntry({
      auths: {
        'cnb.example.com': { access_token: 'a' },
        'cnb.other.com': { access_token: 'b' }
      }
    })
    expect(entry).toBeNull()
  })

  it('treats an empty token as signed out', () => {
    expect(selectCnbTokenEntry({ auths: { 'cnb.cool': { access_token: '  ' } } })).toBeNull()
  })
})
