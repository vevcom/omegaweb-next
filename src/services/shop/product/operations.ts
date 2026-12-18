import '@ow-server-only'
import { productContract } from './contract'
import { productImageIncluder } from './constants'
import { ServiceError } from '@/services/error'
import { defineOperation } from '@/services/serviceOperation'
import { shopOperations } from '@/services/shop/shop/operations'
import { cmsImageOperations } from '@/cms/images/operations'
import type { ExtendedProduct } from './types'
import type { Prisma } from '@/prisma-generated-pn-types'

export const productOperations = {
    /** Creates a product in the catalogue. A shop creates products on sale through its own operation. */
    create: defineOperation(productContract.create, {
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const image = await cmsImageOperations.create.internalCall({
                data: {},
                prisma,
                operationImplementationFields: { special: null },
            })
            return prisma.product.create({
                data: {
                    ...data,
                    image: { connect: { id: image.id } },
                },
            })
        },
    }),

    readMany: defineOperation(productContract.readMany, {
        operation: async ({ prisma }) => prisma.product.findMany({
            orderBy: { name: 'asc' },
            include: productImageIncluder,
        }),
    }),

    read: defineOperation(productContract.read, {
        operation: async ({ prisma, params }) => prisma.product.findUniqueOrThrow({
            where: {
                id: params.productId,
            },
            include: {
                ...productImageIncluder,
                ShopProduct: {
                    include: {
                        shop: true,
                    },
                },
            },
        }),
    }),

    /**
     * The product behind a barcode as one shop sells it, for the kiosk. A product the shop does
     * not sell, or has taken off sale, is NOT FOUND there even though it exists.
     */
    readByBarCode: defineOperation(productContract.readByBarCode, {
        operation: async ({ prisma, params }): Promise<ExtendedProduct> => {
            const product = await prisma.product.findUnique({
                where: {
                    barcode: params.barcode,
                },
                include: {
                    ...productImageIncluder,
                    ShopProduct: {
                        where: {
                            shopId: params.shopId,
                            active: true,
                        },
                    },
                },
            })
            const notFound = () => new ServiceError(
                'NOT FOUND',
                `Fant ingen vare med strekkode ${params.barcode} i butikk ${params.shopId}.`
            )
            if (!product) throw notFound()

            const { ShopProduct: shopProducts, ...productFields } = product
            const [shopProduct] = shopProducts
            if (!shopProduct) throw notFound()

            return {
                ...productFields,
                price: shopProduct.price,
                active: shopProduct.active,
            }
        },
    }),

    /** Changes what a product is. Its price and whether it is on sale are changed from each shop. */
    update: defineOperation(productContract.update, {
        authorizerData: ({ params, prisma }) => productRuleData(prisma, params.productId),
        operation: async ({ prisma, params, data }) => prisma.product.update({
            where: {
                id: params.productId,
            },
            data,
        }),
    }),

    /** Changes the product's photo, for those who may change the product. */
    updateCmsImage: cmsImageOperations.update.implement(productContract.updateCmsImage, {
        authorizerData: async ({ implementationParams, prisma, data }) => ({
            ...await productRuleData(prisma, implementationParams.productId),
            linkedImageCollection: await cmsImageOperations.readCollectionOfLinkedImage.internalCall({
                prisma,
                params: { imageId: data.imageId },
            }),
        }),
        ownershipCheck: async ({ implementationParams, params, prisma }) =>
            (await prisma.product.findUniqueOrThrow({
                where: { id: implementationParams.productId },
                select: { imageId: true },
            })).imageId === params.cmsImageId,
    }),
} as const

/**
 * The facts of the update rule: the visibility of the one shop selling the product, none when it is
 * sold in no shop or in several, and whether it is sold in several.
 */
async function productRuleData(prisma: Prisma.TransactionClient, productId: number) {
    const sellers = await prisma.shopProduct.findMany({
        where: { productId },
        select: { shopId: true },
        take: 2,
    })
    if (sellers.length !== 1) return { visibility: null, soldElsewhere: sellers.length > 1 }

    return {
        visibility: await shopOperations.visibility.internal.readDoubleLevelMatrix.internalCall({
            params: { shopId: sellers[0].shopId },
            prisma,
        }),
        soldElsewhere: false,
    }
}
