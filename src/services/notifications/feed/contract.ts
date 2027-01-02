import { feedDataFieldSchemas, feedParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { defineContract } from '@/services/serviceContract'

export const feedContract = defineContract('feed', {
    readPage: {
        params: readPageInputSchemaObject(
            feedParamsFieldSchemas.pick({ notificationId: true }),
            feedParamsFieldSchemas.pick({ userId: true, archived: true }),
        ),
        authorizer: Require.userId(),
    },
    readUnseen: {
        params: feedParamsFieldSchemas.pick({ userId: true }),
        authorizer: Require.userId(),
    },
    /** Marks those of the notifications that are unseen in the user's own feed. */
    markAsSeen: {
        params: feedParamsFieldSchemas.pick({ userId: true }),
        data: feedDataFieldSchemas.pick({ notificationIds: true }),
        authorizer: Require.userId(),
    },
    archive: {
        params: feedParamsFieldSchemas.pick({ userId: true, notificationId: true }),
        authorizer: Require.userId(),
    },
})
