import { ClassLevelConfig, OmegaMembershipLevelConfig } from './constants'
import type {
    ExpandedGroup,
    ExpandedGroupsOfAllTypes,
    GroupWithDumbRelations,
    GroupWithRelationsNameInferencer,
} from './types'

export const groupLib = {
    inferName,
    inferNameIfValid,
    flattenExpanded,
    find,
    orderOptions,
    expand,
} as const

/**
 * Gives a group a display name based on its group type and the matching type-specific relation.
 */
function inferName(group: GroupWithRelationsNameInferencer): string {
    return inferNameIfValid(group) ?? 'Group with unknown name'
}

/**
 * The display name of a group whose relations are all included but may be missing, or null when the
 * relation its group type needs is not there. Safe in client components, unlike checkGroupValidity,
 * which logs an invalid group on the server.
 */
function inferNameIfValid(
    group: GroupWithDumbRelations<'name', 'name', 'level', 'name', 'omegaMembershipLevel', 'name', 'revueGroup'>
): string | null {
    switch (group.groupType) {
        case 'COMMITTEE':
            return group.committee?.name ?? null
        case 'MANUAL_GROUP':
            return group.manualGroup?.name ?? null
        case 'CLASS':
            return group.class ? ClassLevelConfig[group.class.level].name : null
        case 'INTEREST_GROUP':
            return group.interestGroup?.name ?? null
        case 'OMEGA_MEMBERSHIP_GROUP':
            return group.omegaMembershipGroup
                ? OmegaMembershipLevelConfig[group.omegaMembershipGroup.omegaMembershipLevel].name
                : null
        case 'STUDY_PROGRAMME':
            return group.studyProgramme?.name ?? null
        case 'REVUE_SUB_GROUP':
            return group.revueSubGroup?.revueGroup?.name ?? null
        default:
            return null
    }
}

/**
 * Flattens the per-group-type expanded groups into a single list, dropping the group types the
 * session may not read. Use it where a caller genuinely wants every group it can see at once - a
 * caller that works per group type should index the record instead.
 */
function flattenExpanded(groupsOfAllTypes: ExpandedGroupsOfAllTypes): ExpandedGroup[] {
    return Object.values(groupsOfAllTypes).flatMap(groups => groups ?? [])
}

function find(groups: ExpandedGroup[], groupId: number): ExpandedGroup | undefined {
    return groups.find(group => group.id === groupId)
}

/**
 * The orders a group has actually had active members in, as Select options - from
 * `group.firstOrder` up to and including `group.order`.
 */
function orderOptions(group: ExpandedGroup | undefined) {
    if (!group) return []
    return Array.from(
        { length: group.order - group.firstOrder + 1 },
        (_, offset) => group.firstOrder + offset
    ).map(order => ({ value: order, label: order.toString(), key: order.toString() }))
}

/**
 * A group as the lists show it: how many active members it has, the first order it had members in
 * (its own order if it never had any), and its display name. `groupsExpandedIncluder` reads the
 * first membership and the count with the group, so this does no queries of its own.
 */
function expand(
    { _count, ...group }: GroupWithRelationsNameInferencer & {
        memberships: { order: number }[],
        _count: { memberships: number },
    },
): ExpandedGroup {
    return {
        ...group,
        members: _count.memberships,
        firstOrder: group.memberships[0]?.order ?? group.order,
        name: inferName(group),
    }
}
