import '@ow-server-only'
import { readExpandedOfAllTypesAuth } from './readExpandedOfAllTypesAuth'
import { groupSchemas } from './schemas'
import { groupOperations } from './operations'
import { defineOperation } from '@/services/serviceOperation'
import type { GroupType } from '@/prisma-generated-pn-types'
import type { ExpandedGroupsOfAllTypes } from './types'

/**
 * Reads the expanded groups of the group types asked for, which the caller may read each of: a page
 * asks for `groupTypesReadBy(session)`.
 *
 * A group type not asked for comes back as `null` rather than as an empty list, so that a caller can
 * tell "you have no access to these" apart from "there are none of these". This is the only place
 * that knows about every group type at once, so a page reads every group in a single call.
 */
export const readExpandedOfAllTypes = defineOperation({
    paramsSchema: groupSchemas.params.readExpandedOfAllTypes,
    authorizer: ({ params }) => readExpandedOfAllTypesAuth.data({ groupTypes: params.groupTypes }),
    read: true,
    operation: async ({ params }): Promise<ExpandedGroupsOfAllTypes> => {
        const groups = await groupOperations.readAllExpanded.internalCall({})
        const ofType = (groupType: GroupType) => (
            params.groupTypes.includes(groupType) ? groups.filter(group => group.groupType === groupType) : null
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
