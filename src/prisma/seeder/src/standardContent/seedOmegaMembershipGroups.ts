import { OmegaMembershipLevel } from '@/prisma-generated-pn-types'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'

/**
 * Upserts the one omega membership group per membership level.
 *
 * These follow omega's order, so they are always seeded into - and brought up to - the current
 * order. One left behind in an earlier order would block omega from incrementing.
 */
export const seedOmegaMembershipGroups = defineSeedOperation(async (prisma: PrismaClient) => {
    const { OmegaMembershipGroup, Group, OmegaOrder } = prisma8Of(prisma).orm.public
    const { order } = await OmegaOrder.orderBy(omegaOrder => omegaOrder.order.desc()).firstOrThrow()

    await Promise.all(Object.values(OmegaMembershipLevel).map(async level => {
        const existing = await Group
            .where(({ omegaMembershipGroup }) => omegaMembershipGroup.some({ omegaMembershipLevel: level }))
            .updateAndCount({ order })
        if (existing) return

        await OmegaMembershipGroup.create({
            omegaMembershipLevel: level,
            group: group => group.create({ groupType: 'OMEGA_MEMBERSHIP_GROUP', order }),
        })
    }))
})
