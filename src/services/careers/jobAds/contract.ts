import { Require } from '@/auth/authorizer/Require'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { categorySearchContract } from '@/services/search/contract'
import { defineContract } from '@/services/serviceContract'

export const jobAdContract = defineContract('careersJobAds', {
    newJobAdNotificationChannel: notificationChannelContract.readSpecial.implement({ authorizer: Require.user() }),
    search: categorySearchContract.search.implement({ authorizer: Require.permission('JOBAD_USE') }),
})
