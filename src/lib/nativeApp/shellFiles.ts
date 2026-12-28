import { APP_USER_AGENT } from './userAgent'
import { hexToRgb, moreReadableText } from '@/lib/colors'
import { z } from 'zod'
import type { SiteApp } from '@/lib/sites/domainConfig'
import type { SiteDeclaration } from '@/lib/sites/siteDeclaration'
import type { CapacitorConfig } from '@capacitor/cli'

const pluginListSchema = z.array(z.object({ pkg: z.string(), classpath: z.string() }))

const webDirectory = 'native/web'
const offlinePage = 'index.html'

type Shell = {
    app: SiteApp,
    declaration: SiteDeclaration,
    /** Where the app loads the site from. */
    origin: string,
}

/**
 * The files that make the native projects one site's app, by their paths from the root of the repo.
 * `cap sync` copies the first two into both projects, and the rest is what it does not write itself.
 */
export function shellFiles(shell: Shell): Record<string, string> {
    return {
        'capacitor.config.json': toJson(capacitorConfig(shell)),
        [`${webDirectory}/${offlinePage}`]: offlineHtml(shell),
        'native/ios/App/Site.xcconfig': xcconfig(shell),
        'native/ios/App/App/Assets.xcassets/Background.colorset/Contents.json': toJson(colorSet(shell)),
    }
}

/** The list `cap sync` writes of the plugins Android loads, without one of them. */
export function withoutPlugin(pluginList: string, packageName: string): string {
    return toJson(pluginListSchema.parse(JSON.parse(pluginList)).filter(({ pkg }) => pkg !== packageName))
}

function capacitorConfig({ app, declaration, origin }: Shell): CapacitorConfig {
    return {
        appId: app.id,
        appName: declaration.shortName,
        webDir: webDirectory,
        backgroundColor: declaration.background,
        appendUserAgent: APP_USER_AGENT,
        ios: { path: 'native/ios' },
        android: { path: 'native/android' },
        server: {
            url: origin,
            cleartext: origin.startsWith('http:'),
            errorPath: offlinePage,
        },
        plugins: {
            SystemBars: {
                style: isDark(declaration.background) ? 'DARK' : 'LIGHT',
                initialViewportFitValueHint: 'cover',
            },
            // Shown while the app is open too, which neither platform does by itself.
            PushNotifications: { presentationOptions: ['banner', 'list', 'sound'] },
        },
    }
}

/** The one page the app holds itself, shown when the phone does not reach the site. */
function offlineHtml({ declaration: { shortName, background }, origin }: Shell): string {
    return `<!DOCTYPE html>
<html lang="nb">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${shortName}</title>
<style>
body {
    min-height: 100dvh; margin: 0; display: grid; place-content: center; justify-items: center; gap: 1rem;
    text-align: center; font: 1.1rem system-ui, sans-serif;
    background: ${background}; color: ${isDark(background) ? '#fff' : '#111'};
}
p { margin: 0 2rem; }
a { padding: .75rem 1.5rem; border: 1px solid; border-radius: .5rem; color: inherit; text-decoration: none; }
</style>
</head>
<body>
<p>Får ikke kontakt med ${shortName}. Sjekk at du er på nett.</p>
<a href="${origin}" onclick="location.replace(this.href); return false">Prøv igjen</a>
</body>
</html>
`
}

function xcconfig({ app, declaration, origin }: Shell): string {
    return [
        `PRODUCT_BUNDLE_IDENTIFIER = ${app.id}`,
        `APP_DISPLAY_NAME = ${declaration.shortName}`,
        ...(app.appleTeamId ? [`DEVELOPMENT_TEAM = ${app.appleTeamId}`] : []),
        ...(app.appleTeamId && origin.startsWith('https:') ? entitlementSettings(origin) : []),
        '',
    ].join('\n')
}

/**
 * App.entitlements lets the app open the domain's links and get push notifications. Apple wants a team for both, and
 * a domain that can vouch for the app for the first, see appleAppSiteAssociation.
 */
function entitlementSettings(origin: string): string[] {
    return [
        `APP_HOST = ${new URL(origin).hostname}`,
        'CODE_SIGN_ENTITLEMENTS = App/App.entitlements',
    ]
}

function colorSet({ declaration }: Shell) {
    const [red, green, blue] = hexToRgb(declaration.background).map(channel => (channel / 255).toFixed(3))
    return {
        colors: [{ idiom: 'universal', color: { 'color-space': 'srgb', components: { red, green, blue, alpha: '1.000' } } }],
        info: { author: 'xcode', version: 1 },
    }
}

function isDark(color: string): boolean {
    return moreReadableText([color], '#ffffff', '#000000') === '#ffffff'
}

function toJson(value: object): string {
    return `${JSON.stringify(value, null, 4)}\n`
}
