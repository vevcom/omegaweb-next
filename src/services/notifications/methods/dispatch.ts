import { linkToNotificationPage, replaceSpecialSymbols } from './helpers'
import { emailDispatch } from './constants'
import { notificationMailSchema } from '@/services/mail/send/schemas'
import { MailHandler } from '@/services/mail/send/mailHandler'
import { sendMailLib } from '@/services/mail/send/lib'
import { defaultNotificationAlias } from '@/services/mail/send/constants'
import { wrapInHTML } from '@/lib/email/wrapInHTML'
import logger from '@/lib/logger'
import { ServiceError } from '@/services/error'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import type { NotificationWithChannel } from './types'
import type { UserBasicWithEmail } from '@/services/users/types'
import type { MailFor, SentTo } from '@/services/mail/send/types'

/**
 * What the last try of a notification left for the next, by the id of that. When the mail server has, or may have,
 * `SOME` of its mails, `userIds` are all who are left, and `since` is when it first had some. When it has `NONE`, everyone
 * is tried again and `userIds` are those to begin with. In both, those it was not asked to take come first, so that a few
 * it is lost at do not stand before the others. The database holds no such thing, so a worker that is started again
 * sends the notification to everyone.
 */
const nextTryOf = new Map<number, NextTry>()

type NextTry = { serverHas: 'SOME', userIds: number[], since: number } | { serverHas: 'NONE', userIds: number[] }

/**
 * Sends a notification as one immediate email per recipient. The recipients are expected to be
 * already resolved (see recipientsWhere) - this only renders and sends.
 *
 * A recipient whose mail does not validate (e.g. a stored address that is not a valid email) is
 * logged and skipped. Throwing instead would stop the mail to everyone else, and the worker would
 * retry the notification forever as it never gets marked dispatched. The same goes for one the mail
 * server refuses for good while it takes others.
 *
 * It throws, for the worker to try the notification again, when the mail server has taken none, also when
 * it refused them for good, since it may then be the server that is wrong and not the addresses. Once it
 * has taken some, or was lost with some on their way, only those left are tried again, see `nextTryOf`, which
 * the log is told as they are left and as they are given up and not at each try. `emailDispatch` says when
 * they are given up. A notification the server was not there for is not given up.
 *
 * @returns How many mails the mail server took, and whether that was the last of the notification.
 */
export async function sendNotificationEmails(
    senderAddress: string | null,
    notification: NotificationWithChannel,
    users: UserBasicWithEmail[]
) {
    const senderAlias = senderAddress ?? defaultNotificationAlias()
    const nextTry = nextTryOf.get(notification.id)
    const left = nextTry?.serverHas === 'SOME' ? nextTry : undefined
    const first = inOrderOf(nextTry?.userIds ?? [], users, user => user.id)
    const recipients = left ? first : [...first, ...users.filter(user => !first.includes(user))]
    const mails = (await Promise.all(
        recipients.map(user => mailOf(user, notification, senderAlias))
    )).filter(mail => mail !== null)

    const sent = await MailHandler.get().toMany.send(mails)
    const taken = sent.filter(({ outcome }) => outcome === 'TAKEN').length
    const userIds = sent.filter(sendMailLib.isLeft).map(({ recipient }) => recipient)
    const since = left?.since
        ?? (sendMailLib.serverHas(sent) === 'SOME' ? Date.now() : notification.createdAt.getTime())
    const outcome = mails.length === 0 ? 'DONE' : outcomeOf(sent, { isFirstTry: left === undefined, since })

    if (!left && (outcome === 'NONE_TAKEN' || outcome === 'SOME_LEFT')) {
        logger.warn(
            `The mail server took ${taken} of ${mails.length} mails of notification ${notification.id}, `
            + `and ${outcome === 'SOME_LEFT' ? userIds.length : mails.length} are tried again`,
            { error: sendMailLib.reasonOf(sent) }
        )
    }
    if (outcome === 'NONE_TAKEN' || outcome === 'SOME_LEFT') {
        nextTryOf.set(
            notification.id,
            outcome === 'SOME_LEFT' ? { serverHas: 'SOME', userIds, since } : { serverHas: 'NONE', userIds }
        )
        if (outcome === 'NONE_TAKEN') throw new ServiceError('UNKNOWN ERROR', 'E-posttjeneren tok ingen av e-postene.')
        return { taken, isOver: false }
    }
    if (outcome === 'GIVEN_UP') {
        logger.error(
            `Gave up ${mails.length - taken} mails of notification ${notification.id}, which the mail server never took`,
            { error: sendMailLib.reasonOf(sent) }
        )
    }
    nextTryOf.delete(notification.id)
    return { taken, isOver: true }
}

/** @returns The mail to one recipient, and null when it is invalid, which is logged. */
async function mailOf(
    user: UserBasicWithEmail,
    notification: NotificationWithChannel,
    senderAlias: string,
): Promise<MailFor<number> | null> {
    const parsed = notificationMailSchema.safeParse({
        from: senderAlias,
        to: user.email,
        subject: replaceSpecialSymbols(notification.title, user),
        text: [
            replaceSpecialSymbols(notification.message, user),
            linkToNotificationPage(notification.url),
        ].filter(part => part !== null).join('\n\n'),
    })
    if (!parsed.success) {
        logger.warn(
            `Skipped user ${user.id} for notification ${notification.id}, the mail is invalid: ${parsed.error.message}`
        )
        return null
    }

    return {
        recipient: user.id,
        mail: {
            from: parsed.data.from,
            to: parsed.data.to,
            subject: parsed.data.subject,
            html: await wrapInHTML(user, parsed.data.text, notification.channel.name),
            unsubscribe: {
                url: DomainContext.publicUrl(Site.OMEGAWEB, userRoutes.user(user).notifications.href),
                comment: 'Varslingsinnstillinger',
            },
        },
    }
}

/**
 * What it means for a notification what became of its mails. `NONE_TAKEN` is only of the first try, since once the
 * server may have some, those left are `SOME_LEFT` until they are taken or given up.
 */
function outcomeOf(
    sent: SentTo<number>[],
    { isFirstTry, since }: { isFirstTry: boolean, since: number },
): 'DONE' | 'SOME_LEFT' | 'NONE_TAKEN' | 'GIVEN_UP' {
    const serverHas = sendMailLib.serverHas(sent)
    const noneTaken = isFirstTry && serverHas !== 'SOME'
    if (!noneTaken && !sent.some(sendMailLib.isLeft)) return 'DONE'

    const wasNeverThere = isFirstTry && serverHas === 'NONE_SINCE_AWAY'
    if (!wasNeverThere && Date.now() - since >= emailDispatch.maxAgeHours * 60 * 60 * 1000) return 'GIVEN_UP'
    return noneTaken ? 'NONE_TAKEN' : 'SOME_LEFT'
}

/** The items whose key is among `keys`, in the order of those. */
function inOrderOf<Key, Item>(keys: Key[], items: Item[], keyOf: (item: Item) => Key) {
    return keys.flatMap(key => items.filter(item => keyOf(item) === key))
}
