import '@ow-server-only'
import { cmsImageSchemas } from './schemas'
import { cmsImageIncluder } from './constants'
import { defineSubOperation } from '@/services/serviceOperation'
import { visibilityIncluder, toMatrix } from '@/services/visibility/implement'
import { ServiceError } from '@/services/error'
import logger from '@/lib/logger'
import type { SpecialCmsImage } from '@/prisma-generated-pn-types'

const create = defineSubOperation({
    dataSchema: () => cmsImageSchemas.data.create,
    read: false,
    operation: (
        { special }: { special: SpecialCmsImage | null }
    ) => (
        { prisma, data: { imageId, ...data } }
    ) => prisma.cmsImage.create({
        data: {
            ...data,
            special,
            image: imageId !== undefined ? {
                connect: {
                    id: imageId
                }
            } : undefined
        },
        include: cmsImageIncluder,
    })
})

const createSpecial = defineSubOperation({
    paramsSchema: () => cmsImageSchemas.params.createSpecial,
    read: false,
    operation: () => async ({ params }) => create.internalCall({
        data: {
            name: params.special,
        },
        operationImplementationFields: { special: params.special }
    })
})

export const cmsImageOperations = {
    create,
    createSpecial,

    readSpecial: defineSubOperation({
        paramsSchema: () => cmsImageSchemas.params.readSpecial,
        read: true,
        shared: 'cmsImageOperations.readSpecial',
        operation: () => async ({ prisma, params }) => {
            const image = await prisma.cmsImage.findUnique({
                where: {
                    special: params.special
                },
                include: cmsImageIncluder,
            })
            if (image) return image
            logger.error(`Could not find special cms image with special ${params.special} - creating it!`)
            return createSpecial.internalCall({ params: { special: params.special } })
        }
    }),

    update: defineSubOperation({
        paramsSchema: () => cmsImageSchemas.params.update,
        dataSchema: () => cmsImageSchemas.data.update,
        read: false,
        operation: () => async ({ prisma, params, data: { imageId, ...data } }) => (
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

    destroy: defineSubOperation({
        paramsSchema: () => cmsImageSchemas.params.destroy,
        read: false,
        operation: () => async ({ prisma, params }) => {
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
     * The collection of the image an update links in, or null when it links none, for the rule
     * `cmsImageAuth.update` every implementer's authorizer wraps its own with.
     */
    readCollectionOfLinkedImage: defineSubOperation({
        paramsSchema: () => cmsImageSchemas.params.readCollectionOfLinkedImage,
        read: true,
        operation: () => async ({ prisma, params }) => {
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
    isSpecial: defineSubOperation({
        paramsSchema: () => cmsImageSchemas.params.isSpecial,
        read: true,
        operation: () => async ({ prisma, params }) => {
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
