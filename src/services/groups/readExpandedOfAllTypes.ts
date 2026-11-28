import '@ow-server-only'
import { classAuth } from './classes/auth'
import { committeeAuth } from './committees/auth'
import { interestGroupAuth } from './interestGroups/auth'
import { manualGroupAuth } from './manualGroups/auth'
import { omegaMembershipGroupAuth } from './omegaMembershipGroups/auth'
import { revueSubGroupAuth } from './revueSubGroups/auth'
import { studyProgrammeAuth } from './studyProgrammes/auth'
import { groupOperations } from './operations'
import { defineOperation } from '@/services/serviceOperation'
import { Require } from '@/auth/authorizer/Require'
import type { Authorizer } from '@/auth/authorizer/Authorizer'
import type { GroupType } from '@/prisma-generated-pn-types'
import type { ExpandedGroupsOfAllTypes } from './types'

/**
 * Reads the expanded groups of every group type the session is allowed to see.
 *
 * A group type the session may not read comes back as `null` rather than as an empty list, so that
 * a caller can tell "you have no access to these" apart from "there are none of these". The
 * operation itself requires nothing: what the session may see is decided per group type, by the
 * authorizer of that type's own expanded read. This is the only place that knows about every group
 * type at once, so a page reads every group in a single call.
 */
export const readExpandedOfAllTypes = defineOperation({
    authorizer: () => Require.nothing(),
    read: true,
    operation: async ({ session }): Promise<ExpandedGroupsOfAllTypes> => {
        const groups = await groupOperations.readAllExpanded.internalCall({})
        const ofType = (groupType: GroupType, readExpanded: Authorizer) => (
            readExpanded.auth(session).authorized ? groups.filter(group => group.groupType === groupType) : null
        )

        return {
            CLASS: ofType('CLASS', classAuth.readExpanded),
            COMMITTEE: ofType('COMMITTEE', committeeAuth.readExpanded),
            INTEREST_GROUP: ofType('INTEREST_GROUP', interestGroupAuth.readExpanded),
            MANUAL_GROUP: ofType('MANUAL_GROUP', manualGroupAuth.readExpanded),
            OMEGA_MEMBERSHIP_GROUP: ofType('OMEGA_MEMBERSHIP_GROUP', omegaMembershipGroupAuth.readExpanded),
            STUDY_PROGRAMME: ofType('STUDY_PROGRAMME', studyProgrammeAuth.readExpanded),
            REVUE_SUB_GROUP: ofType('REVUE_SUB_GROUP', revueSubGroupAuth.readExpanded),
        }
    }
})
