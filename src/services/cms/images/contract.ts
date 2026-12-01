import { cmsImageSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

/**
 * What an owner of cms images implements: the update, and for an owner of special cms images the
 * read of one by its name.
 */
export const cmsImageContract = defineSubContract('cmsImage', {
    read: {
        params: cmsImageSchemas.params.readSpecial,
    },
    update: {
        params: cmsImageSchemas.params.update,
        data: cmsImageSchemas.data.update,
    },
})
