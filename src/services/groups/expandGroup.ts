import { inferGroupName } from '@/lib/groups/inferGroupName'
import type { ExpandedGroup, GroupWithRelationsNameInferencer } from './types'

/**
 * A group as the lists show it: how many active members it has, the first order it had members in
 * (its own order if it never had any), and its display name. `groupsExpandedIncluder` reads the
 * first membership and the count with the group, so this does no queries of its own.
 */
export function expandGroup(
    { _count, ...group }: GroupWithRelationsNameInferencer & {
        memberships: { order: number }[],
        _count: { memberships: number },
    },
): ExpandedGroup {
    return {
        ...group,
        members: _count.memberships,
        firstOrder: group.memberships[0]?.order ?? group.order,
        name: inferGroupName(group),
    }
}
