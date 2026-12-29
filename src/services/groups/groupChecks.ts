import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { and } from '@prisma/orm-postgres/orm-client'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { GroupType } from '@/prisma-generated-pn-types'
import type { FieldsOf } from '@/prisma/types'
import type { Contract } from '@/prisma8-generated/contract.d'
import type { Condition } from '@prisma/orm-postgres/orm-client'

/**
 * Whether the group is of the given type. Used as the ownership check of every common operation:
 * a group type's implementation must never be able to reach a group of another type through it.
 */
export async function isGroupOfType(
    prisma: PrismaPossibleTransaction<false>,
    groupId: number,
    type: GroupType,
): Promise<boolean> {
    const group = await prisma8Of(prisma).orm.public.Group.whereUnique({ id: groupId }).select('groupType').first()
    return group?.groupType === type
}

/**
 * Whether the group has been pensioned - retired rather than migrated - for the authorizer
 * `groupNotPensioned`. Only the group types that are migrated by hand can be pensioned; for the rest,
 * and for a group that does not exist, this is false, so the operation answers as it did without it.
 */
export async function isGroupPensioned(
    prisma: PrismaPossibleTransaction<false>,
    groupId: number,
): Promise<boolean> {
    const group = await prisma8Of(prisma).orm.public.Group.whereUnique({ id: groupId }).select('pensioned').first()
    return group?.pensioned ?? false
}

/**
 * As {@link isGroupPensioned}, for a group known by what it is the group of. The one behind an interest group is
 * `({ interestGroup }) => interestGroup.some({ id })`.
 */
export async function isPensioned(prisma: PrismaPossibleTransaction<false>, isTheOne: GroupCondition): Promise<boolean> {
    const group = await prisma8Of(prisma).orm.public.Group.where(isTheOne).select('pensioned').first()
    return group?.pensioned ?? false
}

/** What the authorizers of groups take of a group known as {@link isPensioned} knows it. Not found when there is none. */
export async function readGroupOfAuthorizer(prisma: PrismaPossibleTransaction<false>, isTheOne: GroupCondition) {
    const { id, pensioned } = await prisma8Of(prisma).orm.public.Group
        .where(isTheOne)
        .select('id', 'pensioned')
        .firstOrThrow()
    return { groupId: id, pensioned }
}

/** The condition on a membership that its group is of the given type. */
export function isInGroupOfType(type: GroupType) {
    return ({ group }: FieldsOf<'Membership'>) => group.some({ groupType: type })
}

/** The condition on a membership that it is of a class, and that the bump of the classes has yet to move it up. */
export function awaitsClassBump(currentOrder: number) {
    return ({ active, order, group }: FieldsOf<'Membership'>) => and(
        active.eq(true),
        order.lt(currentOrder),
        group.some(({ groupType, class: ofClass }) => and(
            groupType.eq('CLASS'),
            ofClass.some(({ level }) => level.neq('GRADUATED')),
        )),
    )
}

type GroupCondition = (group: FieldsOf<'Group'>) => Condition<Contract>
