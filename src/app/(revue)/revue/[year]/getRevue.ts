import yearFromParam from './yearFromParam'
import { revueServerCapabilities } from '@/capabilities/revue/serverCapabilities'
import { cache } from 'react'

/**
 * The revue of a page under /revue/[year], read once per request however many of the layout and the
 * page ask. Meant to be called from a serverPage or serverLayout operation. A year that is no revue
 * throws NOT FOUND, which they render as the not-found page.
 */
export const getRevue = cache(async (year: string) => revueServerCapabilities.read({
    params: { year: yearFromParam(year) },
}))
