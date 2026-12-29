import { pageOfOpenedLink, pageOfPush } from '@/lib/nativeApp/openedLink'
import { DomainContext } from '@/lib/sites/context'
import { DomainConfig } from '@/lib/sites/domainConfig'
import { appleAppSiteAssociation } from '@/lib/sites/appAssociation'
import { testDomainConfig } from 'tests/testDomains'
import { afterAll, beforeAll, describe, expect, test } from '@jest/globals'
import { readFileSync } from 'node:fs'

describe('the links that open a site\'s app', () => {
    const origin = 'https://omega.example.no'

    test('lead to their page of the site', () => {
        expect(pageOfOpenedLink(`${origin}/events/12?tab=list#top`, origin)).toBe(`${origin}/events/12?tab=list#top`)
        expect(pageOfOpenedLink(origin, origin)).toBe(`${origin}/`)
    })

    test('lead nowhere when they are not to a page of it', () => {
        const others = [
            'https://other.example.no/events',
            'https://omega.example.no.evil.example/events',
            'http://omega.example.no/events',
            'no.example.omega:/api/sso/callback?code=c&state=s',
            `${origin}/api/oidc/authorize?client_id=omega.example.no`,
            `${origin}/events/../api/oidc/authorize`,
            `${origin}/%61pi/oidc/authorize`,
            `${origin}//api/oidc/authorize`,
            `${origin}//evil.example/x`,
            `${origin}/\\\\evil.example`,
            `${origin}/%`,
            `blob:${origin}/events`,
            'no address',
        ]
        others.forEach(link => expect(pageOfOpenedLink(link, origin)).toBeNull())
    })

    test('are the same on Android as on iOS', () => {
        const paths = [
            '/', '/a', '/ap', '/api', '/apis', '/articles/1', '/application', '/s', '/st', '/sto', '/stor', '/store',
            '/stores', '/shop/4', '/statutes', '/events/12', '/career/job-ads', '/users/me/api/x', '/ære',
            '/t', '/te', '/ter', '/term', '/terms/more', '/termsx', '/tickets',
            '/api/', '/api/sso/callback', '/store/image.png', '/terms',
        ]
        const opened = paths.filter(path => path !== '/terms' && !/^\/(api|store)\//.test(path))
        expect(paths.filter(opensOnIos)).toEqual(opened)
        expect(paths.filter(opensOnAndroid)).toEqual(opened)
    })
})

describe('a tapped push notification', () => {
    beforeAll(() => DomainContext.configure(DomainConfig.parse({
        'omega.example.no': { site: 'OMEGAWEB', main: true },
        'career.example.no': { site: 'CAREERS', main: true },
    })))
    afterAll(() => DomainContext.configure(testDomainConfig))

    test('leads to its page, on the domain of the site whose app it is when that serves it', () => {
        expect(tapped('/events/7', 'omega.example.no')).toBe('https://omega.example.no/events/7')
        expect(tapped('/career/job-ads/3', 'career.example.no')).toBe('https://career.example.no/job-ads/3')
        expect(tapped('/events/7', 'career.example.no')).toBe('https://omega.example.no/events/7')
    })

    test('leads nowhere when it names no page of ours, since another app can have made it', () => {
        const others = [
            'https://evil.example/', '//evil.example/', '/\\evil.example/', '/api/oidc/authorize', '/%2Fevil.example', '',
        ]
        others.forEach(path => expect(tapped(path, 'omega.example.no')).toBeNull())
    })

    function tapped(path: string, host: string) {
        return pageOfPush(path, DomainContext.fromBrowser(host, '/'), `https://${host}`)
    }
})

/** Apple goes by the first component that fits the path, whose `*` is any text. */
function opensOnIos(path: string): boolean {
    const components = appleAppSiteAssociation({ id: 'no.example.omega', appleTeamId: 'ABCDE12345' })
        ?.applinks.details[0].components
    const first = components?.find(component => new RegExp(`^${component['/'].replace('*', '.*')}$`).test(path))
    return first !== undefined && !first.exclude
}

/** Android opens a path that any of the filter's paths and patterns fits, whose syntax a RegExp shares. */
function opensOnAndroid(path: string): boolean {
    const manifest = readFileSync('native/android/app/src/main/AndroidManifest.xml', 'utf8')
    const patterns = manifest.match(/android:(?:path|pathAdvancedPattern)="[^"]+"/g) ?? []
    return patterns.some(attribute => new RegExp(`^${attribute.split('"')[1]}$`).test(path))
}
