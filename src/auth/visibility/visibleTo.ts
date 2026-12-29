import type { SessionMaybeUser } from '@/auth/session/Session'
import type { MembershipFiltered } from '@/services/groups/types'

/** What the authorizer of a list hands it: whose memberships a row must be visible to. */
export type VisibleTo = { visibleTo: MembershipFiltered[] }

/** For `.filter()` of an authorizer. The operation makes the condition with `levelPassedBy`. */
export const visibleTo = ({ session }: { session: SessionMaybeUser }): VisibleTo => ({ visibleTo: session.memberships })
