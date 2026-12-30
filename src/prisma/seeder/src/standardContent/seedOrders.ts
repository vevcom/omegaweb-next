import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'

/**
 * The order omega is in. The orders are seeded up to it. Omega increments through the app, which
 * creates the next order itself, so this only has to be right when a database is first set up.
 */
export const CURRENT_OMEGA_ORDER = 108

/**
 * The first omega order. The orders are seeded from it, so an order below it exists just as little
 * as one past the current order.
 */
export const FIRST_OMEGA_ORDER = 1

/**
 * Upserts every omega order from FIRST_OMEGA_ORDER up until CURRENT_OMEGA_ORDER.
 */
export const seedOrders = defineSeedOperation(async (prisma: PrismaClient) => {
    await prisma8Of(prisma).orm.public.OmegaOrder.createAndCount(
        Array.from(
            { length: CURRENT_OMEGA_ORDER - FIRST_OMEGA_ORDER + 1 },
            (_, index) => ({ order: index + FIRST_OMEGA_ORDER })
        ),
        { onConflict: 'skip' },
    )
})
