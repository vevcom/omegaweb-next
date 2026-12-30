import { checkVisibility } from '@/auth/visibility/checkVisibility'
import { eventRegistrationServerCapabilities } from '@/capabilities/events/registration/serverCapabilities'
import { eventSlotServerCapabilities } from '@/capabilities/events/slots/serverCapabilities'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import type { ServerPageSession } from '@/app/ServerPage'
import type { EventDetailed } from '@/services/events/types'
import type { DotPunishment, EventRegistrationOfUser } from '@/services/events/registration/types'
import type { SlotOfVariant } from '@/services/events/slots/types'

type ReadForUser = {
    dotPunishment: DotPunishment | null,
    registrations: Map<number, EventRegistrationOfUser | null>,
    seatRefusal: string | null,
    phoneNumberMissing: boolean,
    slots: Map<number, SlotOfVariant[]>,
}

const nothingRead: ReadForUser = {
    dotPunishment: null,
    registrations: new Map(),
    seatRefusal: null,
    phoneNumberMissing: false,
    slots: new Map(),
}

/**
 * What the page of an event reads for whoever may register for it, with a view of each variant. For a visitor, and on an
 * event without variants, it is made from `nothingRead`.
 */
export async function readEventAsRegistrant(event: EventDetailed, session: ServerPageSession) {
    const forUser = session.user && event.variants.length > 0
        ? await readForUser(event, session.user.id)
        : nothingRead

    return {
        dotPunishment: forUser.dotPunishment,
        variantViews: event.variants.map(variant => {
            const slots = forUser.slots.get(variant.id) ?? null
            const eligibleQuotas = variant.quotas.filter(quota => checkVisibility(session.memberships, quota.visibility))
            return {
                variant,
                registration: forUser.registrations.get(variant.id) ?? null,
                slots,
                eligibleQuotaIds: session.user ? eligibleQuotas.map(quota => quota.id) : null,
                eligibility: {
                    seatRefusal: forUser.seatRefusal,
                    phoneNumberMissing: forUser.phoneNumberMissing,
                    placeAvailable: eligibleQuotas.some(quota => quota.numOfRegistrations < quota.places)
                        && (slots?.some(slot => slot.free) ?? true),
                },
            }
        }),
    }
}

/** Reads one after the other, and the variants of an event together. */
async function readForUser(event: EventDetailed, userId: number): Promise<ReadForUser> {
    const slottedVariants = event.variants.filter(variant => variant.registrationType === 'SLOTTED')

    return {
        dotPunishment: await eventRegistrationServerCapabilities.readDotPunishmentOfUser({ params: { userId } }),
        registrations: await readOfEach(event.variants, variantId => eventRegistrationServerCapabilities.readOfUser({
            params: { eventId: event.id, userId, variantId },
        })),
        seatRefusal: await eventRegistrationServerCapabilities.readSeatRefusal({ params: { eventId: event.id, userId } }),
        phoneNumberMissing: event.requiresPhoneNumber
            && !(await userServerCapabilities.read({ params: { id: userId } })).mobile,
        slots: await readOfEach(slottedVariants, variantId => eventSlotServerCapabilities.readOfVariant({
            params: { variantId },
        })),
    }
}

/** What is read of each variant, by the id of the variant. */
async function readOfEach<Read>(variants: { id: number }[], read: (variantId: number) => Promise<Read>) {
    return new Map(await Promise.all(variants.map(async ({ id }) => [id, await read(id)] as const)))
}
