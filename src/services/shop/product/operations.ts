import '@ow-server-only'
import { productContract } from './contract'
import { withImage } from './withImage'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { ServiceError } from '@/services/error'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { shopOperations } from '@/services/shop/shop/operations'
import { cmsImageOperations } from '@/cms/images/operations'
import { linkedImageAuthorizerData } from '@/cms/images/implement'
import type { ExtendedProduct } from './types'

export const productOperations = {
    /** Creates a product in the catalogue. A shop creates products on sale through its own operation. */
    create: defineOperation(productContract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const image = await cmsImageOperations.create.internalCall({
                data: {},
                prisma,
            })
            return await prisma8Of(prisma).orm.public.Product.create({ ...data, imageId: image.id })
        },
    }),

    readMany: defineOperation(productContract.readMany, {
        read: true,
        operation: async ({ prisma }) => {
            const products = await prisma8Of(prisma).orm.public.Product
                .with(withImage)
                .orderBy(({ name }) => name.asc())
                .all()
            return products.map(product => linked('Product', product))
        },
    }),

    read: defineOperation(productContract.read, {
        read: true,
        operation: async ({ prisma, params }) => {
            const product = await prisma8Of(prisma).orm.public.Product
                .with(withImage)
                .whereUnique({ id: params.productId })
                .include('ShopProduct', shopProducts => shopProducts.include('shop'))
                .firstOrThrow()
            return linked('Product', product)
        },
    }),

    /**
     * The product behind a barcode as one shop sells it, for the kiosk. A product the shop does
     * not sell, or has taken off sale, is NOT FOUND there even though it exists.
     */
    readByBarCode: defineOperation(productContract.readByBarCode, {
        read: true,
        operation: async ({ prisma, params }): Promise<ExtendedProduct> => {
            const product = await prisma8Of(prisma).orm.public.Product
                .with(withImage)
                .where({ barcode: params.barcode })
                .include('ShopProduct', shopProducts => shopProducts
                    .select('price', 'active')
                    .where({ shopId: params.shopId, active: true }))
                .first()
            const notFound = () => new ServiceError(
                'NOT FOUND',
                `Fant ingen vare med strekkode ${params.barcode} i butikk ${params.shopId}.`
            )
            if (!product) throw notFound()

            const { ShopProduct: shopProducts, ...productFields } = linked('Product', product)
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
        read: false,
        authorizerData: ({ params, prisma }) => productAuthorizerData(prisma, params.productId),
        operation: ({ prisma, params, data }) => orNotFound(
            prisma8Of(prisma).orm.public.Product.whereUnique({ id: params.productId }).updateFirst(data)
        ),
    }),

    /** Changes the product's photo, for those who may change the product. */
    updateCmsImage: cmsImageOperations.update.implement(productContract.updateCmsImage, {
        authorizerData: async args => ({
            ...await productAuthorizerData(args.prisma, args.implementationParams.productId),
            ...await linkedImageAuthorizerData(args),
        }),
        ownershipCheck: async ({ implementationParams, params, prisma }) =>
            (await prisma8Of(prisma).orm.public.Product
                .whereUnique({ id: implementationParams.productId })
                .select('imageId')
                .firstOrThrow()
            ).imageId === params.cmsImageId,
    }),
} as const

/**
 * The facts of the update authorizer: the visibility of the one shop selling the product, none when it is
 * sold in no shop or in several, and whether it is sold in several.
 */
async function productAuthorizerData(prisma: PrismaPossibleTransaction<false>, productId: number) {
    const sellers = await prisma8Of(prisma).orm.public.ShopProduct
        .where({ productId })
        .select('shopId')
        .limit(2)
        .all()
    if (sellers.length !== 1) return { visibility: null, soldElsewhere: sellers.length > 1 }

    return {
        visibility: await shopOperations.visibility.internal.readDoubleLevelMatrix.internalCall({
            params: { shopId: sellers[0].shopId },
            prisma,
        }),
        soldElsewhere: false,
    }
}
