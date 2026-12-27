import type { PageKitConfig } from '@/lib/routes/pageKit'
import type { AuthPages } from '@/pageKits/auth/config'
import type { EventKind } from '@/prisma-generated-pn-types'

/** The event pages where they are mounted. Omega's site has one mount, and the career site one for each of its kinds. */
export type EventPages = PageKitConfig<EventPagesConfig>

/** What differs between the mounts of the event pages. */
export type EventPagesConfig = {
    /** The titles of the list of coming events and of the archive. */
    titles: { current: string, archive: string },
    /** The kinds of event the pages list and find. An event of another kind is not found under them. */
    kindsToShow: EventKind[],
    /** The kind picked to begin with when an event is created from these pages. */
    defaultKind: EventKind,
    /** Whether the lists are filtered by the tags the visitor picks. */
    tagFilter: boolean,
    /** The sign in flow of the site, for the login link where an event takes registrations. */
    authPages: AuthPages,
}

/** Whether the pages show several kinds between them, so that each event says its kind and a list is narrowed to kinds. */
export function showsSeveralKinds(...configs: EventPagesConfig[]): boolean {
    return new Set(configs.flatMap(config => config.kindsToShow)).size > 1
}
