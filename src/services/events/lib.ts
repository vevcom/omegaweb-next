import type { Prisma } from '@/prisma-generated-pn-types'

export const eventLib = {
    archived,
    current,
    tagSelector,
    upcomingRegistrationStart,
} as const

/** An event goes to the archive once it has ended. */
function archived() {
    return { eventEnd: { lt: new Date() } } satisfies Prisma.EventWhereInput
}

function current(now = new Date()) {
    return { eventEnd: { gte: now } } satisfies Prisma.EventWhereInput
}

function tagSelector(tags: string[] | null) {
    return tags ? {
        some: {
            tag: {
                name: {
                    in: tags
                }
            }
        }
    } : undefined
}

/** When registration opens, among the variants that take registration, or null when it has opened. */
function upcomingRegistrationStart(
    variants: { takesRegistration: boolean, registrationStart: Date }[],
    now: Date,
): Date | null {
    const starts = variants.filter(variant => variant.takesRegistration).map(variant => variant.registrationStart.getTime())
    if (starts.length === 0) return null
    const earliest = Math.min(...starts)
    return earliest > now.getTime() ? new Date(earliest) : null
}
