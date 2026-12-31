import { eventRegistrationLib } from './lib'
import { Smorekopp } from '@/services/error'
import type { EventRegistrationState } from '@/prisma-generated-pn-types'

const hasAttended = {
    name: 'HAS_ATTENDED',
    text: 'Påmeldingen er markert som møtt, så den kan ikke meldes av.',
    holds: ({ registration }: { registration: { attendedAt: Date | null } }) => registration.attendedAt !== null,
} as const

/**
 * What may be done with a registration, and why each act is refused, the first refusal that holds being the one given.
 * The server refuses with its text. The event's page asks for its name and has words of its own, but for the approval,
 * which is refused by the server alone.
 */
export const eventRegistrationActs = {
    leave: act<{
        registration: { state: EventRegistrationState },
        event: { bindingRegistration: boolean },
        variant: { registrationEnd: Date },
    }>()([
        {
            name: 'PLACE_IS_BINDING',
            text: 'Påmeldingen er bindende. Ta kontakt med arrangørene om du ikke kan komme.',
            holds: ({ registration, event }) => hasPlace(registration) && event.bindingRegistration,
        },
        {
            name: 'PLACE_IS_KEPT_ONCE_CLOSED',
            text: 'Du kan ikke melde deg av etter påmeldingsfristen. Ta kontakt med arrangørene.',
            holds: ({ registration, variant }, now) => (
                hasPlace(registration) && eventRegistrationLib.hasClosed(variant, now)
            ),
        },
    ]),
    switchSlot: act<{ variant: { registrationStart: Date, registrationEnd: Date } }>()([
        {
            name: 'REGISTRATION_IS_NOT_OPEN',
            text: 'Tidsluken kan bare byttes mens påmeldingen er åpen.',
            holds: ({ variant }, now) => eventRegistrationLib.periodFor(variant, { now }).state !== 'OPEN',
        },
    ]),
    editNote: act<{ variant: { registrationEnd: Date } }>()([
        {
            name: 'REGISTRATION_HAS_CLOSED',
            text: 'Kan ikke endre påmelding etter påmeldingsfristen.',
            holds: ({ variant }, now) => eventRegistrationLib.hasClosed(variant, now),
        },
    ]),
    askToBeDeregistered: act<{
        registration: { attendedAt: Date | null },
        event: { bindingRegistration: boolean, eventStart: Date },
    }>()([
        {
            name: 'PLACE_IS_NOT_BINDING',
            text: 'Du kan bare be om å bli meldt av når påmeldingen er bindende.',
            holds: ({ event }) => !event.bindingRegistration,
        },
        {
            name: 'EVENT_HAS_STARTED',
            text: 'Arrangementet har startet. Ta kontakt med arrangørene.',
            holds: ({ event }, now) => event.eventStart <= now,
        },
        hasAttended,
    ]),
    approveDeregistration: act<{ registration: { attendedAt: Date | null } }>()([hasAttended]),
} as const

type Refusal<Facts, Name extends string> = {
    name: Name,
    text: string,
    holds: (facts: Facts, now: Date) => boolean,
}

/** The facts are given and the names inferred, which takes a call for each. */
function act<Facts>() {
    return <const Name extends string>(refusals: Refusal<Facts, Name>[]) => {
        const firstThatHolds = (facts: Facts, now: Date) => refusals.find(({ holds }) => holds(facts, now))
        return {
            refusalOf: (facts: Facts, now: Date): Name | null => firstThatHolds(facts, now)?.name ?? null,
            assertAllowed: (facts: Facts, now: Date) => {
                const refusal = firstThatHolds(facts, now)
                if (refusal) throw new Smorekopp('BAD PARAMETERS', refusal.text)
            },
        }
    }
}

function hasPlace({ state }: { state: EventRegistrationState }) {
    return state === 'IN_QUOTA'
}
