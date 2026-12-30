import { addressOfRoute, addressesOfRoutes } from '@/lib/routes/routes'
import { Site } from '@/lib/sites/site'
import { beforeAll, describe, expect, test } from '@jest/globals'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

/*
 * Every top-level folder of a site's addresses is a part with its own routes.ts, the site's top is one more, and so is
 * a page kit wherever it is mounted. Folders in parentheses are seen through. Every page takes its route, and so does
 * every layout built with serverLayout.
 */

/** What takes no route, and why. A page of a kit is named by the file of the kit. */
const withoutRoute = new Map([
    ['(omegaweb)/lockers/[id]/page.tsx', 'shows a view of its own for an id that is no number'],
    ['(revue)/revue/[year]/layout.tsx', 'keeps the plain theme for what is no year'],
    ['_pageKits/auth/pages/LogoutPage.tsx', 'is not built with serverPage'],
    ['_pageKits/mailServer/pages/MailServerFrontpage.tsx', 'is not built with serverPage, and only sends the visitor on'],
])

const appDir = resolve(process.cwd(), 'src/app')
const files = readdirSync(appDir, { recursive: true, encoding: 'utf8' }).filter(file => file.startsWith('('))
const pageFiles = files.filter(file => /(^|\/)page\.tsx$/.test(file))
const layoutFiles = files.filter(file => /(^|\/)layout\.tsx$/.test(file) && sourceOf(file).includes('serverLayout('))
const routesFiles = files.filter(file => /(^|\/)routes\.ts$/.test(file))

/** What each routes.ts exports of parts, by name. A page names its route by it. */
const partsOfFile = new Map<string, [name: string, part: unknown][]>()

beforeAll(async () => {
    for (const file of routesFiles) {
        const exported: unknown = await import(resolve(appDir, file))
        partsOfFile.set(file, membersOf(exported).filter(([, value]) => addressesOfRoutes(value) !== null))
    }
})

test('every routes.ts gives one part, by a name no other has', () => {
    expect(routesFiles.filter(file => partsOfFile.get(file)?.length !== 1)).toEqual([])
    const names = Array.from(partsOfFile.values()).flatMap(parts => parts.map(([name]) => name))
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([])
})

test('the pages are found', () => {
    expect(pageFiles.length).toBeGreaterThan(150)
    expect(layoutFiles.length).toBeGreaterThan(5)
})

test('what is listed as without a route has none', () => {
    expect(Array.from(withoutRoute.keys()).filter(file => namesRoute(sourceOf(file)))).toEqual([])
})

test('a routes.ts stands at the top of a site, in a top-level folder of it, or where a page kit is mounted', () => {
    const isTopFolder = (file: string) => depthInSite(dirname(file)) === 1
    expect(routesFiles.filter(file => !isMountOfKit(file) && !isSiteTop(file) && !isTopFolder(file))).toEqual([])
})

test('every page belongs to a part', () => {
    expect(pageFiles.filter(file => {
        const owner = routesFileOf(file)
        return owner === null || (isSiteTop(owner) && depthInSite(dirname(file)) > 0)
    })).toEqual([])
})

describe.each(routesFiles)('%s', routesFile => {
    const pagesOfPart = pageFiles.filter(file => routesFileOf(file) === routesFile)

    test('declares the pages in its folder, each once', () => {
        expect(addressesOfRoutes(partOf(routesFile))?.toSorted())
            .toEqual(pagesOfPart.map(file => addressOf(dirname(file))).toSorted())
    })

    test('has pages and layouts that each take their own route', () => {
        const takers = [...pagesOfPart, ...layoutFiles.filter(file => routesFileOf(file) === routesFile)]
            .filter(file => !withoutRoute.has(fileNamingRoute(file)))
        expect(takers.map(file => ({ file, route: routeTakenBy(file, routesFile) })))
            .toEqual(takers.map(file => ({ file, route: addressServedBy(file) })))
    })
})

/** The address of a folder, its data in brackets. */
function addressOf(folder: string) {
    return `/${folder.split('/').filter(name => !name.startsWith('(')).join('/')}`
}

