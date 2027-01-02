import { paidSelection } from '@/services/events/registration/paymentStatus'
import { slotTimesSelection } from '@/services/events/slots/constants'
import type { Prisma } from '@/prisma-generated-pn-types'

/** The event of a request, by which `answeredRegistrationOf` names what the registration was to. */
const eventSelection = { select: { name: true, _count: { select: { variants: true } } } } as const

/** An open request with what those who answer it are shown of the registration. */
export const openDeregistrationSelection = {
    id: true,
    reason: true,
    requestedAt: true,
    suggestedDots: true,
    user: { select: { firstname: true, lastname: true } },
    event: eventSelection,
    registration: {
        select: {
            ...paidSelection,
            slot: { select: slotTimesSelection },
            quota: { select: { variant: { select: { name: true, takesPayment: true } } } },
        },
    },
} as const satisfies Prisma.EventDeregistrationRequestSelect

/** The request an administrator answers, with what the answer goes by and what the user is told of it. */
export const answeredDeregistrationSelection = {
    id: true,
    state: true,
    user: { select: { id: true, email: true } },
    event: eventSelection,
    registration: {
        select: {
            id: true,
            attendedAt: true,
            ...paidSelection,
            quota: { select: { variant: { select: { id: true, name: true } } } },
        },
    },
} as const satisfies Prisma.EventDeregistrationRequestSelect
