import '@ow-server-only'
import { readExpandedOfAllTypesAuth } from './readExpandedOfAllTypesAuth'
import { groupSchemas } from './schemas'
import { classOperations } from './classes/operations'
import { committeeOperations } from './committees/operations'
import { interestGroupOperations } from './interestGroups/operations'
import { manualGroupOperations } from './manualGroups/operations'
import { omegaMembershipGroupOperations } from './omegaMembershipGroups/operations'
import { revueSubGroupOperations } from './revueSubGroups/operations'
import { studyProgrammeOperations } from './studyProgrammes/operations'
import { defineOperation } from '@/services/serviceOperation'
import { GroupType } from '@/prisma-generated-pn-types'
import type { ExpandedGroup, ExpandedGroupsOfAllTypes } from './types'

/**
 * Each group type's own expanded read. This is the only place that knows about every group type at
 * once - it exists so that the client side group cache can be filled in a single call, without
 * reintroducing a read across all groups.
 */
const groupTypeExpandedReads = {
    CLASS: classOperations.readExpanded,
    COMMITTEE: committeeOperations.readExpanded,
    INTEREST_GROUP: interestGroupOperations.readExpanded,
    MANUAL_GROUP: manualGroupOperations.readExpanded,
    OMEGA_MEMBERSHIP_GROUP: omegaMembershipGroupOperations.readExpanded,
    STUDY_PROGRAMME: studyProgrammeOperations.readExpanded,
    REVUE_SUB_GROUP: revueSubGroupOperations.readExpanded,
} as const satisfies Record<GroupType, (args: { bypassAuth: true }) => Promise<ExpandedGroup[]>>

/**
 * Reads the expanded groups of the group types asked for, which the caller may read each of: a
 * caller asks for `groupTypesReadBy(session)`.
 *
 * A group type not asked for comes back as `null` rather than as an empty list, so that a caller can
 * tell "you have no access to these" apart from "there are none of these".
 */
export const readExpandedOfAllTypes = defineOperation({
    paramsSchema: groupSchemas.params.readExpandedOfAllTypes,
    authorizer: ({ params }) => readExpandedOfAllTypesAuth.data({ groupTypes: params.groupTypes }),
    operation: async ({ params }): Promise<ExpandedGroupsOfAllTypes> => {
        const entries = await Promise.all(
            Object.values(GroupType).map(async groupType => {
                if (!params.groupTypes.includes(groupType)) {
                    return [groupType, null] as const
                }

                // Authorized by this operation's rule, which requires each named type's own readExpanded.
                return [groupType, await groupTypeExpandedReads[groupType]({ bypassAuth: true })] as const
            })
        )

        return Object.fromEntries(entries) as ExpandedGroupsOfAllTypes
    }
})
