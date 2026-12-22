import '@ow-server-only'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { GroupType } from '@/prisma-generated-pn-types'

/**
 * Whether the group is of the given type. Used as the ownership check of every common operation:
 * a group type's implementation must never be able to reach a group of another type through it.
 */
export async function isGroupOfType(
    prisma: PrismaPossibleTransaction<false>,
    groupId: number,
    type: GroupType,
): Promise<boolean> {
    const group = await prisma.group.findUnique({
        where: { id: groupId },
        select: { groupType: true },
    })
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
    const group = await prisma.group.findUnique({ where: { id: groupId }, select: { pensioned: true } })
    return group?.pensioned ?? false
}
