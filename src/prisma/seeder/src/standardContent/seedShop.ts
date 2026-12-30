import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { upsert } from '@/seeder/src/upsert'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'

export const FRIDGE_NAME = 'Koigeskabet'

/**
 * Upserts the fridge shop, keyed on the unique shop name. An existing shop is left untouched -
 * its description, visibility and ledger account are edited through the admin pages.
 *
 * Everyone may buy from the fridge: its regular level has no requirements. It is administered
 * through SHOP_ADMIN rather than by any group until it is handed to one: a requirement with no
 * conditions can never be satisfied, so the admin level admits only those who bypass it.
 */
export const seedShop = defineSeedOperation(async (prisma: PrismaClient) => {
    const { Shop } = prisma8Of(prisma).orm.public
    await upsert({
        checkExistence: () => Shop.where({ name: FRIDGE_NAME }).select('id').first(),
        create: () => Shop.create({
            name: FRIDGE_NAME,
            description: 'Her kan du kjøpe snack og drikke fra kjøleskapet på Lophtet.',
            visibilityRegular: visibility => visibility.create({}),
            visibilityAdmin: visibility => visibility.create({
                requirements: requirements => requirements.create([{}]),
            }),
        }),
        update: () => {},
    })
})
