import { EventKind } from '@/prisma-generated-pn-types'

/** What follows from the kind of an event. It is said here once, and nowhere by a tag. */
export const eventKinds = {
    ORDINARY: {
        name: 'Arrangement',
    },
    COMPANY_PRESENTATION: {
        name: 'Bedriftspresentasjon',
    },
    SPEED_INTERVIEW: {
        name: 'Speedintervju',
    },
} as const satisfies Record<EventKind, EventKindDefinition>

export const eventKindOptions = Object.values(EventKind).map(kind => ({
    value: kind,
    label: eventKinds[kind].name,
}))

type EventKindDefinition = {
    /** What a visitor is told the event is. */
    name: string,
}
