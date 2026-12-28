import { ssoCallbackOfAppUrl } from '@/auth/sso/appReturn'
import { describe, expect, test } from '@jest/globals'

describe('an address the app is opened at while a sign in is under way', () => {
    const redirectUri = 'no.example.omega:/api/sso/callback'
    const signIn = { redirectUri, authorizeUrl: 'https://login.example.no/api/oidc/authorize?state=now&nonce=n' }

    test('is taken to the site\'s callback when it ends that sign in', () => {
        expect(ssoCallbackOfAppUrl(`${redirectUri}?code=c&state=now`, signIn)).toBe('/api/sso/callback?code=c&state=now')
        expect(ssoCallbackOfAppUrl(`${redirectUri}?error=server_error&state=now`, signIn))
            .toBe('/api/sso/callback?error=server_error&state=now')
    })

    test('is left alone when it is of an earlier sign in or of none', () => {
        const others = [
            `${redirectUri}?code=c&state=before`,
            `${redirectUri}?x`,
            `${redirectUri}/more?state=now`,
            'https://omega.example.no/news?state=now',
        ]
        others.forEach(url => expect(ssoCallbackOfAppUrl(url, signIn)).toBeNull())
    })
})
