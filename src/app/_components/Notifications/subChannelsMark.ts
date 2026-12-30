import { methodsAreEqual, methodsWithin } from '@/services/notifications/channels/subservice/helpers'
import { notificationMethodsArray } from '@/services/notifications/constants'
import type { ResolvedSubscription } from '@/services/notifications/subscription/types'
import type { NotificationMethodGeneral } from '@/services/notifications/types'

/** A channel under a row: the methods it offers, and the user's subscription to it as it resolves. */
type SubChannel = {
    availableMethods: NotificationMethodGeneral,
    subscription: ResolvedSubscription | undefined,
}

/**
 * What a folded row says of the channels under it: how many are set to something else than the row would give them, as
 * "Av · 1 underkanal på". One that follows can be too: it may follow a channel between the two, or one above the row
 * with a method the row does not offer.
 */
export function subChannelsMark(rowMethods: NotificationMethodGeneral, subChannels: SubChannel[]): string | null {
    const differing = subChannels.flatMap(({ availableMethods, subscription }) => (
        subscription && !methodsAreEqual(subscription.methods, methodsWithin(rowMethods, availableMethods))
            ? [subscription.methods]
            : []
    ))
    if (differing.length === 0) return null

    if (!isOn(rowMethods)) return `Av · ${counted(differing.length)} på`
    const off = differing.filter(methods => !isOn(methods)).length
    const otherwiseOn = differing.length - off
    if (otherwiseOn === 0) return `På · ${counted(off)} av`
    if (off === 0) return `På · ${counted(otherwiseOn)} med andre valg`
    return `På · ${counted(off)} av, ${otherwiseOn} med andre valg`
}

/** Whether any method is on. */
export function isOn(methods: NotificationMethodGeneral) {
    return notificationMethodsArray.some(method => methods[method])
}

function counted(count: number) {
    return `${count} ${count === 1 ? 'underkanal' : 'underkanaler'}`
}
