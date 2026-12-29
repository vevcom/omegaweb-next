import { eventHomePages } from './homePages'
import { eventRoutes } from './routes'
import type { EventPagesConfig } from './config'
import type { EventKind } from '@/prisma-generated-pn-types'

/**
 * The routes an event is linked to by from these pages: their own when they show its kind, and those of the home pages
 * of its kind otherwise.
 */
export function eventRoutesFrom(config: EventPagesConfig, event: { kind: EventKind }) {
    return config.kindsToShow.includes(event.kind) ? eventRoutes(config) : eventHomeRoutes(event)
}

/** The routes of the home pages of the event's kind, for what is rendered on no event pages, as a notification is. */
export function eventHomeRoutes(event: { kind: EventKind }) {
    return eventRoutes(eventHomePages[event.kind])
}
