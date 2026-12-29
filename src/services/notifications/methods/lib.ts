import { emailDispatch, weeklyDigest } from './constants'
import {
    allNotificationMethodsOff,
    notificationMethodsArray,
} from '@/services/notifications/constants'
import { userLib } from '@/services/users/lib'
import { sendMailLib } from '@/services/mail/send/lib'
import { Site } from '@/lib/sites/site'
import { DomainContext } from '@/lib/sites/context'
import { isAppPath } from '@/lib/sites/href'
import type { DigestFate, EmailProgress, EmailStep } from './types'
import type { NotificationMethodGeneral, NotificationMethods } from '@/services/notifications/types'
import type { Handover } from '@/lib/smtp/types'
import type { SentTo } from '@/services/mail/send/types'
import type { UserBasic } from '@/services/users/types'
import type { Prisma } from '@/prisma-generated-pn-types'

export const notificationMethodLib = {
    newAllOff,
    booleanOperation,
    linkToPage,
    replaceSpecialSymbols,
    afterRound,
    isTooLate,
    digestAfterTry,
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

function afterRound(
    before: EmailProgress,
    sent: SentTo<number>[],
    { createdAt, now }: { createdAt: number, now: number },
): EmailStep {
    if (sent.length === 0) return { state: 'OVER', givenUp: 0 }

    const left = sent.filter(sendMailLib.isLeft).map(({ recipient }) => recipient)
    const serverHas = sendMailLib.serverHas(sent)
    const givenUp: EmailStep = { state: 'OVER', givenUp: sent.filter(({ outcome }) => outcome !== 'TAKEN').length }

    if (before.state === 'NONE_OUT' && serverHas !== 'SOME') {
        const serverHasAnswered = serverHas !== 'NONE_SINCE_AWAY'
        return serverHasAnswered && isTooLongSince(createdAt, now) ? givenUp : { state: 'NONE_OUT', askFirst: left }
    }

    if (left.length === 0) return { state: 'OVER', givenUp: 0 }
    const since = before.state === 'SOME_OUT' ? before.since : now
    return isTooLongSince(since, now) ? givenUp : { state: 'SOME_OUT', askOnly: left, since }
}

function isTooLate(progress: EmailProgress, { createdAt, now }: { createdAt: number, now: number }) {
    return isTooLongSince(progress.state === 'SOME_OUT' ? progress.since : createdAt, now)
}

function isTooLongSince(start: number, now: number) {
    return now - start >= emailDispatch.giveUpAfterHours * 60 * 60 * 1000
}

function digestAfterTry(
    outcome: Handover['outcome'],
    { newestQueuedAt, now }: { newestQueuedAt: number, now: number },
): DigestFate {
    if (outcome === 'TAKEN') return 'SENT'
    if (outcome === 'REFUSED') return 'SKIPPED'

    const serverHasAnswered = outcome !== 'UNREACHED'
    const isTooOld = newestQueuedAt <= now - weeklyDigest.giveUpAfterDays * 24 * 60 * 60 * 1000
    return serverHasAnswered && isTooOld ? 'GIVEN_UP' : 'KEPT'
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
