import { CLASS_LEVEL_ORDERING } from '@/services/groups/constants'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'

/**
 * Upserts the one class group per class level.
 *
 * Classes follow omega's order, so they are always seeded into - and brought up to - the current
 * order. A class group left behind in an earlier order would block omega from incrementing.
 */
export const seedClasses = defineSeedOperation(async (prisma: PrismaClient) => {
    const { Class, Group, OmegaOrder } = prisma8Of(prisma).orm.public
    const { order } = await OmegaOrder.orderBy(omegaOrder => omegaOrder.order.desc()).firstOrThrow()

    await Promise.all(CLASS_LEVEL_ORDERING.map(async level => {
        const existing = await Group
            .where(({ class: ofClass }) => ofClass.some({ level }))
            .updateAndCount({ order })
        if (existing) return

        await Class.create({ level, group: group => group.create({ groupType: 'CLASS', order }) })
    }))
})
