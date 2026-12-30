import { linkToNotificationPage, replaceSpecialSymbols } from './helpers'
import { weeklyDigest } from './constants'
import { notificationMethodLib } from './lib'
import { notificationMailOf } from './notificationMail'
import { MailHandler } from '@/services/mail/send/mailHandler'
import { noReplyAddress } from '@/services/mail/domains'
import logger from '@/lib/logger'
import type { DigestFate, DigestTry, WeeklyDigest, WeeklyDigestNotification } from './types'
import type { Handover } from '@/lib/smtp/types'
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
 * Sends one user their weekly digest, from the address no one answers, since it spans channels. One whose mail is not
 * valid, such as for a stored address that is none, is skipped, since it would fail the same way at every try.
 *
 * @param now - When the run of the digests began, which its age is counted to.
 */
export async function sendWeeklyDigest({ user, entries }: WeeklyDigest, now: number): Promise<DigestTry> {
    const mailTo = notificationMailOf({
        from: noReplyAddress(),
        subjectFor: () => weeklyDigest.subject,
        textFor: reader => buildWeeklyDigestText(reader, entries.map(({ notification }) => notification)),
    })
    const made = await mailTo(user)
    if (!made.isValid) {
        logger.warn(`Skipped the weekly digest of user ${user.id}, the mail is invalid: ${made.problem}`)
        return { fate: 'SKIPPED' }
    }

    const handover = await MailHandler.get().toMany.sendOne(made.mail)
    const fate = notificationMethodLib.digestAfterTry(handover.outcome, {
        newestQueuedAt: Math.max(...entries.map(({ createdAt }) => createdAt.getTime())),
        now,
    })
    logNotTaken(user.id, handover, fate)
    if (fate !== 'KEPT') return { fate }

    return {
        fate,
        reason: handover.outcome === 'UNREACHED'
            ? handover.error
            : new Error(`the mail server has not taken the one of user ${user.id} yet`),
    }
}

function logNotTaken(userId: number, handover: Handover, fate: DigestFate) {
    if (handover.outcome === 'REFUSED') {
        logger.error(
            `Skipped the weekly digest of user ${userId}, the mail server refused it for good`,
            { error: handover.error }
        )
    }
    if (handover.outcome === 'NOT_NOW' || handover.outcome === 'LOST') {
        logger.warn(`The mail server has not taken the weekly digest of user ${userId} yet`, { error: handover.error })
    }
    if (fate === 'GIVEN_UP') {
        logger.error(`Gave up the weekly digest of user ${userId}, which the mail server never took`)
    }
}
