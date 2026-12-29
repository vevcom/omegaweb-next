import '@ow-server-only'
import { docsMaxDepth, docsTabTitles, docsTreeTimeoutMs } from './constants'
import { docsLib } from './lib'
import { docsLinks, docsTitle } from './docsHtml'
import { folderAddress, logDocsFault, pageAddress, readDocsFolder, readDocsPage } from './docsServer'
import { docsNamePattern } from './schemas'
import { Smorekopp } from '@/services/error'
import { cache } from 'react'
import type { DocsTab } from './constants'
import type { DocsNode, DocsPath } from './types'

/** One reading of a tab: when it must be done, and what it has not read so far. */
type Reading = {
    deadline: AbortSignal,
    /** The folders that could not be listed. */
    unreadFolders: DocsPath[],
    /** The addresses of the pages that could not be read. */
    unreadPages: string[],
    /** Whether folders were left out for being too deep. */
    cut: boolean,
}

/** What the tree takes from a page. */
type Head = {
    title: string,
    /** Where an `index.md` links to. Any other page has none here, since they order nothing and take a parse of it all. */
    links: string[],
}

const byTitle = new Intl.Collator('nb', { numeric: true })

/**
 * A tab with all below it, whether that is the whole of it, and what could not be read. A folder's children are in the
 * order its `index.md` links to them, and those it does not link to come after, by title. Fails only where the tab itself
 * cannot be listed. The layout and the page of a request share one reading.
 */
export const readDocsTree = cache(async (tab: DocsTab) => {
    const reading: Reading = {
        deadline: AbortSignal.timeout(docsTreeTimeoutMs),
        unreadFolders: [],
        unreadPages: [],
        cut: false,
    }
    try {
        const tree = await readFolder([tab], docsTabTitles[tab], reading)
        const { unreadFolders, unreadPages, cut } = reading
        return { tree, whole: !unreadFolders.length && !unreadPages.length && !cut, unreadFolders, unreadPages }
    } catch (error) {
        logDocsFault(folderAddress([tab]), error)
        throw new Smorekopp('SERVER ERROR', 'Dokumentasjonen kan ikke leses akkurat nå.')
    }
})

export function docsNodeAt(tree: DocsNode, path: DocsPath): DocsNode | undefined {
    const [, ...names] = path
    return names.reduce<DocsNode | undefined>(
        (node, name) => node?.children.find(child => child.path.at(-1) === name),
        tree,
    )
}

async function readFolder(path: DocsPath, name: string, reading: Reading): Promise<DocsNode> {
    const entries = await readDocsFolder(path, reading.deadline)
    // What is not named by the rules has no address, so it is no part of the tree.
    const folders = entries
        .filter(entry => entry.type === 'directory' && docsNamePattern.test(entry.name))
        .map(entry => entry.name)
    const pages = entries
        .filter(entry => entry.type === 'file' && entry.name.endsWith('.md'))
        .map(entry => entry.name.slice(0, -'.md'.length))
        .filter(page => docsNamePattern.test(page))
    const index: DocsPath | null = pages.includes('index') ? [...path, 'index'] : null

    const tooDeep = path.length > docsMaxDepth
    if (tooDeep && folders.length) {
        logDocsFault(folderAddress(path), `its folders are more than ${docsMaxDepth} deep`)
        reading.cut = true
    }

    const [{ title, links }, subfolders, subpages] = await Promise.all([
        index ? readHead(index, name, reading) : Promise.resolve<Head>({ title: name, links: [] }),
        Promise.all(tooDeep ? [] : folders.map(folder => readSubfolder([...path, folder], folder, reading))),
        Promise.all(pages.filter(page => page !== 'index').map(page => readPage([...path, page], page, reading))),
    ])
    const placeOf = (child: DocsNode) => {
        const place = links.indexOf(docsLib.docsHref(child.path))
        return place < 0 ? links.length : place
    }
    const children = [...subfolders.flat(), ...subpages].toSorted((one, other) => (
        placeOf(one) - placeOf(other) || byTitle.compare(one.title, other.title)
    ))
    return { title, path, page: index, children }
}

/** The folder, or nothing where it cannot be listed. */
async function readSubfolder(path: DocsPath, name: string, reading: Reading): Promise<DocsNode[]> {
    try {
        return [await readFolder(path, name, reading)]
    } catch (error) {
        logDocsFault(folderAddress(path), error)
        reading.unreadFolders.push(path)
        return []
    }
}

async function readPage(path: DocsPath, name: string, reading: Reading): Promise<DocsNode> {
    const { title } = await readHead(path, name, reading)
    return { title, path, page: path, children: [] }
}

/** The head of a page, whose title is the given name where it cannot be read. */
async function readHead(page: DocsPath, name: string, reading: Reading): Promise<Head> {
    try {
        const markdown = await readDocsPage(page, reading.deadline)
        const title = docsTitle(markdown)
        if (!title) logDocsFault(pageAddress(page), 'the page does not start with a "# " heading')
        return { title: title || name, links: page.at(-1) === 'index' ? readLinks(markdown, page) : [] }
    } catch (error) {
        logDocsFault(pageAddress(page), error)
        reading.unreadPages.push(pageAddress(page))
        return { title: name, links: [] }
    }
}

/** The links of an `index.md`, or none where they cannot be read, which leaves its folder ordered by title. */
function readLinks(markdown: string, page: DocsPath): string[] {
    try {
        return docsLinks(markdown, page)
    } catch (error) {
        logDocsFault(pageAddress(page), new Error('its links cannot be read', { cause: error }))
        return []
    }
}
