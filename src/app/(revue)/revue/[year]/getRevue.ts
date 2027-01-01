import { revueServerCapabilities } from '@/capabilities/revue/serverCapabilities'
import { cache } from 'react'

/**
 * The revue of a page under /revue/[year] as everyone may be shown it, read once per request however
 * many of the layout and the page ask. Meant to be called from a serverPage or serverLayout operation.
 * A year that is no revue throws NOT FOUND, which they render as the not-found page.
 */
export const getRevue = cache((year: number) => revueServerCapabilities.read({ params: { year } }))