/** The address a page or a layout stands at. The layout of a whole site stands above the folder of its address. */
function addressServedBy(file: string) {
    return isSiteTop(file) ? addressesOfRoutes(partOf(`${dirname(file)}/routes.ts`))?.at(0) : addressOf(dirname(file))
}

function depthInSite(folder: string) {
    const address = addressOf(folder)
    return Site.ofPath(address).pathOn(address).split('/').filter(name => name !== '').length
}

function isSiteTop(file: string) {
    return !dirname(file).includes('/')
}

function isMountOfKit(routesFile: string) {
    return /from '@\/pageKits\/\w+\/(?:kit|routes)'/.test(sourceOf(routesFile))
}

/** The nearest routes.ts above a page or a layout. */
function routesFileOf(servedFile: string): string | null {
    return routesFiles
        .filter(file => servedFile.startsWith(`${dirname(file)}/`))
        .toSorted((one, other) => other.length - one.length)
        .at(0) ?? null
}

/**
 * The address of the route a page or a layout is given, read from its source: `route: fooRoutes.bar`, or, for a page of a
 * kit, `route: 'bar'` where the kit declares it. `route: fooRoutes(config).bar` is a page of a kit not made with PageKit.
 * What is written in any other way is told as such, and is no address.
 */
function routeTakenBy(file: string, routesFile: string): string {
    const naming = fileNamingRoute(file)
    const source = sourceOf(naming)
    if (!namesRoute(source)) return 'takes no route'
    if (naming === file) {
        const [, part, members] = /\broute: (\w+)\.(\w+(?:\.\w+)*),?\n/.exec(source) ?? []
        return part ? addressOfMember(partNamed(part), members) : 'takes a route this test cannot read'
    }
    const [, members] = /\broute: (?:'|\w+\(config\)\.)(\w+(?:\.\w+)*)'?,?\n/.exec(source) ?? []
    if (!members) return 'takes a route this test cannot read'
    if (!importsOf(file).some(({ from }) => from === `${dirname(routesFile)}/config`)) {
        return `not the config of this mount, ${dirname(routesFile)}/config`
    }
    return addressOfMember(partOf(routesFile), members)
}

/** The file a page's route is written in: that of the kit for a page of one, and else its own. */
function fileNamingRoute(file: string) {
    const [, kitPage] = /from '@\/pageKits\/(\w+\/pages\/\w+)'/.exec(sourceOf(file)) ?? []
    return kitPage ? `_pageKits/${kitPage}.tsx` : file
}

/** What a file imports by name, and from where in the folder of the app: the same for `@/app/…` and a relative path. */
function importsOf(file: string) {
    return Array.from(sourceOf(file).matchAll(/^import (?:type )?\{([^}]*)\} from '([^']+)'/gm), ([, names, from]) => ({
        names: names.split(',').map(name => name.trim()),
        from: from.startsWith('.')
            ? join(dirname(file), from)
            : from.replace(/^@\/app\//, '').replace(/^@\/pageKits\//, '_pageKits/'),
    }))
}

function namesRoute(source: string) {
    return /\broute\s*[:,]/.test(source)
}

function partOf(routesFile: string): unknown {
    return partsOfFile.get(routesFile)?.at(0)?.[1]
}

function partNamed(name: string): unknown {
    return Array.from(partsOfFile.values()).flat().find(([exported]) => exported === name)?.[1]
}

/** The address of the page with a name in a part, such as `event.attendance`. */
function addressOfMember(part: unknown, name: string) {
    return addressOfRoute(memberOf(part, name.split('.'))) ?? 'no such route'
}

function memberOf(part: unknown, members: string[]): unknown {
    return members.reduce<unknown>((held, member) => (
        (typeof held === 'object' && held !== null) || typeof held === 'function' ? Reflect.get(held, member) : undefined
    ), part)
}

function membersOf(exported: unknown): [string, unknown][] {
    return typeof exported === 'object' && exported !== null ? Object.entries(exported) : []
}

function sourceOf(file: string) {
    return readFileSync(resolve(appDir, file), 'utf8')
}
