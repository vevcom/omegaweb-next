import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { upsert } from '@/seeder/src/upsert'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'

const MANUAL_GROUP_COUNT = 10
const COMMITTEE_COUNT = 10

/** The dev committee with a ledger account of its own, which seedDevCabinLedgerAccount marks as the cabin account. */
export const DEV_COMMITTEE_SHORT_NAME = 'harcom'

export const seedDevGroups = defineSeedOperation(async (prisma: PrismaClient) => {
    const { Committee, ManualGroup, OmegaOrder } = prisma8Of(prisma).orm.public
    const { order } = await OmegaOrder.orderBy(omegaOrder => omegaOrder.order.desc()).firstOrThrow()

    await upsert({
        checkExistence: () => Committee.where({ shortName: DEV_COMMITTEE_SHORT_NAME }).select('id').first(),
        create: () => Committee.create({
            name: 'Harambes komité',
            shortName: DEV_COMMITTEE_SHORT_NAME,
            committeeArticle: article => article.create({
                name: 'Harambes komité',
                coverImage: image => image.create({ name: 'Harambes bilde' }),
            }),
            paragraph: paragraph => paragraph.create({}),
            group: group => group.create({
                groupType: 'COMMITTEE',
                order,
                ledgerAccounts: accounts => accounts.create([{
                    ledgerAccount: account => account.create({ type: 'GROUP', name: 'Kontoen til Harambes komité' }),
                }]),
            }),
        }),
        update: () => {},
    })

    // Dev seed data is keyed as dev_<service>_<index> so re-seeding can find-or-create it by its
    // unique short name.
    const manualGroupNames = Array.from({ length: MANUAL_GROUP_COUNT }, (_, index) => `dev_manual_groups_${index}`)
    await Promise.all(manualGroupNames.map(name => upsert({
        checkExistence: () => ManualGroup.where({ shortName: name }).select('id').first(),
        create: () => ManualGroup.create({
            name,
            shortName: name,
            group: group => group.create({ groupType: 'MANUAL_GROUP', order }),
        }),
        update: () => {},
    })))

    const committeeNames = Array.from({ length: COMMITTEE_COUNT }, (_, index) => `dev_committees_${index}`)
    await Promise.all(committeeNames.map(name => upsert({
        checkExistence: () => Committee.where({ shortName: name }).select('id').first(),
        create: () => Committee.create({
            name,
            shortName: name,
            committeeArticle: article => article.create({ name, coverImage: image => image.create({ name }) }),
            paragraph: paragraph => paragraph.create({}),
            group: group => group.create({ groupType: 'COMMITTEE', order }),
        }),
        update: () => {},
    })))
})
