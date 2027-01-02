import { userPartitions } from '@/services/users/constants'
import type { GroupAndOrder } from './types'
import type { Prisma } from '@/prisma-generated-pn-types'

export const revueGroupLib = {
    membershipsOf,
} as const

/**
 * A revue's members of a group are its memberships of the order the group is in the revue with. While the group
 * stands in that order only the active ones are, and once it has moved past it or been pensioned in it every one
 * is, since none is active then. A group has no memberships of an order it has not reached.
 */
function membershipsOf(group: GroupAndOrder, order: number) {
    return membershipsOfOrder({ groupId: group.id, order, onlyActive: group.order === order && !group.pensioned })
}

function membershipsOfOrder({ groupId, order, onlyActive }: {
    groupId: number,
    order: number,
    onlyActive: boolean,
}): Prisma.MembershipWhereInput {
    return { groupId, order, user: userPartitions.unarchived, ...(onlyActive && { active: true }) }
}
