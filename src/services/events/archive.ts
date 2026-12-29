import type { Prisma } from '@/prisma-generated-pn-types'

/** An event goes to the archive once it has ended. */
export function archivedEvents() {
    return { eventEnd: { lt: new Date() } } satisfies Prisma.EventWhereInput
}

export function currentEvents(now = new Date()) {
    return { eventEnd: { gte: now } } satisfies Prisma.EventWhereInput
}
