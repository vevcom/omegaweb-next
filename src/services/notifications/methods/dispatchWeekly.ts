import { notificationMethodLib } from './lib'
import { weeklyDigest } from './constants'
import { notificationMailSchema } from '@/services/mail/send/schemas'
import { sendMailOperations } from '@/services/mail/send/operations'
import { defaultNotificationAlias } from '@/services/mail/send/constants'
import { wrapInHTML } from '@/lib/email/wrapInHTML'
import logger from '@/lib/logger'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import type { WeeklyDigestNotification } from './types'
import type { UserBasicWithEmail } from '@/services/users/types'

/**
 * Builds the markdown body of one user's weekly digest. The default email template renders the
 * text as markdown, so each notification becomes its own section.
 */
export function buildWeeklyDigestText(user: UserBasicWithEmail, notifications: WeeklyDigestNotification[]) {
    return notifications.map(notification => {
        const section = [
            `## ${notificationMethodLib.replaceSpecialSymbols(notification.title, user)}`,
            `*${notification.channel.name}*`,
            notificationMethodLib.replaceSpecialSymbols(notification.message, user),
        ].join('\n')
        const link = notificationMethodLib.linkToPage(notification.url)
        return link ? `${section}\n\n${link}` : section
    }).join('\n\n')
}

/**
 * Sends one user their weekly digest mail containing the given notifications. The digest spans
 * channels, so it is always sent from the default notification alias rather than a channel's own.
 *
 * A digest that does not validate (e.g. a stored address that is not a valid email), or that the
 * mail server refuses for good, is logged and skipped rather than thrown: it would fail the same
 * way on every retry, so its outbox rows must be let go.
 *
 * @returns What became of the digest. `NOT_NOW` is one the mail server may take later, or was lost with.
 * It throws when the server was not there.
 */
export async function sendWeeklyEmailDigest(
    user: UserBasicWithEmail,
    notifications: WeeklyDigestNotification[],
): Promise<'SENT' | 'SKIPPED' | 'NOT_NOW'> {
    const parsed = notificationMailSchema.safeParse({
        from: defaultNotificationAlias(),
        to: user.email,
        subject: weeklyDigest.subject,
        text: buildWeeklyDigestText(user, notifications),
    })
    if (!parsed.success) {
        logger.warn(`Skipped the weekly digest of user ${user.id}, the mail is invalid: ${parsed.error.message}`)
        return 'SKIPPED'
    }

    const { refused, isAway, notNow, reason } = await sendMailOperations.sendBulkMail.internalCall({
        data: [{
            from: parsed.data.from,
            to: parsed.data.to,
            subject: parsed.data.subject,
            html: await wrapInHTML(user, parsed.data.text),
            list: {
                unsubscribe: {
                    url: DomainContext.publicUrl(Site.OMEGAWEB, userRoutes.user(user).notifications.href),
                    comment: 'Varslingsinnstillinger'
                },
            },
        }],
    })
    if (refused > 0) {
        logger.warn(`Skipped the weekly digest of user ${user.id}, the mail server refused it for good`)
        return 'SKIPPED'
    }
    if (isAway) throw reason

    if (notNow.length > 0) {
        logger.warn(`The mail server has not taken the weekly digest of user ${user.id} yet`, { error: reason })
        return 'NOT_NOW'
    }

    return 'SENT'
}
