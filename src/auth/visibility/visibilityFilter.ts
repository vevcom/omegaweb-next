import type { MembershipFiltered } from '@/services/groups/types'
import type { Prisma } from '@/prisma-generated-pn-types'

/** The rows of one `Visibility` relation the memberships satisfy, the filter half of `checkVisibility`. */
export function visibilityFilter(memberships: MembershipFiltered[]) {
    return {
        requirements: {
            every: {
                conditions: {
                    some: {
                        OR: memberships.map(membership => ({
                            groupId: membership.groupId,
                            OR: [{ order: null }, { order: membership.order }],
                            ...(membership.active ? {} : { onlyActive: false }),
                            ...(membership.admin ? {} : { onlyAdmins: false }),
                        })),
                    }
                }
            }
        }
    } as const satisfies Prisma.VisibilityWhereInput
}

export type VisibilityFilter = ReturnType<typeof visibilityFilter>
