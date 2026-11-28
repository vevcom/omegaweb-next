import '@ow-server-only'
import { cmsImageContract, cmsImageInternalContract } from './contract'
import { cmsImageIncluder } from './constants'
import { defineSubOperation } from '@/services/serviceOperation'
import { visibilityIncluder, toMatrix } from '@/services/visibility/implement'
import { ServiceError } from '@/services/error'
import logger from '@/lib/logger'

const create = defineSubOperation(cmsImageInternalContract.create, {
    read: false,
    operation: ({ prisma, data: { imageId, ...data } }) => prisma.cmsImage.create({
        data: {
            ...data,
            image: imageId !== undefined ? {
                connect: {
                    id: imageId
                }
            } : undefined
        },
        include: cmsImageIncluder,
    })
})

const createSpecial = defineSubOperation(cmsImageInternalContract.createSpecial, {
    read: false,
    operation: ({ prisma, params }) => prisma.cmsImage.create({
        data: { name: params.special, special: params.special },
        include: cmsImageIncluder,
    }),
})

export const cmsImageOperations = {
    create,
    createSpecial,

    readSpecial: defineSubOperation(cmsImageContract.read, {
        read: true,
        shared: true,
        operation: async ({ prisma, params }) => {
            const image = await prisma.cmsImage.findUnique({
                where: {
                    special: params.special
                },
                include: cmsImageIncluder,
            })
            if (image) return image
            logger.error(`Could not find special cms image with special ${params.special} - creating it!`)
            return createSpecial.internalCall({ params: { special: params.special } })
        },
    }),

    update: defineSubOperation(cmsImageContract.update, {
        read: false,
        operation: async ({ prisma, params, data: { imageId, ...data } }) => (
            prisma.cmsImage.update({
                where: {
                    id: params.cmsImageId,
                },
                data: {
                    ...data,
                    image: imageId !== undefined ? {
                        connect: {
                            id: imageId
                        }
                    } : undefined
                },
                include: cmsImageIncluder,
            })
        ),
    }),

    destroy: defineSubOperation(cmsImageInternalContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => {
            const cmsImage = await prisma.cmsImage.findUniqueOrThrow({
                where: {
                    id: params.cmsImageId
                }
            })
            if (cmsImage.special) throw new ServiceError('BAD PARAMETERS', 'Kan ikke slette et spesielt CMS-bilde')
            await prisma.cmsImage.delete({
                where: {
                    id: params.cmsImageId
                }
            })
        }
    }),

    /**
     * The collection of the image an update links in, or null when it links none, the data of the authorizer
     * `cmsImageAuth.updateAuthorizer(itsAuthorizer)` that every implementer's entry holds.
     */
    readCollectionOfLinkedImage: defineSubOperation(cmsImageInternalContract.readCollectionOfLinkedImage, {
        read: true,
        operation: async ({ prisma, params }) => {
            if (params.imageId === undefined) return null
            const image = await prisma.image.findUnique({
                where: { id: params.imageId },
                select: {
                    collection: {
                        select: {
                            special: true,
                            visibilityAdmin: { include: visibilityIncluder },
                            visibilityRegular: { include: visibilityIncluder },
                        },
                    },
                },
            })
            if (!image) throw new ServiceError('NOT FOUND', `Fant ikke bildet med ID ${params.imageId}`)

            return {
                special: image.collection.special,
                visibility: {
                    adminLevel: toMatrix(image.collection.visibilityAdmin),
                    regularLevel: toMatrix(image.collection.visibilityRegular),
                },
            }
        }
    }),

    /**
     * Check if a cms image with id is special with special atribute
     * in the provided special array
     * This is useful to do ownership checks for services using special cms images.
     */
    isSpecial: defineSubOperation(cmsImageInternalContract.isSpecial, {
        read: true,
        operation: async ({ prisma, params }) => {
            const image = await prisma.cmsImage.findUnique({
                where: {
                    id: params.cmsImageId,
                },
                select: {
                    special: true,
                }
            })
            if (!image) throw new ServiceError('NOT FOUND', 'Fant ikke CMS-bildet')
            if (!image?.special) return false
            return params.special.includes(image.special)
        }
    })
} as const
