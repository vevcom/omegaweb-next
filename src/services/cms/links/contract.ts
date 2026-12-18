import { cmsLinkSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

/** What an owner of links implements: the update, and for an owner of special links the read of one by its name. */
export const cmsLinkContract = defineSubContract('cmsLink', {
    read: {
        params: cmsLinkSchemas.params.readSpecial,
    },
    update: {
        params: cmsLinkSchemas.params.update,
        data: cmsLinkSchemas.data.update,
    },
})
