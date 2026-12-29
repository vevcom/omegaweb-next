import type {
    eventRegistrationAttendanceSelection,
    eventRegistrationNotAttendedSelection,
    eventRegistrationSelection,
    eventRegistrationSelectionDetailed,
    registrantDotReasons,
    upcomingEventSelection,
} from './constants'
import type { eventRegistrationPageParamsSchema } from './schemas'
import type { ExpandedImage } from '@/services/images/subservice/types'
import type { InferPagingCursor, InferPagingDetails } from '@/lib/paging/schema'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { Slot } from '@/services/events/slots/types'

// This type will just make sure that the image is not null
export type EventRegistrationExpanded = Prisma.EventRegistrationGetPayload<{
    select: typeof eventRegistrationSelection
}> & {
    image: ExpandedImage
}

/** A registration as those who administrate the event see it. */
export type EventRegistrationDetailed = Prisma.EventRegistrationGetPayload<{
    select: typeof eventRegistrationSelectionDetailed
}>

/**
 * A user's own registration in a variant, with whether a payment is in effect for it, and whether they have asked to be
 * deregistered.
 */
export type EventRegistrationOfUser = Omit<Prisma.EventRegistrationGetPayload<{
    include: {
        quota: { select: { id: true, name: true, variantId: true } },
        ledgerTransactions: { select: { id: true } },
        deregistrationRequest: { select: { state: true, requestedAt: true } },
    },
}>, 'promotedAt'> & {
    variantId: number,
    paymentDeadline: Date | null,
    /** The dots suggested if the user, with a place, asks now to be deregistered, 0 for none. */
    deregistrationDots: number,
}

/**
 * What the dots of a user hold them back from when registering to an event. A timeout means the user
 * must wait that many minutes past the ordinary registration start of the event.
 */
export type DotPunishment = {
    type: 'none',
} | {
    type: 'timeout',
    punishmentMinutes: number,
} | {
    type: 'ban',
}

export type EventRegistrationPageDetails = InferPagingDetails<typeof eventRegistrationPageParamsSchema>

export type EventRegistrationPageCursor = InferPagingCursor<typeof eventRegistrationPageParamsSchema>

/**
 * `attended` and `total` only count those who got a place, so the tally reads against the size of
 * the event. Those let in from the waiting list are counted apart, in `attendedFromWaitingList`.
 */
export type EventAttendanceCounts = {
    attended: number,
    total: number,
    attendedFromWaitingList: number,
}

export type EventAttendanceRegistration = Prisma.EventRegistrationGetPayload<{
    select: typeof eventRegistrationAttendanceSelection
}>

/**
 * The slots of a variant in order, with whoever holds each and whether they came, and when its
 * attendance was finished, from when one not marked as having come did not come.
 */
export type SlotAttendance = {
    finishedAt: Date | null,
    slots: (Slot & { id: number, registration: EventAttendanceRegistration | null })[],
}

export type EventAttendanceScan = {
    registration: EventAttendanceRegistration,
    counts: EventAttendanceCounts,
    alreadyAttended: boolean,
}

/** A registration whose user did not show up. The selection allows a guest's null user; this type does not. */
export type EventRegistrationNotAttended = Omit<Prisma.EventRegistrationGetPayload<{
    select: typeof eventRegistrationNotAttendedSelection
}>, 'user'> & {
    user: NonNullable<Prisma.EventRegistrationGetPayload<{
        select: typeof eventRegistrationNotAttendedSelection
    }>['user']>,
}

export type RegistrantDotReason = typeof registrantDotReasons[number]

/** A registration of a user for an event that has not ended, with the event and the variant it is in. */
export type UpcomingRegistrationOfUser = {
    id: number,
    onWaitingList: boolean,
    variant: { id: number, name: string },
    /** The slot it holds, which one on the waiting list and one on a list variant do not. */
    slot: Slot | null,
    event: Prisma.EventGetPayload<{ select: typeof upcomingEventSelection }>,
}
