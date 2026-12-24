import '@ow-server-only'
import { docsServerUrl } from './constants'
import { docsContract } from './contract'
import { logDocsFault, pageAddress, readDocsPage } from './docsServer'
import { docsHtml } from './docsHtml'
import { docsNodeAt, readDocsTree } from './docsTree'
import { docsPathSchema } from './schemas'
import { Smorekopp } from '@/services/error'
import { defineOperation } from '@/services/serviceOperation'
import type { DocsPath } from './types'

export const docsOperations = {
    /** NOT FOUND where the app runs without docs. Asks nothing of the docs server. */
    checkExist: defineOperation(docsContract.checkExist, {
        read: true,
        operation: () => {
            if (!docsServerUrl()) throw new Smorekopp('NOT FOUND')
        },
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
            const path = docsPathOf(params.path)
            const { tree, unreadFolders, unreadPages } = await readDocsTree(path[0])
            const node = docsNodeAt(tree, path)
            if (!node) {
                const mayExist = unreadFolders.some(folder => folder.every((name, depth) => name === path[depth]))
                throw mayExist ? pageError() : new Smorekopp('NOT FOUND')
            }
            if (!node.page) return { node, html: null }
            try {
                return { node, html: await docsHtml(await readDocsPage(node.page), node.page) }
            } catch (error) {
                const address = pageAddress(node.page)
                // The tree has logged a page it could not read the title of.
                if (!unreadPages.includes(address)) logDocsFault(address, error)
                throw pageError()
            }
        },
    }),
} as const

/** The path of the given names. NOT FOUND where they can be no path, or there are no docs. */
function docsPathOf(names: string[]): DocsPath {
    const { success, data: path } = docsPathSchema.safeParse(names)
    if (!success || !docsServerUrl()) throw new Smorekopp('NOT FOUND')
    return path
}

function pageError() {
    return new Smorekopp('SERVER ERROR', 'Denne siden kan ikke vises.')
}
