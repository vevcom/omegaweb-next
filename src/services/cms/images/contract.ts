import { cmsImageDataFieldSchemas, cmsImageInternalParamsFieldSchemas, cmsImageParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const cmsImageId = cmsImageParamsFieldSchemas.pick({ cmsImageId: true })
const special = cmsImageParamsFieldSchemas.pick({ special: true })
const nameAndImage = cmsImageDataFieldSchemas.pick({ name: true, imageId: true })

/**
 * What an owner of cms images implements: the update, and for an owner of special cms images the
 * read of one by its name.
 */
export const cmsImageContract = defineSubContract('cmsImage', {
    read: {
        params: special,
    },
    update: {
        params: cmsImageId,
        data: nameAndImage.partial(),
    },
})

export const cmsImageInternalContract = defineSubContract('cmsImageInternal', {
    create: { data: nameAndImage },
    createSpecial: { params: special },
    destroy: { params: cmsImageId },
    readCollectionOfLinkedImage: { params: cmsImageParamsFieldSchemas.pick({ imageId: true }).partial() },
    isSpecial: { params: cmsImageInternalParamsFieldSchemas.pick({ cmsImageId: true, special: true }) },
})
