import { EventKind } from '@/prisma-generated-pn-types'

const careerRegistrationPeriod = {
    opens: { daysBefore: 7, hour: 12 },
    closes: { daysBefore: 0, hour: 12 },
} as const

/** What follows from the kind of an event. It is said here once, and nowhere by a tag. */
export const eventKinds = {
    ORDINARY: {
        name: 'Arrangement',
        firstSetup: {
            bindingRegistration: false,
            registrationPeriod: null,
        },
    },
    COMPANY_PRESENTATION: {
        name: 'Bedriftspresentasjon',
        firstSetup: {
            bindingRegistration: true,
            registrationPeriod: careerRegistrationPeriod,
        },
    },
    SPEED_INTERVIEW: {
        name: 'Speedintervju',
        firstSetup: {
            bindingRegistration: true,
            registrationPeriod: careerRegistrationPeriod,
        },
    },
} as const satisfies Record<EventKind, EventKindDefinition>

export const eventKindOptions = Object.values(EventKind).map(kind => ({
    value: kind,
    label: eventKinds[kind].name,
}))

/** A time of day some days before the day an event starts, both in Oslo. */
export type TimeBeforeEventDay = {
    daysBefore: number,
    hour: number,
}

type EventKindDefinition = {
    /** What a visitor is told the event is. */
    name: string,
    /** What an event of the kind starts with, which its administrators change freely after. */
    firstSetup: {
        bindingRegistration: boolean,
        /** Null when the kind gives none, so the event starts with the period any event does. */
        registrationPeriod: { opens: TimeBeforeEventDay, closes: TimeBeforeEventDay } | null,
    },
}
