import { docsRoutes } from '@/app/(omegaweb)/docs/routes'
import { appHref } from '@/lib/sites/href'
import type { DocsPath } from './types'
import type { AppHref } from '@/lib/sites/href'

export const docsLib = {
    docsHref,
    docsMarkdownHref,
    docsPageOfFile,
    docsNodePathOf,
} as const

function docsHref([tab, ...path]: DocsPath): AppHref {
    return docsRoutes.tab({ tab }).node({ path }).href
}

/**
 * Where the markdown of a page is. The source comes before the tab, as in the repository, where the tabs lie side by
 * side, so a relative link in the markdown leads to the markdown of the page it means.
 */
function docsMarkdownHref([tab, source, ...names]: DocsPath): AppHref {
    return appHref(`/docs/md/${[source, tab, ...names].join('/')}.md`)
}

/** The page whose markdown is at the names below `/docs/md`, not yet checked. None where they do not name a `.md` file. */
function docsPageOfFile(file: string[]): string[] {
    const name = file.at(-1)
    if (!name?.endsWith('.md')) return []
    const [source, tab, ...names] = [...file.slice(0, -1), name.slice(0, -'.md'.length)]
    return [tab, source, ...names]
}

/** The path of what shows the page in the tree, where an `index` is its folder. */
function docsNodePathOf([tab, ...names]: DocsPath): DocsPath {
    return [tab, ...(names.at(-1) === 'index' ? names.slice(0, -1) : names)]
}
