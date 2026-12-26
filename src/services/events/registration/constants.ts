import { userBasicSelection, userCardSelection } from '@/services/users/constants'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import { validTransactionFilter } from '@/services/ledger/transactions/constants'
import type { DotEventReason, Prisma } from '@/prisma-generated-pn-types'

const variantSelection = { select: { id: true, name: true, order: true } } as const

/** The place of a registration in the lists, with what `registrationPageCursor` makes their cursor from. */
const listPlaceSelection = {
    queuedAt: true,
    quota: { select: { id: true, name: true, order: true, variant: variantSelection } },
    waitingListVariant: variantSelection,
} as const

export const eventRegistrationSelection = {
    id: true,
    state: true,
    ...listPlaceSelection,
    user: {
        select: {
            ...userCardSelection,
            image: { include: expandedImageIncluder },
        },
    },
    contact: {
        select: {
            name: true,
        },
    }
} satisfies Prisma.EventRegistrationSelect

export const eventRegistrationSelectionDetailed = {
    id: true,
    state: true,
    ...listPlaceSelection,
    note: true,
    attendedAt: true,
    manuallyPaid: true,
    slot: { select: { start: true, end: true } },
    user: {
        select: {
            ...userCardSelection,
            email: true,
            mobile: true,
            allergies: true,
        },
    },
    contact: true,
    ledgerTransactions: {
        where: validTransactionFilter,
        select: { id: true },
    },
} satisfies Prisma.EventRegistrationSelect

/** What someone registered may be given a dot for. A deregistration's are given as it is approved. */
export const registrantDotReasons = ['NO_SHOW', 'LATE_ARRIVAL', 'BEHAVIOUR'] as const satisfies DotEventReason[]

/** A registration whose user did not show up, as the list of them is offered to those giving dots for it. */
export const eventRegistrationNotAttendedSelection = {
    id: true,
    user: {
        select: userBasicSelection,
    },
} satisfies Prisma.EventRegistrationSelect

export enum REGISTRATION_READER_TYPE {
    REGISTRATIONS = 'REGISTRATIONS',
    WAITING_LIST = 'WAITING_LIST',
}

export const eventRegistrationAttendanceSelection = {
    id: true,
    state: true,
    attendedAt: true,
    note: true,
    user: {
        select: userCardSelection,
    },
    contact: {
        select: {
            name: true,
        },
    },
} satisfies Prisma.EventRegistrationSelect

/** What a user's list of their coming events shows of each event. */
export const upcomingEventSelection = {
    id: true,
    kind: true,
    name: true,
    eventStart: true,
    eventEnd: true,
    location: true,
    coverImage: { select: { image: { include: expandedImageIncluder } } },
    _count: { select: { variants: true } },
} as const satisfies Prisma.EventSelect

const upcomingVariantSelection = {
    select: { id: true, name: true, event: { select: upcomingEventSelection } },
} as const

/** A registration with the variant it is in: its quota's for a place, the waiting list's otherwise. */
export const upcomingRegistrationOfUserSelection = {
    id: true,
    state: true,
    quota: { select: { variant: upcomingVariantSelection } },
    waitingListVariant: upcomingVariantSelection,
} as const satisfies Prisma.EventRegistrationSelect

/**
 * How long a sign-up, a sign-off or a switch of slot may wait for its turn and take, in milliseconds. They queue on the
 * lock of the event when its registration opens, and with Prisma's 2 and 5 seconds those at the back
 * of the queue were turned away and told to try again. An administrator's change to the registrations or the
 * seating, dots given at the event, and a deletion of it, wait in the same queue and have them too. So has a save of
 * the setup, which may pay back everyone registered, and the worker that requeues the unpaid.
 */
export const registrationQueueTransaction = { maxWait: 30_000, timeout: 30_000 } as const

/**
 * Why a user without a seat on the linked event an event requires one on may not register,
 * naming the linked event only to one who may see it.
 */
export function linkedEventSeatRefusal(linkedEvent: { name: string } | null) {
    return linkedEvent
        ? `Du må ha plass på ${linkedEvent.name} for å melde deg på. En plass på ventelisten holder ikke.`
        : 'Du kan ikke melde deg på dette arrangementet.'
}
