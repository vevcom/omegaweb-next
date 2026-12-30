import { dayOf } from '@/lib/dates/dayOf'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'
import type { CabinProduct, CabinProductPrice } from '@/prisma-generated-pn-types'

type SeedCabinProductConfig = Omit<CabinProduct, 'id' | 'createdAt' | 'updatedAt'> & {
    CabinProductPrice: (Omit<CabinProductPrice, 'id' | 'cabinProductId' | 'pricePeriodId'>)[]
}

const NEXT_PERIOD_PRICE_FACTOR = 1.5

/**
 * Seeds the cabin products, and the initial price and release periods.
 *
 * The periods are dated relative to the run, so there is no stable key to match existing rows
 * against one by one, and prices edited through the admin pages should not be undone by a re-seed.
 * So the whole seed is skipped once any cabin product exists.
 */
export const seedCabin = defineSeedOperation(async (prisma: PrismaClient) => {
    const products: SeedCabinProductConfig[] = [
        {
            name: 'Hele hytta',
            amount: 1,
            type: 'CABIN',
            CabinProductPrice: [
                {
                    description: 'Søn-Tors',
                    cronInterval: '* * 0-4',
                    price: 100000,
                    memberShare: 0,
                },
                {
                    description: 'Helg (>50% Omega)',
                    cronInterval: '* * 5-6',
                    price: 470000 * 0.5,
                    memberShare: 50,
                },
                {
                    description: 'Helg (med Omega)',
                    cronInterval: '* * 5-6',
                    price: 470000 * 0.75,
                    memberShare: 1,
                },
                {
                    description: 'Helg',
                    cronInterval: '* * 5-6',
                    price: 470000,
                    memberShare: 0,
                },
            ]
        },
        {
            name: 'Seng (120 cm)',
            amount: 3,
            type: 'BED',
            CabinProductPrice: [{
                description: '',
                cronInterval: '* * *',
                price: 25000,
                memberShare: 0,
            }]
        },
        {
            name: 'Køyeseng (90 cm)',
            amount: 14,
            type: 'BED',
            CabinProductPrice: [{
                description: '',
                cronInterval: '* * *',
                price: 15000,
                memberShare: 0,
            }]
        }
    ]

    const { CabinProduct, PricePeriod, ReleasePeriod } = prisma8Of(prisma).orm.public
    const alreadySeeded = await CabinProduct.select('id').first()
    if (alreadySeeded) return

    const now = new Date()

    const [pricePeriod, secondPricePeriod] = await Promise.all([
        PricePeriod.create({ validFrom: dayOf(now) }),
        PricePeriod.create({ validFrom: dayOf(inMonths(1)) }),
    ])

    await Promise.all(products.map(product =>
        CabinProduct.create({
            name: product.name,
            amount: product.amount,
            type: product.type,
            CabinProductPrice: prices => prices.create(product.CabinProductPrice.flatMap(price => [
                {
                    ...price,
                    pricePeriodId: pricePeriod.id
                },
                {
                    ...price,
                    pricePeriodId: secondPricePeriod.id,
                    price: Math.round(price.price * NEXT_PERIOD_PRICE_FACTOR)
                },
            ])),
        })
    ))

    await ReleasePeriod.createAndCount([
        { releaseTime: now, releaseUntil: dayOf(inMonths(2)) },
        { releaseTime: inMonths(1), releaseUntil: dayOf(inMonths(4)) },
    ])

    function inMonths(months: number) {
        return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + months, now.getUTCDate()))
    }
})
