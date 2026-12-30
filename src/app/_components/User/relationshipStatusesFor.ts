import '@ow-server-only'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { runCapability } from '@/auth/authorizer/capabilities'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { RelationshipStatuses } from '@/services/users/types'

/**
 * The relationship status of the members a page shows the cards of, for its operation to read. It is none of them for
 * a visitor who may see the members and not their profiles, as one who only administrates the group.
 */
export async function relationshipStatusesFor(
    session: SessionMaybeUser,
    members: { userId: number }[],
): Promise<RelationshipStatuses> {
    if (!runCapability(session, { capability: userCapabilities.readRelationshipStatuses }).authorized) return {}
    return userServerCapabilities.readRelationshipStatuses({ params: { userIds: members.map(({ userId }) => userId) } })
}
