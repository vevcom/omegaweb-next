import '@ow-server-only'
import { shopContract } from './contract'
import { levelPassedBy } from '@/auth/visibility/passedBy'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { resolveAccountOwnership } from '@/services/ledger/accounts/resolveOwnership'
import { cmsImageOperations } from '@/cms/images/operations'
import { withImage } from '@/services/shop/product/withImage'
import { implementDoubleLevelVisibilityOperations } from '@/services/visibility/implement'
import { withRequirements } from '@/services/visibility/withRequirements'
import type { ExtendedShop } from './types'

const visibility = implementDoubleLevelVisibilityOperations(shopContract.visibility, {
    readDoubleLevel: async ({ prisma, implementationParams }) => {
        const shop = await prisma8Of(prisma).orm.public.Shop
            .whereUnique({ id: implementationParams.shopId })
            .select('id')
            .include('visibilityRegular', regularLevel => regularLevel.with(withRequirements))
            .include('visibilityAdmin', adminLevel => adminLevel.with(withRequirements))
            .firstOrThrow()
        return linked('Shop', shop)
    },
})

export const shopOperations = {
    visibility,

    create: defineOperation(shopContract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const visibilityRegular = await visibility.internal.create.internalCall({
                prisma,
                data: { requirements: data.visibilityRegularRequirements },
            })
            const visibilityAdmin = await visibility.internal.create.internalCall({
                prisma,
                data: { requirements: data.visibilityAdminRequirements },
            })

            return await prisma8Of(prisma).orm.public.Shop.create({
                name: data.name,
                description: data.description,
                visibilityRegularId: visibilityRegular.id,
                visibilityAdminId: visibilityAdmin.id,
            })
        },
    }),

    readMany: defineOperation(shopContract.readMany, {
        read: true,
        operation: async ({ prisma }, filter) => await prisma8Of(prisma).orm.public.Shop
            .with(shops => filter && shops.where(levelPassedBy(filter.visibleTo, 'REGULAR')))
            .all(),
    }),

    /**
     * Returns the shop with its products and both of its visibility levels, so its pages can
     * decide which controls to show.
     */
    read: defineOperation(shopContract.read, {
        read: true,
        authorizerData: ({ params, prisma }) => shopAuthorizerData(prisma, params.shopId),
        operation: async ({ prisma, params }): Promise<ExtendedShop> => {
            const row = await prisma8Of(prisma).orm.public.Shop
                .whereUnique({ id: params.shopId })
                .include('ShopProduct', sold => sold
                    .select('price', 'active')
                    .include('product', product => product
                        .with(withImage)
                        .include('ShopProduct', sellers => sellers.count())))
                .include('ledgerAccount', ledgerAccount => ledgerAccount.select('id', 'name'))
                .firstOrThrow()
            const { ShopProduct: shopProducts, ...shop } = linked('Shop', row)

            return {
                ...shop,
                products: shopProducts.map(({ price, active, product: { ShopProduct: sellerCount, ...product } }) => (
                    { price, active, ...product, soldElsewhere: sellerCount > 1 }
                )),
                visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({ params, prisma }),
            }
        }
    }),

    /**
     * Renames or re-describes a shop. Its visibility and the account it pays into have operations
     * of their own.
     */
    update: defineOperation(shopContract.update, {
        read: false,
        authorizerData: ({ params, prisma }) => shopAuthorizerData(prisma, params.shopId),
        operation: ({ prisma, params, data }) => orNotFound(
            prisma8Of(prisma).orm.public.Shop.whereUnique({ id: params.shopId }).updateFirst({
                name: data.name,
                description: data.description,
            })
        ),
    }),

    /**
     * Links a shop to the GROUP ledger account its purchases are credited to, replacing any
     * earlier link.
     * @param params.shopId - The shop to link
     * @param data.ledgerAccountId - The account to credit
     */
    connectToLedgerAccount: defineOperation(shopContract.connectToLedgerAccount, {
        read: false,
        authorizerData: async ({ params, data, prisma }) => ({
            ...await shopAuthorizerData(prisma, params.shopId),
            accounts: [await resolveAccountOwnership(prisma, { ledgerAccountId: data.ledgerAccountId })],
        }),
        operation: async ({ prisma, params, data }) => {
            const { LedgerAccount, Shop } = prisma8Of(prisma).orm.public
            const account = await LedgerAccount.whereUnique({ id: data.ledgerAccountId }).select('type').firstOrThrow()
            if (account.type !== 'GROUP') {
                throw new ServiceError('BAD PARAMETERS', 'En butikk kan bare knyttes til en gruppekonto.')
            }

            return await orNotFound(
                Shop.whereUnique({ id: params.shopId }).updateFirst({ ledgerAccountId: data.ledgerAccountId })
            )
        },
    }),

    /**
     * Creates a product and puts it on sale in the shop in the same write. The price it is sold
     * for becomes the product's suggested price, for the next shop to connect it.
     */
    createProduct: defineOperation(shopContract.createProduct, {
        read: false,
        authorizerData: ({ params, prisma }) => shopAuthorizerData(prisma, params.shopId),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data: { price, ...product } }) => {
            const image = await cmsImageOperations.create.internalCall({
                data: {},
                prisma,
            })
            return await prisma8Of(prisma).orm.public.Product.create({
                ...product,
                suggestedPrice: price,
                imageId: image.id,
                ShopProduct: shopProducts => shopProducts.create({ price, shopId: params.shopId }),
            })
        },
    }),

    /**
     * Puts a product that already exists on sale in the shop, at the given price or, without
     * one, at the product's suggested price.
     */
    connectProduct: defineOperation(shopContract.connectProduct, {
        read: false,
        authorizerData: ({ params, prisma }) => shopAuthorizerData(prisma, params.shopId),
        operation: async ({ prisma, params, data }) => {
            const { Product, ShopProduct } = prisma8Of(prisma).orm.public
            const product = await Product.whereUnique({ id: data.productId }).select('suggestedPrice').firstOrThrow()
            const price = data.optionalPrice ?? product.suggestedPrice
            if (price === null) {
                throw new ServiceError('BAD PARAMETERS', 'Produktet har ingen foreslått pris, så prisen må oppgis.')
            }

            return await ShopProduct.create({ shopId: params.shopId, productId: data.productId, price })
        },
    }),

    /** Changes the price of a product in the shop, and whether it is on sale there. */
    updateProduct: defineOperation(shopContract.updateProduct, {
        read: false,
        authorizerData: ({ params, prisma }) => shopAuthorizerData(prisma, params.shopId),
        operation: ({ prisma, params: { shopId, productId }, data }) => orNotFound(
            prisma8Of(prisma).orm.public.ShopProduct.whereUnique({ shopId, productId }).updateFirst(data)
        ),
    }),

    /** The products of the catalogue the shop does not sell yet, for its administrators to pick from. */
    readProductsToConnect: defineOperation(shopContract.readProductsToConnect, {
        read: true,
        authorizerData: ({ params, prisma }) => shopAuthorizerData(prisma, params.shopId),
        operation: async ({ prisma, params }) => await prisma8Of(prisma).orm.public.Product
            .where(product => product.ShopProduct.none({ shopId: params.shopId }))
            .orderBy(({ name }) => name.asc())
            .all(),
    }),
} as const

/** The data of either level's authorizer: the matrix of both levels of the shop. */
async function shopAuthorizerData(prisma: PrismaPossibleTransaction<false>, shopId: number) {
    return {
        visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({ params: { shopId }, prisma }),
    }
}
