import { cmsLinkDataFieldSchemas, cmsLinkInternalParamsFieldSchemas, cmsLinkParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const linkId = cmsLinkParamsFieldSchemas.pick({ linkId: true })
const special = cmsLinkParamsFieldSchemas.pick({ special: true })

/** What an owner of links implements: the update, and for an owner of special links the read of one by its name. */
export const cmsLinkContract = defineSubContract('cmsLink', {
    read: {
        params: special,
    },
    update: {
        params: linkId,
        data: cmsLinkDataFieldSchemas.pick({ text: true, url: true }).partial(),
    },
})

/** What an owner that acts when its link is followed implements beside the update, with an `afterRun`. */
export const cmsLinkFollowContract = defineSubContract('cmsLinkFollow', {
    follow: { params: linkId },
})

export const cmsLinkInternalContract = defineSubContract('cmsLinkInternal', {
    create: { data: cmsLinkDataFieldSchemas.pick({ name: true, text: true, url: true }) },
    createSpecial: { params: special },
    destroy: { params: linkId },
    isSpecial: { params: cmsLinkInternalParamsFieldSchemas.pick({ linkId: true, special: true }) },
})
