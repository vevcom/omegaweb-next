import { linkToNotificationPage, replaceSpecialSymbols } from './helpers'
import { notificationMethodLib } from './lib'
import { notificationMailOf } from './notificationMail'
import { MailHandler } from '@/services/mail/send/mailHandler'
import { sendMailLib } from '@/services/mail/send/lib'
import logger from '@/lib/logger'
import { ServiceError } from '@/services/error'
import type { EmailProgress, EmailStep, NotificationToMail } from './types'
import type { UserBasicWithEmail } from '@/services/users/types'
import type { MailFor, SentTo } from '@/services/mail/send/types'

/** By the id of the notification. Kept in memory alone, so a worker started again sends it to everyone. */
const progressOf = new Map<number, EmailProgress>()

/**
 * Sends a notification as one immediate email per recipient, to those the mail server has not taken it for yet. The
 * recipients are expected to be already resolved, see recipientsWhere. One whose mail is not valid is logged and
 * skipped, since it would fail the same way at every try.
 *
 * It throws, for the worker to try the notification again, when the mail server has none of its mails, also when
 * it refused them for good, since it may then be the server that is wrong and not the addresses.
 *
 * @returns How many mails the mail server took, and whether that was the last of the notification.
 */
export async function sendNotificationEmails(notification: NotificationToMail, users: UserBasicWithEmail[]) {
    const before = progressOf.get(notification.id) ?? { state: 'NONE_OUT', askFirst: [] }
    const sent = await MailHandler.get().toMany.send(await mailsOf(notification, whoToAsk(before, users)))
    const after = notificationMethodLib.afterRound(before, sent, {
        createdAt: notification.createdAt.getTime(),
        now: Date.now(),
    })

    logStep(notification.id, before, after, sent)
    remember(notification.id, after)
    if (after.state === 'NONE_OUT') throw new ServiceError('UNKNOWN ERROR', 'E-posttjeneren tok ingen av e-postene.')
    return { taken: countTaken(sent), isOver: after.state === 'OVER' }
}

function whoToAsk(progress: EmailProgress, users: UserBasicWithEmail[]) {
    if (progress.state === 'SOME_OUT') return inOrderOf(progress.left, users)
    const first = inOrderOf(progress.askFirst, users)
    return [...first, ...users.filter(user => !first.includes(user))]
}

function remember(notificationId: number, step: EmailStep) {
    if (step.state === 'OVER') progressOf.delete(notificationId)
    else progressOf.set(notificationId, step)
}

/** The mails to those whose mail is valid. The log is told of the others. */
async function mailsOf(notification: NotificationToMail, users: UserBasicWithEmail[]): Promise<MailFor<number>[]> {
    const mailTo = notificationMailOf({
        from: notification.channel.mailAlias.address,
        subjectFor: user => replaceSpecialSymbols(notification.title, user),
        textFor: user => [
            replaceSpecialSymbols(notification.message, user),
            linkToNotificationPage(notification.url),
        ].filter(part => part !== null).join('\n\n'),
        channelName: notification.channel.name,
    })
    const mails = await Promise.all(users.map(async user => {
        const made = await mailTo(user)
        if (made.isValid) return [{ recipient: user.id, mail: made.mail }]

        logger.warn(`Skipped user ${user.id} for notification ${notification.id}, the mail is invalid: ${made.problem}`)
        return []
    }))
    return mails.flat()
}

/** Tells the log as mails are first left and as they are given up, and not at each try between. */
function logStep(notificationId: number, before: EmailProgress, after: EmailStep, sent: SentTo<number>[]) {
    const error = sendMailLib.reasonOf(sent)
    if (after.state === 'OVER') {
        if (after.givenUp === 0) return
        logger.error(
            `Gave up ${after.givenUp} mails of notification ${notificationId}, which the mail server never took`,
            { error }
        )
    } else if (before.state === 'NONE_OUT') {
        const triedAgain = after.state === 'SOME_OUT' ? after.left.length : sent.length
        logger.warn(
            `The mail server took ${countTaken(sent)} of ${sent.length} mails of notification ${notificationId}, `
            + `and ${triedAgain} are tried again`,
            { error }
        )
    }
}

function countTaken(sent: SentTo<number>[]) {
    return sent.filter(({ outcome }) => outcome === 'TAKEN').length
}

/** The users whose id is among `ids`, in the order of those. */
function inOrderOf(ids: number[], users: UserBasicWithEmail[]) {
    return ids.flatMap(id => users.filter(user => user.id === id))
}
