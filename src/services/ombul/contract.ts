import { Require } from '@/auth/authorizer/Require'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { defineContract } from '@/services/serviceContract'

export const ombulContract = defineContract('ombul', {
    newOmbulNotificationChannel: notificationChannelContract.readSpecial.implement({ authorizer: Require.user() }),
})
