import { groupInternalParamsFieldSchemas } from './schemas'
import { groupParamsFieldSchemas } from './subservice/schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'

/** What reads across every group type at once. */
export const groupContract = defineContract('groups', {
    readExpandedOfAllTypes: {
        /** Which types are given is each type's own to say, by the authorizer of its `readExpanded`. */
        authorizer: Require.nothing(),
    },
    readGroupsOfUser: {
        params: groupParamsFieldSchemas.pick({ userId: true }),
        authorizer: Require.userId(),
    },
})

export const groupInternalContract = defineSubContract('groupsInternal', {
    readMembershipsOfUserOfAllTypes: { params: groupInternalParamsFieldSchemas.pick({ userId: true, order: true }) },
    readExpandedOfTypes: { params: groupInternalParamsFieldSchemas.pick({ groupTypes: true }) },
    destroy: { params: groupInternalParamsFieldSchemas.pick({ groupId: true }) },
})
