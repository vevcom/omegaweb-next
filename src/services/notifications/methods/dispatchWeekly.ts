import { linkToNotificationPage, replaceSpecialSymbols } from './helpers'
import { weeklyDigest } from './constants'
import { notificationMailSchema } from '@/services/mail/send/schemas'
import { MailHandler } from '@/services/mail/send/mailHandler'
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
            `## ${replaceSpecialSymbols(notification.title, user)}`,
            `*${notification.channel.name}*`,
            replaceSpecialSymbols(notification.message, user),
        ].join('\n')
        const link = linkToNotificationPage(notification.url)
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

    const handover = await MailHandler.get().toMany.sendOne({
        from: parsed.data.from,
        to: parsed.data.to,
        subject: parsed.data.subject,
        html: await wrapInHTML(user, parsed.data.text),
        unsubscribe: {
            url: DomainContext.publicUrl(Site.OMEGAWEB, userRoutes.user(user).notifications.href),
            comment: 'Varslingsinnstillinger',
        },
    })
    if (handover.outcome === 'TAKEN') return 'SENT'

    const { outcome, error } = handover
    if (outcome === 'REFUSED') {
        logger.error(`Skipped the weekly digest of user ${user.id}, the mail server refused it for good`, { error })
        return 'SKIPPED'
    }
    if (outcome === 'UNREACHED') throw error

    logger.warn(`The mail server has not taken the weekly digest of user ${user.id} yet`, { error })
    return 'NOT_NOW'
}
