import { eventRegistrationLib } from '@/services/events/registration/lib'
import type { RegistrationEligibility } from './RegistrationUI'
import type { DotPunishment } from '@/services/events/registration/types'

/**
 * How registering stands for one who is not registered. The phone number is asked for also before it opens, so that no
 * one spends its first minutes on it.
 */
export type WayIn =
    | { state: 'BANNED' }
    | { state: 'LACKS_SEAT', refusal: string }
    | { state: 'CLOSED' }
    | {
        state: 'NOT_OPEN',
        opensAt: Date,
        minutesHeldBack: number,
        closesBeforeThen: boolean,
        asksPhoneNumber: boolean,
    }
    | { state: 'FULL' }
    | { state: 'OPEN', into: RegistersInto, asksPhoneNumber: boolean }

export type RegistersInto = 'PLACE' | 'SLOT' | 'WAITING_LIST'

/** The missing seat is said before the period, which the server refuses for first. */
export function wayInFor({ event, variant, slotted, dotPunishment, eligibility }: {
    event: { waitingList: boolean },
    variant: { registrationStart: Date, registrationEnd: Date },
    slotted: boolean,
    dotPunishment: DotPunishment | null,
    eligibility: RegistrationEligibility,
}, now: Date): WayIn {
    const { seatRefusal, placeAvailable, phoneNumberMissing } = eligibility
    if (dotPunishment?.type === 'ban') return { state: 'BANNED' }
    if (seatRefusal !== null) return { state: 'LACKS_SEAT', refusal: seatRefusal }

    const minutesHeldBack = eventRegistrationLib.minutesHeldBackBy(dotPunishment)
    const { state, opensAt } = eventRegistrationLib.periodFor(variant, { now, minutesHeldBack })
    const takesMore = placeAvailable || event.waitingList
    const asksPhoneNumber = phoneNumberMissing && takesMore
    if (state === 'CLOSED') return { state }
    if (state === 'NOT_OPEN') {
        const closesBeforeThen = minutesHeldBack > 0 && opensAt >= variant.registrationEnd
        return { state, opensAt, minutesHeldBack, closesBeforeThen, asksPhoneNumber }
    }
    if (!takesMore) return { state: 'FULL' }
    return { state, into: registersInto({ placeAvailable, slotted }), asksPhoneNumber }
}

/** What the button that registers says, which it does also while it is held back. */
export function registerLabel(wayIn: Exclude<WayIn, { state: 'BANNED' }>) {
    if (wayIn.state === 'LACKS_SEAT') return wayIn.refusal
    if (wayIn.state === 'CLOSED') return 'Påmeldingen er over'
    if (wayIn.state === 'FULL') return 'Fullt'
    return wayIn.state === 'OPEN' && wayIn.into === 'WAITING_LIST' ? 'Meld meg på ventelisten' : 'Meld meg på'
}

/** A free place on a slotted variant is taken in the slot picked, and one waits for any slot. */
function registersInto({ placeAvailable, slotted }: { placeAvailable: boolean, slotted: boolean }): RegistersInto {
    if (!placeAvailable) return 'WAITING_LIST'
    return slotted ? 'SLOT' : 'PLACE'
}
