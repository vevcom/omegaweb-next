import { sendMailDataFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'
import type { z } from 'zod'

export const sendMailInternalContract = defineSubContract('sendMailInternal', {
    sendSystemMail: { data: sendMailDataFieldSchemas.pick({ to: true, subject: true, body: true }) },
})

/** What the operations of one system mail take: what the mail is about. */
export function systemMailInternalContract<About extends z.ZodType<object>>(about: About) {
    return defineSubContract('systemMailInternal', {
        send: { data: about },
        sendOrLog: { data: about },
    })
}
