import '@ow-server-only'
import { notificationMethodOperations } from './operations'
import { emailDispatch, feedDispatch, pushDispatch, weeklyDigest } from './constants'
import { pushIsConfigured } from './vapid'
import logger from '@/lib/logger'
import { prisma } from '@/prisma-pn-client-instance'
import { DateTime } from 'luxon'
import type { DispatchOutcome } from './types'
import type { Awaitable } from '@/lib/awaitable'
import type { Notification, Prisma } from '@/prisma-generated-pn-types'

type ImmediateMethodName = 'email' | 'push' | 'feed'

type ProgressColumns<Name extends ImmediateMethodName> = {
    claimedAt: Extract<keyof Notification, `${Name}DispatchStartedAt`>,
    overAt: Extract<keyof Notification, `${Name}DispatchedAt`>,
}

type ImmediateMethod<Name extends ImmediateMethodName = ImmediateMethodName> = {
    isOn: boolean,
    columns: { [Each in Name]: ProgressColumns<Each> }[Name],
    takesWhere: () => Prisma.NotificationWhereInput,
    retryAfterMinutes: number,
    dispatch: (notificationId: number) => Awaitable<DispatchOutcome>,
}

const immediateMethods = {
    email: {
        isOn: true,
        columns: { claimedAt: 'emailDispatchStartedAt', overAt: 'emailDispatchedAt' },
        takesWhere: () => ({ channel: { availableMethods: { email: true } } }),
        retryAfterMinutes: emailDispatch.retryAfterMinutes,
        dispatch: notificationId => notificationMethodOperations.dispatchEmail.internalCall({ params: { notificationId } }),
    },
    push: {
        isOn: pushIsConfigured,
        columns: { claimedAt: 'pushDispatchStartedAt', overAt: 'pushDispatchedAt' },
        takesWhere: () => ({
            channel: { availableMethods: { push: true } },
            createdAt: { gt: minutesAgo(pushDispatch.skipOlderThanHours * 60) },
        }),
        retryAfterMinutes: pushDispatch.retryAfterMinutes,
        dispatch: notificationId => notificationMethodOperations.dispatchPush.internalCall({ params: { notificationId } }),
    },
    feed: {
        isOn: true,
        columns: { claimedAt: 'feedDispatchStartedAt', overAt: 'feedDispatchedAt' },
        // One in a channel that does not offer the feed is taken too, and is over at once, so that a channel that comes to
        // offer it brings no old ones.
        takesWhere: () => ({}),
        retryAfterMinutes: feedDispatch.retryAfterMinutes,
        dispatch: notificationId => notificationMethodOperations.dispatchFeed.internalCall({ params: { notificationId } }),
    },
} as const satisfies { [Name in ImmediateMethodName]: ImmediateMethod<Name> }

/** @returns Whether to come straight back, since there may be more waiting. */
export async function dispatchNext(name: ImmediateMethodName): Promise<boolean> {
    const method: ImmediateMethod = immediateMethods[name]
    const notificationId = method.isOn ? await claimOldestDue(method) : null
    if (notificationId === null) return false

    const { state, reached } = await method.dispatch(notificationId)
    const broughtSomething = state === 'OVER' || reached > 0
    if (broughtSomething) {
        logger.info(`Notification worker dispatched notification ${notificationId} by ${name}, and reached ${reached}`)
    }
    const nextMayFareBetter = state !== 'NONE_OUT'
    return nextMayFareBetter
}

/**
 * On the digest day, materializes the weekly outbox for everything created before the start of
 * that day (in Oslo time) - the cutoff is what makes repeated materializations harmless, and
 * notifications created during the day itself wait for the next digest. The outbox is then
 * drained whenever it has entries, which also retries digests that failed on an earlier run.
 */
export async function sendDueWeeklyDigests() {
    const nowInOslo = DateTime.now().setZone('Europe/Oslo')
    if (nowInOslo.weekday === weeklyDigest.osloWeekday) {
        await notificationMethodOperations.materializeWeeklyOutbox.internalCall({
            params: {
                before: nowInOslo.startOf('day').toJSDate(),
            },
        })
    }

    const result = await notificationMethodOperations.sendWeeklyMail.internalCall({})
    if (result.digests > 0 || result.failed > 0) {
        logger.info(`Notification worker sent ${result.digests} weekly digests (${result.failed} failed)`)
    }
}

async function claimOldestDue({ columns, takesWhere, retryAfterMinutes }: ImmediateMethod): Promise<number | null> {
    const claimable: Prisma.NotificationWhereInput = {
        ...takesWhere(),
        [columns.overAt]: null,
        OR: [
            { [columns.claimedAt]: null },
            { [columns.claimedAt]: { lt: minutesAgo(retryAfterMinutes) } },
        ],
    }
    const candidate = await prisma.notification.findFirst({
        where: claimable,
        orderBy: { createdAt: 'asc' },
        select: { id: true },
    })
    if (!candidate) return null

    // Taking the claim re-checks the same conditions, which is what makes it atomic: postgres
    // makes a concurrent update of this row wait, then re-evaluates the where against the
    // committed result, so a worker that lost the race updates nothing and gets count 0.
    const { count } = await prisma.notification.updateMany({
        where: { id: candidate.id, ...claimable },
        data: { [columns.claimedAt]: new Date() },
    })
    return count === 1 ? candidate.id : null
}

function minutesAgo(minutes: number) {
    return new Date(Date.now() - minutes * 60 * 1000)
}
