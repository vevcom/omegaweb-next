import '@ow-server-only'
import { cmsImageContract, cmsImageInternalContract } from './contract'
import { withLinkedImage } from './withLinkedImage'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineSubOperation } from '@/services/serviceOperation'
import { toDoubleLevelMatrix } from '@/services/visibility/implement'
import { withRequirements } from '@/services/visibility/withRequirements'
import { ServiceError } from '@/services/error'
import logger from '@/lib/logger'

const create = defineSubOperation(cmsImageInternalContract.create, {
    read: false,
    operation: async ({ prisma, data: { imageId, name } }) => (
        await prisma8Of(prisma).orm.public.CmsImage.with(withLinkedImage).create({
            name,
            image: imageId !== undefined ? image => image.connect({ id: imageId }) : undefined,
        })
    )
})

const createSpecial = defineSubOperation(cmsImageInternalContract.createSpecial, {
    read: false,
    operation: async ({ prisma, params: { special } }) => (
        await prisma8Of(prisma).orm.public.CmsImage.with(withLinkedImage).create({ name: special, special })
    ),
})

export const cmsImageOperations = {
    create,
    createSpecial,

    readSpecial: defineSubOperation(cmsImageContract.read, {
        read: true,
        shared: true,
        operation: async ({ prisma, params }) => {
            const image = await prisma8Of(prisma).orm.public.CmsImage
                .with(withLinkedImage)
                .where({ special: params.special })
                .first()
            if (image) return image
            logger.error(`Could not find special cms image with special ${params.special} - creating it!`)
            return createSpecial.internalCall({ params: { special: params.special } })
        },
    }),

    update: defineSubOperation(cmsImageContract.update, {
        read: false,
        operation: ({ prisma, params, data: { imageId, name } }) => orNotFound(
            prisma8Of(prisma).orm.public.CmsImage
                .with(withLinkedImage)
                .whereUnique({ id: params.cmsImageId })
                .updateFirst({
                    name,
                    image: imageId !== undefined ? image => image.connect({ id: imageId }) : undefined,
                })
        ),
    }),

    destroy: defineSubOperation(cmsImageInternalContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => {
            const cmsImage = prisma8Of(prisma).orm.public.CmsImage.whereUnique({ id: params.cmsImageId })
            const { special } = await cmsImage.select('special').firstOrThrow()
            if (special) throw new ServiceError('BAD PARAMETERS', 'Kan ikke slette et spesielt CMS-bilde')
            await orNotFound(cmsImage.select('id').deleteFirst())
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
            const image = await prisma8Of(prisma).orm.public.Image
                .whereUnique({ id: params.imageId })
                .select('id')
                .include('collection', collection => collection
                    .select('special')
                    .include('visibilityAdmin', adminLevel => adminLevel.with(withRequirements))
                    .include('visibilityRegular', regularLevel => regularLevel.with(withRequirements)))
                .first()
            if (!image) throw new ServiceError('NOT FOUND', `Fant ikke bildet med ID ${params.imageId}`)

            const { collection } = linked('Image', image)
            return { special: collection.special, visibility: toDoubleLevelMatrix(collection) }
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
            const image = await prisma8Of(prisma).orm.public.CmsImage
                .whereUnique({ id: params.cmsImageId })
                .select('special')
                .first()
            if (!image) throw new ServiceError('NOT FOUND', 'Fant ikke CMS-bildet')
            if (!image?.special) return false
            return params.special.includes(image.special)
        }
    })
} as const
