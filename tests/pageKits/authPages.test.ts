import { authPagePaths } from '@/pageKits/auth/paths'
import { afterLoginHref, afterLogoutHref, signInHref, termsHrefs } from '@/pageKits/auth/flowHrefs'
import { authLinks, secondLoginCallbackUrl, secondLoginHref } from '@/pageKits/auth/links'
import { omegaAuthPages } from '@/app/(omegaweb)/(auth)/config'
import { careersAuthPages } from '@/app/(careers)/career/(auth)/config'
import { revueAuthPages } from '@/app/(revue)/revue/(static-theme)/(auth)/config'
import { omegaAuthRoutes } from '@/app/(omegaweb)/(auth)/routes'
import { careersAuthRoutes } from '@/app/(careers)/career/(auth)/routes'
import { appHref } from '@/lib/sites/href'
import { Site } from '@/lib/sites/site'
import { describe, expect, test } from '@jest/globals'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const appDir = resolve(process.cwd(), 'src/app')

/** Every `(auth)` route group under src/app: the mounts of the kit. */
function authMounts(dir = appDir): string[] {
    return readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory()).flatMap(entry => {
        const path = join(dir, entry.name)
        return entry.name === '(auth)' ? [path] : authMounts(path)
    })
}

/** The folders of a mount holding a page.tsx, which are the pages the router serves under it. */
function routeFolders(mount: string): string[] {
    return readdirSync(mount, { withFileTypes: true })
        .filter(entry => entry.isDirectory() && existsSync(join(mount, entry.name, 'page.tsx')))
        .map(entry => `/${entry.name}`)
        .sort()
}

describe('the auth page kit', () => {
    const pagePaths = Object.values(authPagePaths).sort()

    test('is mounted once per site, with exactly the pages authPagePaths names', () => {
        const mounts = authMounts()
        expect(mounts).toHaveLength(Site.all.length)
        mounts.forEach(mount => expect(routeFolders(mount)).toEqual(pagePaths))
    })

    test('links every page at its path under the site\'s root, and the login to the start of the SSO', () => {
        const onOmega = authLinks(omegaAuthPages)
        const onCareers = authLinks(careersAuthPages)
        expect(onOmega.loginForm()).toBe('/login')
        expect(onCareers.loginForm({ callbackUrl: appHref('/career/job-ads') }))
            .toBe('/career/login?callbackUrl=%2Fcareer%2Fjob-ads')
        // Signing in is the start route of the domain the visitor is on, landing on the callback or
        // the site's after-login page.
        expect(onOmega.login()).toBe('/api/sso/start?callbackUrl=%2Fusers%2Fme')
        expect(onCareers.login()).toBe('/api/sso/start?callbackUrl=%2Fcareer')
        expect(onCareers.login({ callbackUrl: appHref('/career/job-ads') }))
            .toBe('/api/sso/start?callbackUrl=%2Fcareer%2Fjob-ads')
        expect(onCareers.logout()).toBe('/career/logout')
        expect(onOmega.verifyEmail('abc')).toBe('/verify-email?token=abc')
        expect(onCareers.terms()).toBe('/career/terms')
        expect(onCareers.afterLogin()).toBe('/career')
    })

    test('links its pages through its routes, and has hrefs for where the flow goes beside them', () => {
        const page = appHref('/career/job-ads')
        expect(careersAuthRoutes.loginForm.query({ callbackUrl: page, destination: page }).href)
            .toBe(authLinks(careersAuthPages).loginForm({ callbackUrl: page, destination: page }))
        expect(omegaAuthRoutes.verifyEmail.query({ token: 'a+b' }).href).toBe(authLinks(omegaAuthPages).verifyEmail('a+b'))
        expect(careersAuthRoutes.logout.href).toBe('/career/logout')

        expect(signInHref(omegaAuthPages)).toBe('/api/sso/start?callbackUrl=%2Fusers%2Fme')
        expect(signInHref(careersAuthPages, { callbackUrl: page })).toBe('/api/sso/start?callbackUrl=%2Fcareer%2Fjob-ads')
        for (const pages of [omegaAuthPages, careersAuthPages, revueAuthPages]) {
            const links = authLinks(pages)
            expect([afterLoginHref(pages), afterLogoutHref(pages), termsHrefs[pages.mount.site]])
                .toEqual([links.afterLogin(), links.afterLogout(), links.terms()])
        }
    })

    test('takes the page the visitor was going to along to the login form and on to the site\'s second login', () => {
        const page = appHref('/career/job-ads')
        const authorize = appHref('/api/oidc/authorize?state=abc')
        expect(authLinks(careersAuthPages).loginForm({ callbackUrl: authorize, destination: page }))
            .toBe('/career/login?callbackUrl=%2Fapi%2Foidc%2Fauthorize%3Fstate%3Dabc&destination=%2Fcareer%2Fjob-ads')
        expect(secondLoginHref(careersAuthPages.config.secondLogin, { callbackUrl: page }))
            .toBe('/career/company-login?callbackUrl=%2Fcareer%2Fjob-ads')
        expect(secondLoginHref(careersAuthPages.config.secondLogin)).toBe('/career/company-login')
        expect(omegaAuthPages.config.secondLogin).toBeNull()
    })

    test('has the switch carry the destination, or else the form\'s own callback', () => {
        const authorize = '/api/oidc/authorize?state=abc'
        expect(secondLoginCallbackUrl({ callbackUrl: authorize, destination: '/career/job-ads' })).toBe('/career/job-ads')
        // On the auth domain itself the form is reached without the authorize endpoint and its callback is the page.
        expect(secondLoginCallbackUrl({ callbackUrl: '/career/job-ads' })).toBe('/career/job-ads')
        // Without a usable destination the authorization is carried, which the company login refuses.
        expect(secondLoginCallbackUrl({ callbackUrl: authorize, destination: 'https://evil.example' })).toBe(authorize)
        expect(secondLoginCallbackUrl({})).toBeNull()
    })

    test('says in its page factories which pages are served on the auth domain, never in a mount', () => {
        const kitPagesDir = join(appDir, '_pageKits/auth/pages')
        const onAuthDomain = readdirSync(kitPagesDir)
            .filter(file => readFileSync(join(kitPagesDir, file), 'utf8').includes('servedOn: \'auth-domain\''))
            .sort()
        // Every page but the logout, which clears the cookie of the domain the visitor is on.
        expect(onAuthDomain).toEqual(readdirSync(kitPagesDir).filter(file => file !== 'LogoutPage.tsx').sort())

        const mountPages = authMounts().flatMap(mount => routeFolders(mount).map(folder => join(mount, folder, 'page.tsx')))
        mountPages.forEach(page => expect(readFileSync(page, 'utf8')).not.toContain('servedOn'))
    })

    test('shares the auth domain with the pages of the company login, each of which says so', () => {
        const companyAuth = join(appDir, '(careers)/career/(company-auth)')
        const pages = routeFolders(companyAuth)
        expect(pages).toEqual(['/company-forgot-password', '/company-login', '/company-password', '/company-verify-email'])
        pages.forEach(page => {
            expect(readFileSync(join(companyAuth, page, 'page.tsx'), 'utf8')).toContain('servedOn: \'auth-domain\'')
        })
    })
})
