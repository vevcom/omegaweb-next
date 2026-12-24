import type { docsPathSchema } from './schemas'
import type { z } from 'zod'

/** A tab and the names below it. The path of a page has no `.md`, and `index` is a name in it. */
export type DocsPath = z.infer<typeof docsPathSchema>

/** A folder or a page in the tree. */
export type DocsNode = {
    title: string,
    /** Its address under `/docs`, where a folder and its `index.md` are one. */
    path: DocsPath,
    /** The page it shows, which a folder without an `index.md` has none of. */
    page: DocsPath | null,
    children: DocsNode[],
}
