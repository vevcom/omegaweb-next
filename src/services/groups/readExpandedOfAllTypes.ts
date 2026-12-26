import '@ow-server-only'
import { assertGroupValidity } from './assertGroupValidity'
import { groupsExpandedIncluder } from './constants'
import { groupContract } from './contract'
import { expandGroup } from './expandGroup'
import { defineOperation } from '@/services/serviceOperation'
import type { GroupType } from '@/prisma-generated-pn-types'
import type { ExpandedGroupsOfAllTypes } from './types'

/**
 * Reads the expanded groups of the group types asked for, which the caller may read each of: a
 * caller asks for `groupTypesReadBy(session)`. It is one read, however many types are asked for, and
 * gives the groups of a type as that type's own `readExpanded` does.
 *
 * A group type not asked for comes back as `null` rather than as an empty list, so that a caller can
 * tell "you have no access to these" apart from "there are none of these".
 */
export const readExpandedOfAllTypes = defineOperation(groupContract.readExpandedOfAllTypes, {
    read: true,
    authorizerData: ({ params }) => ({ groupTypes: params.groupTypes }),
    operation: async ({ prisma, params }): Promise<ExpandedGroupsOfAllTypes> => {
        const groups = await prisma.group.findMany({
            where: { groupType: { in: params.groupTypes } },
            include: groupsExpandedIncluder,
            orderBy: { id: 'asc' },
        })
        const expanded = groups.map(({ _count, ...group }) => expandGroup({ ...assertGroupValidity(group), _count }))
        const ofType = (groupType: GroupType) => (
            params.groupTypes.includes(groupType) ? expanded.filter(group => group.groupType === groupType) : null
        )

        return {
            CLASS: ofType('CLASS'),
            COMMITTEE: ofType('COMMITTEE'),
            INTEREST_GROUP: ofType('INTEREST_GROUP'),
            MANUAL_GROUP: ofType('MANUAL_GROUP'),
            OMEGA_MEMBERSHIP_GROUP: ofType('OMEGA_MEMBERSHIP_GROUP'),
            STUDY_PROGRAMME: ofType('STUDY_PROGRAMME'),
            REVUE_SUB_GROUP: ofType('REVUE_SUB_GROUP'),
        }
    }
})
