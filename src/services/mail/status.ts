import '@ow-server-only'
import { mailServer, sendsThroughMailServer } from './send/constants'
import { mailServerAdmin, mailServerIsManaged } from '@/lib/mailServerSync/constants'
import { greetMailServer } from '@/lib/smtp/greetMailServer'
import { checksOf, defineStatus, urlAnswers } from '@vevcom/status'

export const mailStatus = defineStatus({ name: 'mail', title: 'E-post' }, checksOf({
    /** Greets the server the app sends through, and hands it no mail. */
    sending: {
        isUsed: sendsThroughMailServer,
        check: ({ limitMs }) => greetMailServer(mailServer, limitMs),
    },
    /** The API the addresses are kept in step through. */
    management: urlAnswers({ isUsed: mailServerIsManaged, base: mailServerAdmin.url }),
}))
