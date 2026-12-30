import '@ow-server-only'
import { defaultNotificationAlias } from './constants'
import { MailHandler } from './mailHandler'
import { sendMailInternalContract } from './contract'
import { defineSubOperation } from '@/services/serviceOperation'
import { render } from '@react-email/render'

/**
 * How the site sends a mail to one, such as a system mail. It is a sub-operation with no authorizer
 * of its own, called with `internalCall` by the server code that has a mail to send. The mails of
 * the notification dispatchers go straight to the mail handler, which answers for each of them.
 * Nobody writes a mail here by hand: correspondence is written in the webmail as an alias, and what
 * goes out to many is a notification.
 */
export const sendMailOperations = {
    /**
     * Sends a system mail: one mail to one address due to some system event, such as a forgotten
     * password. Must not be used as a notification.
     */
    sendSystemMail: defineSubOperation(sendMailInternalContract.sendSystemMail, {
        read: false,
        operation: async ({ data }) => {
            await MailHandler.get().toOne.send({
                to: data.to,
                subject: data.subject,
                from: defaultNotificationAlias(),
                html: typeof data.body === 'string' ? data.body : await render(data.body),
            })
        },
    }),
} as const
