import { prisma } from '@/prisma-pn-client-instance'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import { visibilityOperations } from '@/services/visibility/operations'
import { createAdministrators } from 'tests/eventSetup'

/** An image in a collection of its own, administrated by the admins of the group. */
export async function createImageInCollectionAdministratedBy(groupShortName: string) {
    const visibilityAdmin = await visibilityOperations.create.internalCall({})
    await visibilityOperations.update.internalCall({
        params: { visibilityId: visibilityAdmin.id },
        data: { requirements: await createAdministrators(groupShortName) },
    })
    const visibilityRegular = await visibilityOperations.create.internalCall({})
    const collection = await prisma.imageCollection.create({
        data: { name: groupShortName, visibilityAdminId: visibilityAdmin.id, visibilityRegularId: visibilityRegular.id },
    })
    const image = await prisma.image.create({
        data: {
            type: 'RASTER',
            extOriginal: 'png',
            alt: groupShortName,
            collection: { connect: { id: collection.id } },
            originalFile: { create: { name: `${groupShortName}.png`, purpose: 'ORIGINAL_IMAGE', location: 'VOLUME' } },
        },
    })
    return image.id
}

/** Such an image after the image worker has made its variants, of which the files themselves are left out. */
export async function createImageWithJpeg(groupShortName: string) {
    const variant = (name: string) => ({ create: { name, purpose: 'CACHE_IMAGE', location: 'VOLUME' } } as const)
    return prisma.image.update({
        where: { id: await createImageInCollectionAdministratedBy(groupShortName) },
        data: {
            processedFiles: {
                create: {
                    tinySizeFile: variant(`${groupShortName}.avif`),
                    jpegFile: variant(`${groupShortName}.jpeg`),
                    widthJpeg: 1200,
                    heightJpeg: 800,
                },
            },
        },
        include: expandedImageIncluder,
    })
}
