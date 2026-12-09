import { readExpanded } from './readExpandedOfAllTypesAuth'
import { groupParamsFieldSchemas } from './subservice/schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'
import type { GroupType } from '@/prisma-generated-pn-types'

/** What reads across every group type at once. */
export const groupContract = defineContract('groups', {
    readExpandedOfAllTypes: {
        params: groupParamsFieldSchemas.pick({ groupTypes: true }),
        /** Each group type named, as `groupTypes`, takes the rule of its own expanded read. */
        authorizer: Require.custom<{ groupTypes: GroupType[] }>(({ session, groupTypes }) => (
            groupTypes.every(groupType => readExpanded[groupType].auth(session).authorized)
        )),
    },
})
