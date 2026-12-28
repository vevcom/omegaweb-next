import '@ow-server-only'
import { AccountDeletedTemplate } from '@/lib/email/templates/accountDeleted'
import { sendMailOperations } from '@/services/mail/send/operations'
import logger from '@/lib/logger'
import type { UserBasicWithEmail } from '@/services/users/types'

/**
 * Tells a user who asked for their account to be deleted that it is, once it is. A failure is only
 * logged: the account is gone already.
 */
export async function sendAccountDeletedMail(user: UserBasicWithEmail) {
    try {
        await sendMailOperations.sendSystemMail.internalCall({
            data: {
                to: user.email,
                subject: 'Brukeren din er slettet',
                body: <AccountDeletedTemplate user={user} />,
            },
        })
    } catch (error) {
        logger.error('Failed to tell a user that the account they asked to have deleted is', { error })
    }
}
