import '@ow-server-only'
import { standardImageConfig } from './constants'
import { standardImageCollectionSchemas } from './schemas'
import { standardImageCollectionAuth } from './auth'
import { standardImageCollection } from './standardImageCollection'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import logger from '@/lib/logger'
import { imageOperations } from '@/services/images/subservice/operations'
import { licenseOperations } from '@/services/licenses/operations'
import { allowedExtensions, expandedImageIncluder } from '@/services/images/subservice/constants'

const generateStandardImageFromConfig = defineSubOperation({
    paramsSchema: () => standardImageCollectionSchemas.params.generateStandardImageFromConfig,
    read: false,
    operation: () => async ({ prisma, params }) => {
        const config = standardImageConfig[params.standardImage]
        const existingImage = await prisma.image.findUnique({
            where: {
                standardImage: params.standardImage
            }
        })
        if (existingImage) {
            await prisma.image.delete({
                where: {
                    standardImage: params.standardImage
                }
            })
        }

        return await imageOperations.uploadImage.internalCall({
            prisma,
            data: await config.standardStoreFile.imageUploadData({
                name: config.name,
                alt: config.alt
            }),
            params: {
                collectionId: (await standardImageCollection.internal.read.internalCall({})).id,
            },
            operationImplementationFields: {
                uploadAsStandardImage: params.standardImage,
                allowedExtensions,
            }
        })
    }
})

/**
 * Brings an existing standard image in line with its static config. Standard images cannot be edited
 * through the site, so the config (and the file in the standard store it points at) is the only
 * source of truth - whatever is in the database is overwritten. The image keeps its id, so relations
 * to it survive, and its file is only re-stored when it actually differs from the configured one.
 */
const updateStandardImageFromConfig = defineSubOperation({
    paramsSchema: () => standardImageCollectionSchemas.params.updateStandardImageFromConfig,
    transaction: 'OPENS',
    read: false,
    operation: () => async ({ prisma, params }) => {
        const config = standardImageConfig[params.standardImage]
        const image = await prisma.image.findUniqueOrThrow({
            where: { standardImage: params.standardImage },
            select: { id: true },
        })
        const licenseName = config.standardStoreFile.license()
        const license = licenseName ? await licenseOperations.readStandardLicense.internalCall({
            prisma,
            params: { standardLicenseName: licenseName },
        }) : null

        await imageOperations.replaceImageFile.internalCall({
            prisma,
            params: { imageId: image.id },
            data: { imageFile: await config.standardStoreFile.file() },
            operationImplementationFields: { allowedExtensions },
        })

        // Written directly rather than through updateImageMeta, which reads an absent credit as
        // "leave unchanged" - one removed from the config has to be removed here too.
        return await prisma.image.update({
            where: { id: image.id },
            data: {
                name: config.name,
                alt: config.alt,
                credit: config.standardStoreFile.credit(),
                license: license ? { connect: { id: license.id } } : { disconnect: true },
            },
            include: expandedImageIncluder,
        })
    }
})

/** The standard image, made from its config when it is missing. */
const readStandardImage = defineOperation({
    authorizer: () => standardImageCollectionAuth.readStandardImage,
    paramsSchema: standardImageCollectionSchemas.params.readStandardImage,
    read: true,
    shared: 'standardImageCollectionOperations.readStandardImage',
    operation: async ({ prisma, params }) => {
        const image = await prisma.image.findUnique({
            where: {
                standardImage: params.standardImage
            },
            include: expandedImageIncluder,
        })

        const standardCollection =
            await standardImageCollection.internal.read.internalCall({})
        const standardImageIsPartOfStandardCollection = standardCollection.id === image?.collectionId

        if (image && standardImageIsPartOfStandardCollection) return image

        if (image) {
            logger.error(`
                Standard image ${params.standardImage} found in database, but not part of the standard collection.
                This should never happen, as the standard collection should be the only collection 
                that can have standard images.
                Generating it again from the config to ensure data integrity.
            `)
        } else {
            logger.error(`
                Standard image ${params.standardImage} not found in database.
                This should never happen, as it should be seeded on every environment.
                Creating it on runtime from the config.     
            `)
        }

        return await generateStandardImageFromConfig.internalCall({
            prisma,
            params: { standardImage: params.standardImage }
        })
    }
})

/**
 * The standard images are housed in the standardcollection - a special image collection.
 * It exposes the method for reading a single standard image.
 *
 * If the image does not exist in the database, it will be generated from its config,
 * using the generateStandardImageFromConfig operation.
 */
export const standardImageCollectionOperations = {
    readStandardImage,
    generateStandardImageFromConfig,
    updateStandardImageFromConfig,
} as const
