import { versionsDataFieldSchemas, versionsParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import { z } from 'zod'

export const versionsContract = defineContract('versions', {
    readCurrent: {
        authorizer: Require.nothing(),
    },
    readPage: {
        params: readPageInputSchemaObject(
            versionsParamsFieldSchemas.pick({ version: true }),
            z.undefined(),
        ),
        authorizer: Require.nothing(),
    },
    readRepositoryUrl: {
        authorizer: Require.nothing(),
    },
    newReleaseNotificationChannel: notificationChannelContract.readSpecial.implement({ authorizer: Require.user() }),
})

export const versionsInternalContract = defineSubContract('versionsInternal', {
    bake: {
        params: versionsParamsFieldSchemas.pick({ directory: true }),
        data: versionsDataFieldSchemas.pick({ repositoryUrl: true, currentTag: true, releases: true }),
    },
    announceCurrent: {},
})
