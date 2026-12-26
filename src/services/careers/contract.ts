import { Require } from '@/auth/authorizer/Require'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { defineContract } from '@/services/serviceContract'

export const careersContract = defineContract('careers', {
    contactorNotificationChannel: notificationChannelContract.readSpecial.implement({ authorizer: Require.user() }),
    /** The channels of the kinds of event that are Contactor's. */
    eventKindNotificationChannels: {
        COMPANY_PRESENTATION: notificationChannelContract.readSpecial.implement({ authorizer: Require.user() }),
        SPEED_INTERVIEW: notificationChannelContract.readSpecial.implement({ authorizer: Require.user() }),
    },
})
