import type { SiteApp } from '@/lib/sites/domainConfig'
import type { SiteDeclaration } from '@/lib/sites/siteDeclaration'
import type { CapacitorConfig } from '@capacitor/cli'

const webDirectory = 'native/web'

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
        [`${webDirectory}/index.html`]: startPage(shell),
        'native/ios/App/Site.xcconfig': xcconfig(shell),
        'native/ios/App/App/Assets.xcassets/Background.colorset/Contents.json': toJson(colorSet(shell)),
    }
}

function capacitorConfig({ app, declaration, origin }: Shell): CapacitorConfig {
    return {
        appId: app.id,
        appName: declaration.shortName,
        webDir: webDirectory,
        backgroundColor: declaration.background,
        ios: { path: 'native/ios' },
        android: { path: 'native/android' },
        server: {
            url: origin,
            cleartext: origin.startsWith('http:'),
        },
        plugins: {
            SystemBars: {
                style: isDark(declaration.background) ? 'DARK' : 'LIGHT',
                initialViewportFitValueHint: 'cover',
            },
        },
    }
}

/** Capacitor does not run without a start page of the app's own, which is never shown, since the app loads the site. */
function startPage({ declaration }: Shell): string {
    return `<!DOCTYPE html><title>${declaration.shortName}</title>\n`
}

function xcconfig({ app, declaration }: Shell): string {
    return [
        `PRODUCT_BUNDLE_IDENTIFIER = ${app.id}`,
        `APP_DISPLAY_NAME = ${declaration.shortName}`,
        ...(app.appleTeamId ? [`DEVELOPMENT_TEAM = ${app.appleTeamId}`] : []),
        '',
    ].join('\n')
}

function colorSet({ declaration }: Shell) {
    const [red, green, blue] = channels(declaration.background).map(channel => (channel / 255).toFixed(3))
    return {
        colors: [{ idiom: 'universal', color: { 'color-space': 'srgb', components: { red, green, blue, alpha: '1.000' } } }],
        info: { author: 'xcode', version: 1 },
    }
}

function isDark(color: string): boolean {
    const [red, green, blue] = channels(color)
    return red * 0.299 + green * 0.587 + blue * 0.114 < 128
}

function channels(color: string): number[] {
    return [1, 3, 5].map(start => parseInt(color.slice(start, start + 2), 16))
}

function toJson(value: object): string {
    return `${JSON.stringify(value, null, 4)}\n`
}
