import { GET as appleRoute } from '@/app/.well-known/apple-app-site-association/route'
import { GET as androidRoute } from '@/app/.well-known/assetlinks.json/route'
import { DomainContext } from '@/lib/sites/context'
import { DomainConfig } from '@/lib/sites/domainConfig'
import { testDomainConfig } from 'tests/testDomains'
import { afterAll, beforeAll, describe, expect, test } from '@jest/globals'
import { NextRequest } from 'next/server'

const certificate = Array(32).fill('AB').join(':')

const config = DomainConfig.parse({
    'omega.ntnu.no': {
        site: 'OMEGAWEB',
        main: true,
        app: { id: 'no.example.omega', appleTeamId: 'ABCDE12345', androidCertificates: [certificate] },
    },
    'other.omega.ntnu.no': { site: 'OMEGAWEB' },
    'contactor.no': { site: 'CAREERS', main: true, app: { id: 'no.example.contactor' } },
    'omegarevyen.no': { site: 'REVUE', main: true },
    'login.omega.ntnu.no': { auth: true },
})

const requestTo = (host: string) => new NextRequest(`https://${host}/`, { headers: { host } })

beforeAll(() => DomainContext.configure(config))
afterAll(() => DomainContext.configure(testDomainConfig))

describe('the files that tie a domain to its app', () => {
    test('every domain of the site names the app and who signs it', async () => {
        for (const host of ['omega.ntnu.no', 'other.omega.ntnu.no']) {
            const apple = appleRoute(requestTo(host))
            expect(apple.headers.get('content-type')).toBe('application/json')
            expect(await apple.json()).toEqual({
                applinks: {
                    details: [{
                        appIDs: ['ABCDE12345.no.example.omega'],
                        components: [
                            { '/': '/api/*', exclude: true },
                            { '/': '/store/*', exclude: true },
                            { '/': '/terms', exclude: true },
                            { '/': '*' },
                        ],
                    }],
                },
            })
            const android = androidRoute(requestTo(host))
            expect(await android.json()).toEqual([{
                relation: ['delegate_permission/common.handle_all_urls'],
                target: {
                    namespace: 'android_app',
                    package_name: 'no.example.omega',
                    sha256_cert_fingerprints: [certificate],
                },
            }])
        }
    })

    test.each([
        ['an app whose signers are not named', 'contactor.no'],
        ['a site with no app', 'omegarevyen.no'],
        ['the auth domain', 'login.omega.ntnu.no'],
    ])('%s has neither', (_, host) => {
        expect(appleRoute(requestTo(host)).status).toBe(404)
        expect(androidRoute(requestTo(host)).status).toBe(404)
    })
})
