import { shellFiles, withoutPlugin } from '@/lib/nativeApp/shellFiles'
import { APP_USER_AGENT } from '@/lib/nativeApp/userAgent'
import { siteDeclarations } from '@/lib/sites/siteDeclaration'
import { describe, expect, test } from '@jest/globals'

const app = { id: 'no.example.omega', appleTeamId: 'ABCDE12345' }
const declaration = { shortName: 'Sct. Omega', background: '#131318', icon: null }

describe('the files of a site\'s app', () => {
    test('name the site in every place the native projects read it from', () => {
        const files = shellFiles({ app, declaration, origin: 'https://omega.example.no' })
        expect(JSON.parse(files['capacitor.config.json'])).toMatchObject({
            appId: 'no.example.omega',
            appName: 'Sct. Omega',
            backgroundColor: '#131318',
            appendUserAgent: APP_USER_AGENT,
            server: { url: 'https://omega.example.no', cleartext: false },
            plugins: { SystemBars: { style: 'DARK' } },
        })
        expect(files['native/ios/App/Site.xcconfig']).toBe([
            'PRODUCT_BUNDLE_IDENTIFIER = no.example.omega',
            'APP_DISPLAY_NAME = Sct. Omega',
            'DEVELOPMENT_TEAM = ABCDE12345',
            'APP_HOST = omega.example.no',
            'CODE_SIGN_ENTITLEMENTS = App/App.entitlements',
            '',
        ].join('\n'))
    })

    test.each([
        ['a site on http', { app, origin: 'http://omegaweb.localhost:3000' }],
        ['an app with no Apple team', { app: { id: app.id }, origin: 'https://omega.example.no' }],
    ])('%s, whose links iOS cannot open in the app, does not ask for them', (_, site) => {
        expect(shellFiles({ ...site, declaration })['native/ios/App/Site.xcconfig']).not.toContain('ENTITLEMENTS')
    })

    test('the page shown without a connection is where Capacitor is told it is, and leads back to the site', () => {
        const files = shellFiles({ app, declaration, origin: 'https://omega.example.no' })
        expect(JSON.parse(files['capacitor.config.json']))
            .toMatchObject({ webDir: 'native/web', server: { errorPath: 'index.html' } })
        expect(files['native/web/index.html']).toContain('<a href="https://omega.example.no"')
    })

    test('a light site has dark text in the phone\'s bars, and http is let through for a development host alone', () => {
        const files = shellFiles({
            app,
            declaration: { ...declaration, background: '#ffffff' },
            origin: 'http://omegaweb.localhost:3000',
        })
        expect(JSON.parse(files['capacitor.config.json'])).toMatchObject({
            server: { cleartext: true },
            plugins: { SystemBars: { style: 'LIGHT' } },
        })
    })

    test('a plugin left out of the Android app is gone from the list it loads them by, and the others stay', () => {
        const [kept, push] = ['app', 'push-notifications'].map(name => ({ pkg: `@capacitor/${name}`, classpath: name }))
        expect(JSON.parse(withoutPlugin(JSON.stringify([kept, push]), push.pkg))).toEqual([kept])
    })

    // Xcode's settings, the Android manifest and Capacitor take them without escaping.
    test.each(Object.entries(siteDeclarations))('what %s declares goes into the native projects as it is', (_, site) => {
        expect(site.shortName).toMatch(/^[a-zæøå0-9]+([ .-]+[a-zæøå0-9]+)*$/i)
        expect(site.background).toMatch(/^#[0-9a-f]{6}$/)
    })
})
