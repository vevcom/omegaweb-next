import { prisma } from '@/prisma-pn-client-instance'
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
