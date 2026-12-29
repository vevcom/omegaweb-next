import { docsRoutes } from '@/app/(omegaweb)/docs/routes'
import { appHref } from '@/lib/sites/href'
import type { DocsNode, DocsPath } from './types'
import type { AppHref } from '@/lib/sites/href'

export const docsLib = {
    href,
    markdownHref,
    pageOfFile,
    nodePathOf,
    nodeAt,
    folderAddress,
    pageAddress,
} as const

function href([tab, ...path]: DocsPath): AppHref {
    return docsRoutes.tab({ tab }).node({ path }).href
}

/**
 * Where the markdown of a page is. The source comes before the tab, as in the repository, where the tabs lie side by
 * side, so a relative link in the markdown leads to the markdown of the page it means.
 */
function markdownHref([tab, source, ...names]: DocsPath): AppHref {
    return appHref(`/docs/md/${[source, tab, ...names].join('/')}.md`)
}

/** The page whose markdown is at the names below `/docs/md`, not yet checked. None where they do not name a `.md` file. */
function pageOfFile(file: string[]): string[] {
    const name = file.at(-1)
    if (!name?.endsWith('.md')) return []
    const [source, tab, ...names] = [...file.slice(0, -1), name.slice(0, -'.md'.length)]
    return [tab, source, ...names]
}

/** The path of what shows the page in the tree, where an `index` is its folder. */
function nodePathOf([tab, ...names]: DocsPath): DocsPath {
    return [tab, ...(names.at(-1) === 'index' ? names.slice(0, -1) : names)]
}

function nodeAt(tree: DocsNode, path: DocsPath): DocsNode | undefined {
    const [, ...names] = path
    return names.reduce<DocsNode | undefined>(
        (node, name) => node?.children.find(child => child.path.at(-1) === name),
        tree,
    )
}

function folderAddress(path: DocsPath) {
    return `/${path.join('/')}/`
}

function pageAddress(path: DocsPath) {
    return `/${path.join('/')}.md`
}
