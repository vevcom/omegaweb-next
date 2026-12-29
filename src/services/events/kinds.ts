import { texts } from './texts'
import { EventKind } from '@/prisma-generated-pn-types'
import type { EventRegistrationType } from '@/prisma-generated-pn-types'
import type { LanguageText } from '@/lib/languages'

const careerRegistrationPeriod = {
    opens: { daysBefore: 7, hour: 12 },
    closes: { daysBefore: 0, hour: 12 },
} as const

/** What follows from the kind of an event. It is said here once, and nowhere by a tag. */
export const eventKinds = {
    ORDINARY: {
        name: texts.ordinary.nb,
        nameText: texts.ordinary,
        linksTo: null,
        companySeesSchedule: false,
        firstSetup: {
            bindingRegistration: false,
            registrationType: 'LIST',
            registrationPeriod: null,
        },
    },
    COMPANY_PRESENTATION: {
        name: texts.companyPresentation.nb,
        nameText: texts.companyPresentation,
        linksTo: null,
        companySeesSchedule: false,
        firstSetup: {
            bindingRegistration: true,
            registrationType: 'LIST',
            registrationPeriod: careerRegistrationPeriod,
        },
    },
    SPEED_INTERVIEW: {
        name: texts.speedInterview.nb,
        nameText: texts.speedInterview,
        linksTo: 'COMPANY_PRESENTATION',
        companySeesSchedule: true,
        firstSetup: {
            bindingRegistration: true,
            registrationType: 'SLOTTED',
            registrationPeriod: careerRegistrationPeriod,
        },
    },
} as const satisfies Record<EventKind, EventKindDefinition>

export const eventKindOptions = Object.values(EventKind).map(kind => ({
    value: kind,
    label: eventKinds[kind].nameText,
}))

/** A time of day some days before the day an event starts, both in Oslo. */
export type TimeBeforeEventDay = {
    daysBefore: number,
    hour: number,
}

type EventKindDefinition = {
    /** What a visitor is told the event is, in bokmål alone, for what does not pick a language yet. */
    name: string,
    /** The same in the languages of the site. */
    nameText: LanguageText,
    /** The kind of the one event an event of the kind may be linked to, as `Event.linkedEventId`. */
    linksTo: EventKind | null,
    /** Whether the users of the event's company see who holds each slot of its slotted variants, and how many wait. */
    companySeesSchedule: boolean,
    /** What an event of the kind starts with, which its administrators change freely after. */
    firstSetup: {
        bindingRegistration: boolean,
        /** How the first variant hands out its places. */
        registrationType: EventRegistrationType,
        /** Null when the kind gives none, so the event starts with the period any event does. */
        registrationPeriod: { opens: TimeBeforeEventDay, closes: TimeBeforeEventDay } | null,
    },
}
