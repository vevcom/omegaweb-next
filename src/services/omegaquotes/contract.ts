import { omegaquoteDataFieldSchemas, omegaquoteParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import { z } from 'zod'

export const omegaquoteContract = defineContract('omegaquotes', {
    create: {
        params: omegaquoteParamsFieldSchemas.pick({
            userPosterId: true,
        }),
        data: omegaquoteDataFieldSchemas.pick({
            quote: true,
            author: true,
        }),
        authorizer: Require.userId().permission('OMEGAQUOTES_USE'),
    },
    newOmegaquoteNotificationChannel: notificationChannelContract.readSpecial.implement({ authorizer: Require.user() }),
    readPage: {
        params: readPageInputSchemaObject(
            omegaquoteParamsFieldSchemas.pick({
                id: true,
            }),
            z.undefined(),
        ),
        authorizer: Require.permission('OMEGAQUOTES_USE'),
    },
})

export const omegaquoteInternalContract = defineSubContract('omegaquotesInternal', {
    forgetUser: { params: omegaquoteParamsFieldSchemas.pick({ userId: true }) },
})
