import { linkToNotificationPage, replaceSpecialSymbols } from './helpers'
import { notificationMethodLib } from './lib'
import { notificationMailOf } from './notificationMail'
import { MailHandler } from '@/services/mail/send/mailHandler'
import { sendMailLib } from '@/services/mail/send/lib'
import logger from '@/lib/logger'
import type { DispatchOutcome, EmailProgress, EmailStep, NotificationToMail } from './types'
import type { UserBasicWithEmail } from '@/services/users/types'
import type { MailFor, SentTo } from '@/services/mail/send/types'

/** In memory alone, so a worker that is started again sends a notification to everyone. */
const progressByNotificationId = new Map<number, EmailProgress>()

/**
 * A notification whose every mail is refused for good is tried again, since it may then be the server that is wrong and
 * not the addresses.
 */
export async function sendNotificationEmails(
    notification: NotificationToMail,
    users: UserBasicWithEmail[],
): Promise<DispatchOutcome> {
    const before = progressByNotificationId.get(notification.id) ?? { state: 'NONE_OUT', askFirst: [] }
    const mails = await validMailsOrNoneWhenTooLate(notification, before, users)
    const sent = await MailHandler.get().toMany.send(mails)
    const after = notificationMethodLib.afterRound(before, sent, {
        createdAt: notification.createdAt.getTime(),
        now: Date.now(),
    })

    remember(notification.id, after)
    logStep(notification.id, before, after, sent)
    return { state: after.state, reached: countTaken(sent) }
}

function whoToAsk(progress: EmailProgress, users: UserBasicWithEmail[]) {
    if (progress.state === 'SOME_OUT') return usersInOrderOf(progress.askOnly, users)
    const first = usersInOrderOf(progress.askFirst, users)
    return [...first, ...users.filter(user => !first.includes(user))]
}

function remember(notificationId: number, step: EmailStep) {
    const noOneLeft: EmailProgress = { state: 'SOME_OUT', askOnly: [], since: Date.now() }
    progressByNotificationId.set(notificationId, step.state === 'OVER' ? noOneLeft : step)
}

/** Only once the notification is written down as over. Until then a try finds no one left to ask, and mails no one again. */
export function forgetProgress(notificationId: number) {
    progressByNotificationId.delete(notificationId)
}

async function validMailsOrNoneWhenTooLate(
    notification: NotificationToMail,
    before: EmailProgress,
    users: UserBasicWithEmail[],
) {
    try {
        return await validMailsOf(notification, whoToAsk(before, users))
    } catch (error) {
        const times = { createdAt: notification.createdAt.getTime(), now: Date.now() }
        const mayBeTriedAgain = !notificationMethodLib.isTooLate(before, times)
        if (mayBeTriedAgain) throw error

        logger.error(`Gave up the mails of notification ${notification.id}, which could not be made`, { error })
        return []
    }
}

async function validMailsOf(notification: NotificationToMail, users: UserBasicWithEmail[]): Promise<MailFor<number>[]> {
    const mailTo = notificationMailOf({
        from: notification.channel.mailAlias.address,
        subjectFor: user => replaceSpecialSymbols(notification.title, user),
        markdownFor: user => [
            replaceSpecialSymbols(notification.message, user),
            linkToNotificationPage(notification.url),
        ].filter(part => part !== null).join('\n\n'),
        channelName: notification.channel.name,
    })
    const tries = await Promise.all(users.map(user => mailTo(user).then(
        made => ({ user, made }),
        (error: unknown) => ({ user, error }),
    )))
    const couldBeMade = tries.filter(tried => 'made' in tried)
    const couldNotBeMade = tries.filter(tried => 'error' in tried)
    const mails = couldBeMade.flatMap(({ user, made }) => {
        if (made.isValid) return [{ recipient: user.id, mail: made.mail }]

        logger.warn(`Skipped user ${user.id} for notification ${notification.id}, the mail is invalid: ${made.problem}`)
        return []
    })

    const thereIsNoneToSend = mails.length === 0 && couldNotBeMade.length > 0
    if (thereIsNoneToSend) throw couldNotBeMade[0].error
    couldNotBeMade.forEach(({ user, error }) => {
        logger.error(`Skipped user ${user.id} for notification ${notification.id}, the mail could not be made`, { error })
    })
    return mails
}

function logStep(notificationId: number, before: EmailProgress, after: EmailStep, sent: SentTo<number>[]) {
    const error = sendMailLib.reasonOf(sent)
    const taken = `The mail server took ${countTaken(sent)} of ${sent.length} mails of notification ${notificationId}`

    const someAreFirstLeft = after.state === 'SOME_OUT' && before.state === 'NONE_OUT'

    if (after.state === 'NONE_OUT') {
        logger.error(`${taken}, and ${sent.length} are tried again`, { error })
    } else if (someAreFirstLeft) {
        logger.warn(`${taken}, and ${after.askOnly.length} are tried again`, { error })
    } else if (after.state === 'OVER' && after.givenUp > 0) {
        logger.error(
            `Gave up ${after.givenUp} mails of notification ${notificationId}, which the mail server never took`,
            { error }
        )
    }
}

function countTaken(sent: SentTo<number>[]) {
    return sent.filter(({ outcome }) => outcome === 'TAKEN').length
}

function usersInOrderOf(ids: number[], users: UserBasicWithEmail[]) {
    return ids.flatMap(id => users.filter(user => user.id === id))
}
