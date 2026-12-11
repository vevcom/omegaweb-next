import { bulkMailsSchema, sendMailDataFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

export const sendMailInternalContract = defineSubContract('sendMailInternal', {
    sendBulkMail: { data: bulkMailsSchema },
    sendSystemMail: { data: sendMailDataFieldSchemas.pick({ to: true, subject: true, body: true }) },
})
