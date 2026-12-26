import type { Slot } from '@/services/events/slots/types'

/** A registrant with a place asking to be deregistered, as those who answer it are shown it. */
export type OpenDeregistration = {
    id: number,
    name: string,
    reason: string | null,
    requestedAt: Date,
    /** What the user was told it is likely to cost them as they asked, 0 for none. Null when that was not stored. */
    suggestedDots: number | null,
    variantName: string,
    slot: Slot | null,
    takesPayment: boolean,
    /** Paid on the site, which is given back as the request is approved. */
    paid: boolean,
    /** Marked as paid by an administrator, which only they can give back. */
    manuallyPaid: boolean,
}
