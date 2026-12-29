import '@ow-server-only'
import { assertGroupValidity } from './assertGroupValidity'
import { withNameRelations } from './withNameRelations'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { userPartitions } from '@/services/users/constants'
import { inferGroupName } from '@/lib/groups/inferGroupName'
import type { RowOf } from '@/prisma/types'
import type { ExpandedGroup } from './types'

/** Includes what {@link expandGroup} makes the group of. */
export const withExpansion = prisma8Of(root).orm.public.Group.fragment(groups => groups
    .with(withNameRelations)
    .include('memberships', memberships => memberships.combine({
        firstOrder: memberships.min('order'),
        members: memberships
            .where({ active: true })
            .where(({ user }) => user.some(userPartitions.unarchived))
            .count(),
    })))

/**
 * A group as the lists show it: how many active members it has, the first order it had members in
 * (its own order if it never had any), and its display name.
 */
export function expandGroup({ memberships, ...row }: RowOf<typeof withExpansion>): ExpandedGroup {
    const group = assertGroupValidity(row)
    return {
        ...group,
        members: memberships.members,
        firstOrder: memberships.firstOrder ?? group.order,
        name: inferGroupName(group),
    }
}
