import { notificationMethodParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const dispatchedNotification = notificationMethodParamsFieldSchemas.pick({ notificationId: true })

export const notificationMethodInternalContract = defineSubContract('notificationMethodsInternal', {
    dispatchEmail: { params: dispatchedNotification },
    dispatchPush: { params: dispatchedNotification },
    dispatchFeed: { params: dispatchedNotification },
    materializeWeeklyOutbox: { params: notificationMethodParamsFieldSchemas.pick({ before: true }) },
    sendWeeklyMail: {},
})
