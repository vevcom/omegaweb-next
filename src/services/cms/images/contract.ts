import { cmsImageDataFieldSchemas, cmsImageParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const cmsImageId = cmsImageParamsFieldSchemas.pick({ cmsImageId: true })
const special = cmsImageParamsFieldSchemas.pick({ special: true })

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
        data: cmsImageDataFieldSchemas.pick({ name: true, imageId: true }).partial(),
    },
})
