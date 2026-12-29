import { addressOfRoute, addressesOfRoutes } from '@/lib/routes/routes'
import { Site } from '@/lib/sites/site'
import { beforeAll, describe, expect, test } from '@jest/globals'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

/*
 * Every top-level folder of a site's addresses is a part with its own routes.ts, the site's top is one more, and so is
 * a page kit wherever it is mounted. Folders in parentheses are seen through.
 */

const appDir = resolve(process.cwd(), 'src/app')
const files = readdirSync(appDir, { recursive: true, encoding: 'utf8' }).filter(file => file.startsWith('('))
const pageFiles = files.filter(file => /(^|\/)page\.tsx$/.test(file))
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

    // A part is moved to its routes as a whole.
    test('has pages that each take their own route, or none that take any', () => {
        const taken = pagesOfPart.map(file => ({ file, route: routeTakenBy(file, routesFile) }))
        if (taken.every(({ route }) => route === null)) return
        expect(taken).toEqual(pagesOfPart.map(file => ({ file, route: addressOf(dirname(file)) })))
    })
})

/** The address of a folder, its data in brackets. */
function addressOf(folder: string) {
    return `/${folder.split('/').filter(name => !name.startsWith('(')).join('/')}`
}

function depthInSite(folder: string) {
    const address = addressOf(folder)
    return Site.ofPath(address).pathOn(address).split('/').filter(name => name !== '').length
}

function isSiteTop(routesFile: string) {
    return !dirname(routesFile).includes('/')
}

function isMountOfKit(routesFile: string) {
    return /from '@\/pageKits\/\w+\/routes'/.test(sourceOf(routesFile))
}

/** The nearest routes.ts above a page. */
function routesFileOf(pageFile: string): string | null {
    return routesFiles
        .filter(file => pageFile.startsWith(`${dirname(file)}/`))
        .toSorted((one, other) => other.length - one.length)
        .at(0) ?? null
}

/**
 * The address of the route a page is given, read from its source: `route: fooRoutes.bar`, or, for a page of a kit,
 * `route: fooRoutes(config).bar` where the kit makes it, with the config of the mount.
 */
function routeTakenBy(pageFile: string, routesFile: string): string | null {
    const source = sourceOf(pageFile)
    const [, own] = /\broute: (\w+(?:\.\w+)+)/.exec(source) ?? []
    if (own) {
        const [name, ...members] = own.split('.')
        return addressOfRoute(memberOf(partNamed(name), members))
    }
    const [, kitPage] = /from '@\/pageKits\/(\w+\/pages\/\w+)'/.exec(source) ?? []
    if (!kitPage) return null
    const [, ofKit] = /\broute: \w+\(config\)\.(\w+(?:\.\w+)*)/.exec(sourceOf(`_pageKits/${kitPage}.tsx`)) ?? []
    if (!ofKit) return null
    if (!source.includes(`from '@/app/${dirname(routesFile)}/config'`)) return 'the config of another mount'
    return addressOfRoute(memberOf(partOf(routesFile), ofKit.split('.')))
}

function partOf(routesFile: string): unknown {
    return partsOfFile.get(routesFile)?.at(0)?.[1]
}

function partNamed(name: string): unknown {
    return Array.from(partsOfFile.values()).flat().find(([exported]) => exported === name)?.[1]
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
