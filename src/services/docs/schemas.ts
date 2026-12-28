import { docsTabs } from './constants'
import { z } from 'zod'

/** The name of a folder, or of a page without its `.md`. */
export const docsNamePattern = /^[a-z0-9-]+$/

export const docsPathSchema = z.tuple([z.enum(docsTabs)]).rest(z.string().regex(docsNamePattern))

/** A folder as nginx lists it with `autoindex_format json`. A type is also `other`, as for a broken symlink. */
export const docsListingSchema = z.array(z.object({
    name: z.string(),
    type: z.string(),
}))

export const docsParamsFieldSchemas = z.object({
    tab: z.string(),
    path: z.array(z.string()),
    /** The names of a page's file below `/docs/md`, its `.md` included. */
    file: z.array(z.string()),
    /** The origin the list links to, such as `https://omega.ntnu.no`. */
    origin: z.string().url(),
})
