import { linkToNotificationPage, replaceSpecialSymbols } from './helpers'
import { emailDispatch } from './constants'
import { notificationMailSchema } from '@/services/mail/send/schemas'
import { sendMailOperations } from '@/services/mail/send/operations'
import { defaultNotificationAlias } from '@/services/mail/send/constants'
import { wrapInHTML } from '@/lib/email/wrapInHTML'
import logger from '@/lib/logger'
import { ServiceError } from '@/services/error'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import type { NotificationWithChannel } from './types'
import type { UserBasicWithEmail } from '@/services/users/types'
import type Mail from 'nodemailer/lib/mailer'

/**
 * The users whose mail the mail server would not take yet though it has taken those of others, by the id of the
 * notification, and since when. The database holds no such thing, so a worker that is started again sends the
 * notification to everyone.
 */
const leftOf = new Map<number, { userIds: Set<number>, since: number }>()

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
 * has taken some, only those left are tried again, see `leftOf`, which the log is told as they are left and
 * as they are given up and not at each try. `emailDispatch` says when they are given up.
 *
 * @returns How many mails the mail server took, and whether that was the last of the notification.
 */
export async function sendNotificationEmails(
    senderAddress: string | null,
    notification: NotificationWithChannel,
    users: UserBasicWithEmail[]
) {
    const senderAlias = senderAddress ?? defaultNotificationAlias()
    const left = leftOf.get(notification.id)
    const recipients = left ? users.filter(user => left.userIds.has(user.id)) : users

    const mails = (await Promise.all(recipients.map(async user => {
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

        const mail = {
            from: parsed.data.from,
            to: parsed.data.to,
            subject: parsed.data.subject,
            html: await wrapInHTML(user, parsed.data.text, notification.channel.name),
            list: {
                unsubscribe: {
                    url: DomainContext.publicUrl(Site.OMEGAWEB, userRoutes.user(user).notifications.href),
                    comment: 'Varslingsinnstillinger'
                },
            }
        } satisfies Mail.Options
        return { userId: user.id, mail }
    }))).filter(mail => mail !== null)

    const { taken, refused, notNow, reason } = await sendMailOperations.sendBulkMail.internalCall({
        data: mails.map(({ mail }) => mail),
    })
    const hasTakenSome = taken > 0 || left !== undefined
    const isDone = mails.length === 0 || (hasTakenSome && notNow.length === 0)
    if (!isDone) {
        const since = left?.since ?? (taken > 0 ? Date.now() : notification.createdAt.getTime())
        const isTooOld = Date.now() - since >= emailDispatch.maxAgeHours * 60 * 60 * 1000
        if (!isTooOld) {
            if (!left) {
                logger.warn(
                    `The mail server took ${taken} of ${mails.length} mails of notification ${notification.id}, `
                    + `and ${hasTakenSome ? notNow.length : mails.length} are tried again`,
                    { error: reason }
                )
            }
            if (!hasTakenSome) throw new ServiceError('UNKNOWN ERROR', 'E-posttjeneren tok ingen av e-postene.')
            const addresses = new Set(notNow.map(mail => mail.to))
            const userIds = mails.filter(({ mail }) => addresses.has(mail.to)).map(({ userId }) => userId)
            leftOf.set(notification.id, { userIds: new Set(userIds), since })
            return { taken, isOver: false }
        }
        logger.error(
            `Gave up ${refused + notNow.length} mails of notification ${notification.id}, which the mail server never took`,
            { error: reason }
        )
    }
    leftOf.delete(notification.id)
    return { taken, isOver: true }
}
