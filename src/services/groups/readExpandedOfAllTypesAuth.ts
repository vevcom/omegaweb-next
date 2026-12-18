import { classAuth } from './classes/auth'
import { committeeAuth } from './committees/auth'
import { interestGroupAuth } from './interestGroups/auth'
import { manualGroupAuth } from './manualGroups/auth'
import { omegaMembershipGroupAuth } from './omegaMembershipGroups/auth'
import { revueSubGroupAuth } from './revueSubGroups/auth'
import { studyProgrammeAuth } from './studyProgrammes/auth'
import { Require } from '@/auth/authorizer/Require'
import { GroupType } from '@/prisma-generated-pn-types'
import type { Authorizer } from '@/auth/authorizer/Authorizer'
import type { SessionMaybeUser } from '@/auth/session/Session'

/**
 * The rules of `readExpandedOfAllTypes`, apart from the groups' `auth.ts`, which every group type's
 * own auth imports: this file imports them.
 */
const readExpanded: Record<GroupType, Authorizer> = {
    CLASS: classAuth.readExpanded,
    COMMITTEE: committeeAuth.readExpanded,
    INTEREST_GROUP: interestGroupAuth.readExpanded,
    MANUAL_GROUP: manualGroupAuth.readExpanded,
    OMEGA_MEMBERSHIP_GROUP: omegaMembershipGroupAuth.readExpanded,
    STUDY_PROGRAMME: studyProgrammeAuth.readExpanded,
    REVUE_SUB_GROUP: revueSubGroupAuth.readExpanded,
}

/** Each group type named, as `groupTypes`, takes the rule of its own expanded read. */
export const readExpandedOfAllTypesAuth = Require.custom<{ groupTypes: GroupType[] }>(({ session, groupTypes }) => (
    groupTypes.every(groupType => readExpanded[groupType].auth(session).authorized)
))

/** The group types whose groups the session may read, for a page to ask `readExpandedOfAllTypes` for. */
export function groupTypesReadBy(session: SessionMaybeUser): GroupType[] {
    return Object.values(GroupType).filter(groupType => readExpanded[groupType].auth(session).authorized)
}
