import { FRIDGE_NAME } from '@/seeder/src/standardContent/seedShop'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { upsert } from '@/seeder/src/upsert'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'

/**
 * Upserts the dev products into the fridge shop, keyed on the unique product name. An existing
 * product is left untouched - including its price and whether it is stocked in the fridge.
 */
export const seedDevShop = defineSeedOperation(async (prisma: PrismaClient) => {
    const { Product, Shop } = prisma8Of(prisma).orm.public
    const fridge = await Shop.where({ name: FRIDGE_NAME }).select('id').firstOrThrow()

    const products: {
        name: string,
        description?: string,
        barcode?: string,
        price: number,
    }[] = [
        {
            name: 'Dahls',
            price: 3000,
        },
        {
            name: 'Hansa',
            price: 3400,
        },
        {
            name: 'Smirnoff ICE',
            price: 4200,
            barcode: '5410316983693'
        },
        {
            name: 'Isbjørn Lite',
            price: 3400,
        },
        {
            name: 'Kakao',
            price: 500,
            barcode: '7622210610416'
        },
        {
            name: 'Crush Cloudy',
            price: 4700,
        },
    ]

    await Promise.all(products.map(product => upsert({
        checkExistence: () => Product.where({ name: product.name.toUpperCase() }).select('id').first(),
        create: () => Product.create({
            name: product.name.toUpperCase(),
            description: product.description,
            barcode: product.barcode,
            suggestedPrice: product.price,
            image: image => image.create({}),
            ShopProduct: shopProducts => shopProducts.create([{ price: product.price, shopId: fridge.id }]),
        }),
        update: () => {},
    })))
})
