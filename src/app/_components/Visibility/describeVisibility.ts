import { texts } from './texts'
import { findGroup } from '@/lib/groups/groupOptions'
import { MigratedStraightAwayOnIncrement } from '@/services/omegaOrder/constants'
import type { VisibilityCondition, VisibilityMatrix } from '@/services/visibility/types'
import type { ExpandedGroup } from '@/services/groups/types'
import type { GroupType } from '@/prisma-generated-pn-types'
import type { LanguageText, PickText } from '@/lib/languages'

/**
 * The group types of which someone holds one group at a time among their active memberships, and
 * where `perOrder` one group at each order too, with what the editor warns of a list that asks for two.
 */
const heldOneAtATime: Partial<Record<GroupType, { perOrder: boolean, warning: LanguageText }>> = {
    CLASS: {
        perOrder: true,
        warning: texts.oneClassAtATime,
    },
    OMEGA_MEMBERSHIP_GROUP: {
        perOrder: false,
        warning: texts.oneMembershipAtATime,
    },
}

/**
 * Who passes a visibility, in words: "Alle", "Ingen", or the groups, as in "Arrkom (aktive) eller
 * Styret (108. orden) som også er i 3. klasse (aktive)". Every place that says who a visibility lets
 * in says it with this. `everyone` is for an authorizer that asks more than the visibility of those who
 * pass one without requirements, such as "Alle som er logget inn" where it takes a user.
 */
export function describeVisibility(
    visibility: VisibilityMatrix,
    groups: ExpandedGroup[],
    pickText: PickText,
    { everyone = texts.everyone }: { everyone?: LanguageText } = {},
): string {
    if (visibility.requirements.length === 0) return pickText(everyone)
    // A list with no groups in it passes no one.
    if (visibility.requirements.some(requirement => requirement.conditions.length === 0)) return pickText(texts.nobody)
    return visibility.requirements
        .map(requirement => listNames(requirement.conditions.map(condition => (
            `${groupNameOf(condition, groups, pickText)} (${describeMemberships(condition, pickText)})`
        )), pickText))
        .join(pickText(texts.whoAreAlsoIn))
}

/**
 * Which memberships of its group a condition lets in, as in "aktive", "108. orden" or "107. orden,
 * aktive administratorer". "alle ordener" is said only where nothing narrows the order, since the
 * active members are of any order already.
 */
export function describeMemberships(condition: VisibilityCondition, pickText: PickText): string {
    return [ordersOf(condition), whichMembersOf(condition)].flatMap(part => (part ? [pickText(part)] : [])).join(', ')
}

export function groupNameOf(condition: VisibilityCondition, groups: ExpandedGroup[], pickText: PickText) {
    return findGroup(groups, condition.groupId)?.name ?? pickText(texts.unknownGroup(condition.groupId))
}

/** What the editor warns of a visibility that lets no one in, though it can still be saved. */
export function visibilityWarnings(
    visibility: VisibilityMatrix,
    groups: ExpandedGroup[],
    pickText: PickText,
): string[] {
    return Array.from(new Set([
        ...contradictingListsWarnings(visibility, groups),
        ...noActiveMembersWarnings(visibility, groups),
    ].map(warning => pickText(warning))))
}

function ordersOf({ order, onlyActive }: VisibilityCondition) {
    if (order !== null) return texts.ofOrder(order)
    return onlyActive ? undefined : texts.ofAllOrders
}

function whichMembersOf({ onlyActive, onlyAdmins }: VisibilityCondition) {
    if (onlyActive) return onlyAdmins ? texts.activeAdministrators : texts.active
    return onlyAdmins ? texts.administrators : undefined
}

function listNames(names: string[], pickText: PickText) {
    if (names.length < 2) return names.join('')
    return [names.slice(0, -1).join(', '), names[names.length - 1]].join(pickText(texts.or))
}

/**
 * Someone holds one class at a time, so lists of nothing but classes must share a class to all pass.
 * That holds for lists of the active members, and for lists of one and the same order. The same goes
 * for the active members of Omega's membership groups.
 */
function contradictingListsWarnings(visibility: VisibilityMatrix, groups: ExpandedGroup[]) {
    const listsBySlot = new Map<string, { warning: LanguageText, lists: VisibilityCondition[][] }>()
    visibility.requirements.forEach(({ conditions }) => {
        const slots = conditions.map(condition => slotOf(condition, groups))
        const slot = slots[0]
        if (!slot || slots.some(other => other?.key !== slot.key)) return
        const entry = listsBySlot.get(slot.key) ?? { warning: slot.warning, lists: [] }
        listsBySlot.set(slot.key, { ...entry, lists: [...entry.lists, conditions] })
    })
    return Array.from(listsBySlot.values()).filter(({ lists }) => lists.length > 1 && !lists[0].some(
        ({ groupId }) => lists.every(conditions => conditions.some(condition => condition.groupId === groupId))
    )).map(({ warning }) => warning)
}

/** The one group of a type someone can be in at a time that a condition asks for, if it asks for one. */
function slotOf(condition: VisibilityCondition, groups: ExpandedGroup[]) {
    const groupType = findGroup(groups, condition.groupId)?.groupType
    const rule = groupType && heldOneAtATime[groupType]
    if (!rule) return null
    if (condition.onlyActive) return { key: `${groupType}-active`, warning: rule.warning }
    if (condition.order !== null && rule.perOrder) return { key: `${groupType}-${condition.order}`, warning: rule.warning }
    return null
}

/** A group migrated by hand holds active memberships only of its own current order. */
function noActiveMembersWarnings(visibility: VisibilityMatrix, groups: ExpandedGroup[]) {
    return visibility.requirements.flatMap(({ conditions }) => conditions).flatMap(condition => {
        const group = findGroup(groups, condition.groupId)
        if (
            !group || !condition.onlyActive || condition.order === null || condition.order === group.order
            || MigratedStraightAwayOnIncrement[group.groupType]
        ) return []
        return [texts.noActiveInOrder(group, condition.order)]
    })
}
