import { placesOf } from './quotas/placesOf'
import type { withQuotaFields, withVariantFields } from './withShownFields'
import type { RowOf } from '@/prisma/types'
import type { EventTag } from '@/prisma-generated-pn-types'

/** An event with its tags as a list, and with what its variants add up to. */
export function withTagsAndVariantSummary<Quota extends QuotaRow, VariantRest extends object, Rest extends object>(
    { eventTagEvents, ...event }: {
        variants: VariantRow<Quota, VariantRest>[],
        eventTagEvents: { tag: EventTag }[],
    } & Rest
) {
    return {
        ...withVariantSummary(event),
        tags: eventTagEvents.map(eventTagEvent => eventTagEvent.tag),
    }
}

/** What the variants of an event add up to: whether it takes registration or payment, and its sums and spans. */
function withVariantSummary<Quota extends QuotaRow, VariantRest extends object, Rest extends object>(
    { variants, ...event }: { variants: VariantRow<Quota, VariantRest>[] } & Rest
) {
    const summarised = variants.map(variant => withQuotaSummary(variant))
    const starts = variants.map(variant => variant.registrationStart.getTime())
    const ends = variants.map(variant => variant.registrationEnd.getTime())

    return {
        ...event,
        variants: summarised,
        takesRegistration: summarised.some(variant => variant.takesRegistration),
        takesPayment: variants.some(variant => variant.takesPayment),
        places: placesOf(summarised),
        numOfRegistrations: summarised.reduce((sum, variant) => sum + variant.numOfRegistrations, 0),
        numOnWaitingList: summarised.reduce((sum, variant) => sum + variant.numOnWaitingList, 0),
        registrationStart: starts.length > 0 ? new Date(Math.min(...starts)) : null,
        registrationEnd: ends.length > 0 ? new Date(Math.max(...ends)) : null,
    }
}

/** What the quotas of a variant add up to. */
function withQuotaSummary<Quota extends QuotaRow, Rest extends object>(
    { waitingListRegistrations, quotas, ...variant }: { quotas: Quota[], waitingListRegistrations: number } & Rest
) {
    const summarised = quotas.map(({ registrations, ...quota }) => ({
        ...quota,
        numOfRegistrations: registrations,
    }))
    return {
        ...variant,
        quotas: summarised,
        takesRegistration: quotas.some(quota => quota.places > 0),
        places: placesOf(quotas),
        numOfRegistrations: quotas.reduce((sum, quota) => sum + quota.registrations, 0),
        numOnWaitingList: waitingListRegistrations,
    }
}

type QuotaRow = Pick<RowOf<typeof withQuotaFields>, 'places' | 'registrations'>

type VariantRow<Quota extends QuotaRow, Rest extends object> = { quotas: Quota[] } & Rest & Pick<
    RowOf<typeof withVariantFields>,
    'registrationStart' | 'registrationEnd' | 'takesPayment' | 'waitingListRegistrations'
>
