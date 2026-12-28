import '@ow-server-only'
import { shellFiles, withoutPlugin } from './shellFiles'
import { domainConfigFile, readDomainConfig } from '@/lib/sites/domainConfigFile'
import { Site, siteNameSchema } from '@/lib/sites/site'
import { siteDeclarations } from '@/lib/sites/siteDeclaration'
import logger from '@/lib/logger'
import sharp from 'sharp'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

/** Makes the native projects the app of the site it is given the name of. */
async function main() {
    const siteName = siteNameSchema.safeParse(process.argv[2])
    if (!siteName.success) {
        throw new Error(`Usage: npm run app:configure -- <${siteNameSchema.options.join(' | ')}>`)
    }
    const site = Site.of(siteName.data)
    const config = readDomainConfig()
    const app = config.appOfSite(site)
    const origin = config.mainOriginOfSite(site)
    if (!app || !origin) throw new Error(`${site.name} has no app in ${domainConfigFile()}`)
    const declaration = siteDeclarations[site.name]
    if (!declaration.icon) throw new Error(`${site.name} has no icon in src/lib/sites/siteDeclaration.ts`)

    await writeIcons(declaration.icon, declaration.background)
    for (const [path, content] of Object.entries(shellFiles({ app, declaration, origin }))) await write(path, content)
    execFileSync('npx', ['cap', 'sync'], { stdio: 'inherit' })
    if (!existsSync('native/android/app/google-services.json')) await leaveOutAndroidPush()
    logger.info(`The native projects are ${declaration.shortName} (${app.id}), which loads ${origin}`)
}

/** The plugin closes an app built without Firebase when it is used, so there the pages are to find none. */
async function leaveOutAndroidPush() {
    const path = 'native/android/app/src/main/assets/capacitor.plugins.json'
    await write(path, withoutPlugin(await readFile(path, 'utf8'), '@capacitor/push-notifications'))
    logger.warn('The Android app gets no push notifications, since native/android/app/google-services.json is missing')
}

async function writeIcons(icon: string, background: string) {
    // The App Store refuses an icon with transparency.
    const opaque = sharp(icon).flatten({ background })
    await write(
        'native/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',
        await opaque.clone().resize(1024, 1024).toFormat('png').toBuffer()
    )
    // Android shows the middle 72 of the 108 units of the picture, here 288 of 432 pixels.
    const margin = { top: 72, bottom: 72, left: 72, right: 72, background }
    await write(
        'native/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png',
        await opaque.clone().resize(288, 288)
            .extend(margin)
            .toFormat('png')
            .toBuffer()
    )
}

async function write(path: string, content: string | Buffer) {
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, content)
}

main().catch((error: unknown) => {
    logger.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
})
