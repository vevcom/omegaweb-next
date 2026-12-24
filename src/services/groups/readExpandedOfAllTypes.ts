import '@ow-server-only'
import { groupContract } from './contract'
import { groupOperations } from './operations'
import { classOperations } from './classes/operations'
import { committeeOperations } from './committees/operations'
import { interestGroupOperations } from './interestGroups/operations'
import { manualGroupOperations } from './manualGroups/operations'
import { omegaMembershipGroupOperations } from './omegaMembershipGroups/operations'
import { revueSubGroupOperations } from './revueSubGroups/operations'
import { studyProgrammeOperations } from './studyProgrammes/operations'
import { GroupType } from '@/prisma-generated-pn-types'
import { defineForward } from '@/services/serviceOperation'

const readExpandedOf = {
    CLASS: classOperations.readExpanded,
    COMMITTEE: committeeOperations.readExpanded,
    INTEREST_GROUP: interestGroupOperations.readExpanded,
    MANUAL_GROUP: manualGroupOperations.readExpanded,
    OMEGA_MEMBERSHIP_GROUP: omegaMembershipGroupOperations.readExpanded,
    STUDY_PROGRAMME: studyProgrammeOperations.readExpanded,
    REVUE_SUB_GROUP: revueSubGroupOperations.readExpanded,
} satisfies Record<GroupType, unknown>

/**
 * The expanded groups of each group type whose own `readExpanded` lets the one who asks in, as that read gives
 * them, and `null` for each other type, so "you have no access to these" is told apart from "there are none of
 * these". It asks those reads whom they let in and enters none, since the groups of every type are one read.
 */
export const readExpandedOfAllTypes = defineForward(groupContract.readExpandedOfAllTypes, {
    forward: async ({ mayEnter }) => {
        const mayRead = await Promise.all(Object.values(GroupType).map(async groupType => (
            await mayEnter(readExpandedOf[groupType]) ? [groupType] : []
        )))
        return groupOperations.readExpandedOfTypes.internalCall({ params: { groupTypes: mayRead.flat() } })
    },
})
