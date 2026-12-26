import { readExpanded } from './readExpandedOfAllTypesAuth'
import { groupInternalParamsFieldSchemas } from './schemas'
import { groupParamsFieldSchemas } from './subservice/schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import type { GroupType } from '@/prisma-generated-pn-types'

/** What reads across every group type at once. */
export const groupContract = defineContract('groups', {
    readExpandedOfAllTypes: {
        params: groupParamsFieldSchemas.pick({ groupTypes: true }),
        /** Each group type named, as `groupTypes`, takes the authorizer of its own expanded read. */
        authorizer: Require.custom<{ groupTypes: GroupType[] }>(({ session, groupTypes }) => (
            groupTypes.every(groupType => readExpanded[groupType].auth(session).authorized)
        )),
    },
    readGroupsOfUser: {
        params: groupParamsFieldSchemas.pick({ userId: true }),
        authorizer: Require.userId(),
    },
})

export const groupInternalContract = defineSubContract('groupsInternal', {
    readMembershipsOfUserOfAllTypes: { params: groupInternalParamsFieldSchemas.pick({ userId: true, order: true }) },
    destroy: { params: groupInternalParamsFieldSchemas.pick({ groupId: true }) },
})
