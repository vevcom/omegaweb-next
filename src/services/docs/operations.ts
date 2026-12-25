import '@ow-server-only'
import { docsServerUrl, docsTabs } from './constants'
import { docsContract } from './contract'
import { docsNodePathOf, docsPageOfFile } from './docsHref'
import { logDocsFault, pageAddress, readDocsPage } from './docsServer'
import { docsHtml } from './docsHtml'
import { docsList } from './docsList'
import { docsNodeAt, readDocsTree } from './docsTree'
import { docsPathSchema } from './schemas'
import { Smorekopp } from '@/services/error'
import { defineOperation } from '@/services/serviceOperation'
import type { DocsPath } from './types'

export const docsOperations = {
    /** NOT FOUND where the app runs without docs. Asks nothing of the docs server. */
    checkExist: defineOperation(docsContract.checkExist, {
        read: true,
        operation: assertDocs,
    }),
    /** The tree of a tab, and whether it is whole or lacks something that could not be read. */
    readTree: defineOperation(docsContract.readTree, {
        read: true,
        operation: async ({ params }) => {
            const [tab] = docsPathOf([params.tab])
            const { tree, whole } = await readDocsTree(tab)
            return { tree, whole }
        },
    }),
    /** What is at a path under `/docs`. A folder without an `index.md` has no html. */
    read: defineOperation(docsContract.read, {
        read: true,
        operation: async ({ params }) => {
            const { node, unreadPages } = await readNode(docsPathOf(params.path))
            const { page } = node
            if (!page) return { node, html: null }
            const html = await orPageError(page, unreadPages, async () => docsHtml(await readDocsPage(page), page))
            return { node, html }
        },
    }),
    /** The markdown of the page whose file is at the names under `/docs/md`, as the docs server gives it. */
    readMarkdown: defineOperation(docsContract.readMarkdown, {
        read: true,
        operation: async ({ params }) => {
            const page = docsPathOf(docsPageOfFile(params.file))
            const { node, unreadPages } = await readNode(docsNodePathOf(page))
            if (!node.page || pageAddress(node.page) !== pageAddress(page)) throw new Smorekopp('NOT FOUND')
            return orPageError(page, unreadPages, () => readDocsPage(page))
        },
    }),
    /** The list of all pages. A tab that cannot be read is left out, and the list says that it is not whole. */
    readList: defineOperation(docsContract.readList, {
        read: true,
        operation: async ({ params: { origin } }) => {
            assertDocs()
            const readings = await Promise.allSettled(docsTabs.map(tab => readDocsTree(tab)))
            const read = readings.flatMap(reading => (reading.status === 'fulfilled' ? [reading.value] : []))
            if (!read.length) throw new Smorekopp('SERVER ERROR')
            const whole = read.length === docsTabs.length && read.every(reading => reading.whole)
            return docsList(read.map(({ tree }) => tree), { whole, origin })
        },
    }),
} as const

function assertDocs() {
    if (!docsServerUrl()) throw new Smorekopp('NOT FOUND')
}

/** The path of the given names. NOT FOUND where they can be no path, or there are no docs. */
function docsPathOf(names: string[]): DocsPath {
    assertDocs()
    const { success, data: path } = docsPathSchema.safeParse(names)
    if (!success) throw new Smorekopp('NOT FOUND')
    return path
}

/** What the tree has at a path. A SERVER ERROR below a folder that could not be read, since it may be there. */
async function readNode(path: DocsPath) {
    const { tree, unreadFolders, unreadPages } = await readDocsTree(path[0])
    const node = docsNodeAt(tree, path)
    if (node) return { node, unreadPages }
    const mayExist = unreadFolders.some(folder => folder.every((name, depth) => name === path[depth]))
    throw mayExist ? pageError() : new Smorekopp('NOT FOUND')
}

/** What is made of a page, or a SERVER ERROR where that fails. */
async function orPageError<Result>(page: DocsPath, unreadPages: string[], make: () => Promise<Result>): Promise<Result> {
    try {
        return await make()
    } catch (error) {
        const address = pageAddress(page)
        // The tree has logged a page it could not read the title of.
        if (!unreadPages.includes(address)) logDocsFault(address, error)
        throw pageError()
    }
}

function pageError() {
    return new Smorekopp('SERVER ERROR', 'Denne siden kan ikke vises.')
}
