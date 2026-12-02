import { eventTagDataFieldSchemas, eventTagParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

const eventTag = eventTagDataFieldSchemas.pick({
    name: true,
    description: true,
    color: true,
})

const eventTagId = eventTagParamsFieldSchemas.pick({
    id: true,
})

export const eventTagContract = defineContract('eventTags', {
    create: {
        data: eventTag,
        authorizer: Require.permission('EVENT_ADMIN'),
    },
    readSpecial: {
        params: eventTagParamsFieldSchemas.pick({
            special: true,
        }),
        authorizer: Require.nothing(),
    },
    read: {
        params: eventTagId,
        authorizer: Require.nothing(),
    },
    readAll: {
        authorizer: Require.nothing(),
    },
    update: {
        params: eventTagId,
        data: eventTag.partial(),
        authorizer: Require.permission('EVENT_ADMIN'),
    },
    destroy: {
        params: eventTagId,
        authorizer: Require.permission('EVENT_ADMIN'),
    },
})
