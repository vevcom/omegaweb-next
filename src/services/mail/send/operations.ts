import '@ow-server-only'
import { MailHandler } from './mailHandler'
import { sendMailInternalContract } from './contract'
import { noReplyAddress } from '@/services/mail/domains'
import { defineSubOperation } from '@/services/serviceOperation'
import { render } from '@react-email/render'

/**
 * How the site sends a mail to one, such as a system mail. It is a sub-operation with no authorizer
 * of its own, called by `implementSystemMail` alone. The mails of the notification dispatchers go
 * straight to the mail handler, which answers for each of them.
 * Nobody writes a mail here by hand: correspondence is written in the webmail as an alias, and what
 * goes out to many is a notification.
 */
export const sendMailOperations = {
    sendSystemMail: defineSubOperation(sendMailInternalContract.sendSystemMail, {
        read: false,
        operation: async ({ data }) => {
            await MailHandler.get().toOne.sendOrThrow({
                to: data.to,
                subject: data.subject,
                from: noReplyAddress(),
                html: typeof data.body === 'string' ? data.body : await render(data.body),
            })
        },
    }),
} as const
