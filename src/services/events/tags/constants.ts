import type { Prisma } from '@/prisma-generated-pn-types'

/**
 * Every tag but the special one, which the release before tells a company presentation by, where the kind of the event
 * does here. It stays in the database for that release, and is deleted in a later one.
 */
export const shownEventTags = { special: null } as const satisfies Prisma.EventTagWhereInput
