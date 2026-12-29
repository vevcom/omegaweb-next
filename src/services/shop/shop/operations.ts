import '@ow-server-only'
import { shopContract } from './contract'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { resolveAccountOwnership } from '@/services/ledger/accounts/resolveOwnership'
import { cmsImageOperations } from '@/cms/images/operations'
import { productImageIncluder } from '@/services/shop/product/constants'
import { implementDoubleLevelVisibilityOperations } from '@/services/visibility/implement'
import type { ExtendedShop } from './types'
import type { Prisma } from '@/prisma-generated-pn-types'

const visibility = implementDoubleLevelVisibilityOperations(shopContract.visibility, {
    readDoubleLevel: async ({ prisma, implementationParams, include }) => {
        const shop = await prisma.shop.findUniqueOrThrow({
            where: { id: implementationParams.shopId },
            include: {
                visibilityRegular: { include },
                visibilityAdmin: { include },
            },
        })
        return {
            regularLevel: shop.visibilityRegular,
            adminLevel: shop.visibilityAdmin,
        }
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

            return prisma.shop.create({
                data: {
                    name: data.name,
                    description: data.description,
                    visibilityRegular: { connect: { id: visibilityRegular.id } },
                    visibilityAdmin: { connect: { id: visibilityAdmin.id } },
                },
            })
        },
    }),

    readMany: defineOperation(shopContract.readMany, {
        read: true,
        operation: ({ prisma }, prismaWhereFilter) => prisma.shop.findMany({ where: prismaWhereFilter }),
    }),

    /**
     * Returns the shop with its products and both of its visibility levels, so its pages can
     * decide which controls to show.
     */
    read: defineOperation(shopContract.read, {
        read: true,
        authorizerData: ({ params, prisma }) => shopAuthorizerData(prisma, params.shopId),
        operation: async ({ prisma, params }): Promise<ExtendedShop> => {
            const { ShopProduct, ...shop } = await prisma.shop.findUniqueOrThrow({
                where: {
                    id: params.shopId
                },
                include: {
                    ShopProduct: {
                        include: {
                            product: {
                                include: {
                                    ...productImageIncluder,
                                    _count: { select: { ShopProduct: true } },
                                },
                            },
                        },
                    },
                    ledgerAccount: { select: { id: true, name: true } },
                },
            })

            return {
                ...shop,
                products: ShopProduct.map(({ price, active, product: { _count, ...product } }) => ({
                    price,
                    active,
                    ...product,
                    soldElsewhere: _count.ShopProduct > 1,
                })),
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
        operation: async ({ prisma, params, data }) => prisma.shop.update({
            where: { id: params.shopId },
            data: {
                name: data.name,
                description: data.description,
            },
        }),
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
            const account = await prisma.ledgerAccount.findUniqueOrThrow({
                where: { id: data.ledgerAccountId },
                select: { type: true },
            })
            if (account.type !== 'GROUP') {
                throw new ServiceError('BAD PARAMETERS', 'En butikk kan bare knyttes til en gruppekonto.')
            }

            return prisma.shop.update({
                where: { id: params.shopId },
                data: { ledgerAccountId: data.ledgerAccountId },
            })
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
            return prisma.product.create({
                data: {
                    ...product,
                    suggestedPrice: price,
                    image: { connect: { id: image.id } },
                    ShopProduct: {
                        create: { price, shopId: params.shopId },
                    },
                },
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
            const product = await prisma.product.findUniqueOrThrow({
                where: { id: data.productId },
                select: { suggestedPrice: true },
            })
            const price = data.optionalPrice ?? product.suggestedPrice
            if (price === null) {
                throw new ServiceError('BAD PARAMETERS', 'Produktet har ingen foreslått pris, så prisen må oppgis.')
            }

            return prisma.shopProduct.create({
                data: {
                    shopId: params.shopId,
                    productId: data.productId,
                    price,
                },
            })
        },
    }),

    /** Changes the price of a product in the shop, and whether it is on sale there. */
    updateProduct: defineOperation(shopContract.updateProduct, {
        read: false,
        authorizerData: ({ params, prisma }) => shopAuthorizerData(prisma, params.shopId),
        operation: async ({ prisma, params, data }) => prisma.shopProduct.update({
            where: {
                shopId_productId: {
                    shopId: params.shopId,
                    productId: params.productId,
                },
            },
            data,
        }),
    }),

    /** The products of the catalogue the shop does not sell yet, for its administrators to pick from. */
    readProductsToConnect: defineOperation(shopContract.readProductsToConnect, {
        read: true,
        authorizerData: ({ params, prisma }) => shopAuthorizerData(prisma, params.shopId),
        operation: async ({ prisma, params }) => prisma.product.findMany({
            where: { ShopProduct: { none: { shopId: params.shopId } } },
            orderBy: { name: 'asc' },
        }),
    }),
} as const

/** The data of either level's authorizer: the matrix of both levels of the shop. */
async function shopAuthorizerData(prisma: Prisma.TransactionClient, shopId: number) {
    return {
        visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({ params: { shopId }, prisma }),
    }
}
