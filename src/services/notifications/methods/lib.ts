import { emailDispatch } from './constants'
import {
    allNotificationMethodsOff,
    notificationMethodsArray,
} from '@/services/notifications/constants'
import { userLib } from '@/services/users/lib'
import { Site } from '@/lib/sites/site'
import { DomainContext } from '@/lib/sites/context'
import { isAppPath } from '@/lib/sites/href'
import type { NotificationMethodGeneral, NotificationMethods } from '@/services/notifications/types'
import type { BulkAnswer } from '@/services/mail/send/mailHandler'
import type { UserBasic } from '@/services/users/types'
import type { Prisma } from '@/prisma-generated-pn-types'

export const notificationMethodLib = {
    newAllOff,
    booleanOperation,
    linkToPage,
    replaceSpecialSymbols,
    outcomeOf,
    mayHaveSome,
    subscribedWhere,
} as const

function newAllOff() {
    return { ...allNotificationMethodsOff }
}

function booleanOperation(
    lhs: NotificationMethodGeneral,
    rhs: NotificationMethodGeneral,
    operation: 'AND' | 'OR' | 'XOR'
): NotificationMethodGeneral {
    const ret = Object.assign({}, lhs)

    for (const key of notificationMethodsArray) {
        switch (operation) {
            case 'AND':
                ret[key] &&= rhs[key]
                break
            case 'OR':
                ret[key] ||= rhs[key]
                break
            case 'XOR':
                ret[key] = ret[key] !== rhs[key]
                break
            default:
                throw new Error('The operation is not supported to do at NotificationMethods')
        }
    }

    return ret
}

/** A markdown link to the page a notification is about, for the mails. */
function linkToPage(url: string | null) {
    if (!url || !isAppPath(url)) return null
    return `[Les mer på Omegaveven](<${DomainContext.publicUrl(Site.ofPath(url), url)}>)`
}

function replaceSpecialSymbols(text: string, user: UserBasic) {
    return text
        .replaceAll('%u', user.username)
        .replaceAll('%n', user.firstname)
        .replaceAll('%N', userLib.fullName(user))
}

/**
 * What the answer to the mails of a notification means for it. `NONE_TAKEN` is only of the first try, since once the
 * server may have some, those left are `SOME_LEFT` until they are taken or given up.
 */
function outcomeOf(
    answer: BulkAnswer,
    { isFirstTry, since }: { isFirstTry: boolean, since: number },
): 'DONE' | 'SOME_LEFT' | 'NONE_TAKEN' | 'GIVEN_UP' {
    const noneTaken = isFirstTry && !mayHaveSome(answer)
    if (!noneTaken && answer.notNow.length === 0) return 'DONE'

    const wasNeverThere = isFirstTry && answer.isAway
    if (!wasNeverThere && Date.now() - since >= emailDispatch.maxAgeHours * 60 * 60 * 1000) return 'GIVEN_UP'
    return noneTaken ? 'NONE_TAKEN' : 'SOME_LEFT'
}

/** Whether the server has, or may have, any of the mails. */
function mayHaveSome({ taken, lost }: BulkAnswer) {
    return taken + lost > 0
}

/**
 * Subscribed to the channel with the method on, as the user's rows resolve: their row for the
 * channel decides when they have one, else their row for the channel above, and so on up to
 * ROOT. The same rule as notificationSubscriptionLib.resolve, as a filter.
 */
function subscribedWhere([channelId, ...ancestorIds]: number[], method: NotificationMethods): Prisma.UserWhereInput {
    if (channelId === undefined) return { id: { in: [] } }
    const own = { notificationSubscriptions: { some: { channelId, methods: { [method]: true } } } }
    if (ancestorIds.length === 0) return own
    return {
        OR: [
            own,
            { AND: [{ notificationSubscriptions: { none: { channelId } } }, subscribedWhere(ancestorIds, method)] },
        ],
    }
}
